"""Private additive Light reader build. Owner readers operate on exact committed blobs."""
from __future__ import annotations
import argparse, collections, contextlib, hashlib, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

LANGS=('fr','en','es','it','fi','de')
AUDITED='98e005c351c7ef79caa55e23e0185881b77ead66f3fe3919b0b6477083be8956'
SLUG=re.compile(r'[a-z0-9][a-z0-9-]{0,99}\Z')
HEX=re.compile(r'(?:sha256:)?[a-f0-9]{64}\Z')
KID=re.compile(r'K[QP][1-9][0-9]*\Z')
TECH=re.compile(r'(?:K?[QPAS][0-9]+|urn:[^ ]+|https?://[^ ]+|[0-9]+|sha256:[0-9a-f]+)\Z',re.I)
MAX_FILE=128*1024**2
GRAPH_MODE='SEMANTIC_PROJECTION'
NATIVE_MODE='DOCUMENT_INVENTORY_NO_SEMANTIC_PROJECTION'
def need(ok,msg):
    if not ok: raise RuntimeError(msg)
def sha(b): return 'sha256:'+hashlib.sha256(b).hexdigest()
def rawhash(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def checked_path(p):
    p=Path(p).absolute()
    for a in (p,*p.parents):
        if a.exists() or a.is_symlink():
            need(not a.is_symlink() and not (getattr(a.lstat(),'st_file_attributes',0)&0x400),'Linked path refused: '+str(a))
    return p
def read(p): return json.loads(checked_path(p).read_bytes())
def encoded(d): return (json.dumps(d,ensure_ascii=False,indent=2,allow_nan=False)+'\n').encode()
def write(p,d):
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open('xb') as f: f.write(encoded(d))
def relpath(s):
    need(isinstance(s,str) and not any(c in s for c in '\\:<>|"?*\x00') and all(x not in ('','.','..') and not x.endswith((' ','.')) for x in s.split('/')),'Unsafe relative path')
    return s
def claim(p,d):
    p=checked_path(p); need(p.is_file() and p.stat().st_size==d['bytes'] and 'sha256:'+rawhash(p)==d['sha256'],'Digest mismatch: '+str(p))
def normalized_inventory(doc):
    need(doc.get('publication_authorized') is False,'Private inventory required')
    files=doc.get('files',doc.get('resources',doc.get('entries')))
    if isinstance(files,list):
        need(all(isinstance(d,dict) and 'path' in d for d in files),'Unknown inventory list')
        n={d['path']:d for d in files};need(len(n)==len(files),'Repeated inventory path');files=n
    need(isinstance(files,dict) and 1000<=len(files)<=3000,'Unknown R9 inventory contract')
    result={}
    for rel,d in files.items():
        relpath(rel);need(isinstance(d,dict),'Unknown inventory descriptor')
        digest=d.get('sha256',d.get('digest'));size=d.get('bytes',d.get('size'))
        need(isinstance(digest,str) and HEX.fullmatch(digest) and type(size)==int and 0<=size<=MAX_FILE,'Invalid inventory entry')
        result[rel]={'sha256':'sha256:'+digest.removeprefix('sha256:'),'bytes':size}
    return result
def locate_candidate(run):
    run=checked_path(run);need(run.is_dir(),'R9 run not found')
    hits=[]
    for p in run.rglob('*.json'):
        if any(x in p.name.lower() for x in ('inventory','manifest','seal')) and p.stat().st_size<=16*1024**2 and rawhash(p)==AUDITED: hits.append(p)
    if not hits:
        for p in run.rglob('*.json'):
            if not re.match(r'(?:pack|lang)-[a-f0-9]{64}',p.name) and p.stat().st_size<=16*1024**2 and rawhash(p)==AUDITED:hits.append(p)
    need(len(hits)==1,'Exact audited R9 inventory not found uniquely; use audited run, not R9 source run')
    inv=normalized_inventory(read(hits[0]))
    candidates=[]
    for p in run.rglob('index.html'):
        base=p.parent
        if (base/'data/catalog.json').is_file():
            # Support the owner's normal site-relative inventory and a single prefixed root.
            for prefix in ('',base.relative_to(run).as_posix()+'/' if base!=run else ''):
                if prefix+'index.html' in inv and prefix+'data/catalog.json' in inv and all(k.startswith(prefix) for k in inv):
                    mapped={k[len(prefix):]:d for k,d in inv.items()}
                    if all((base/k).is_file() for k in mapped): candidates.append((base,mapped))
    unique={(str(b),tuple(sorted(m))):(b,m) for b,m in candidates}
    need(len(unique)==1,'Cannot bind exact inventory to one site root')
    site,files=next(iter(unique.values()))
    for k,d in files.items():claim(site/k,d)
    return site,files

def sealed_json(path, digest):
    path=checked_path(path)
    need(path.is_file() and path.stat().st_size<=16*1024**2,'Invalid sealed JSON file: '+path.name)
    raw=path.read_bytes()
    need(sha(raw)==digest,'Seal mismatch: '+path.name)
    return json.loads(raw)

def locate_current_candidate(run, receipt_sha256, registry, registry_sha256):
    receipt=sealed_json(run/'FINISH-RECEIPT.json',receipt_sha256)
    need(receipt.get('format')=='light.finish-r9/1' and receipt.get('status')=='PRIVATE_CURRENT_CANDIDATE'
         and all(receipt.get(k) is False for k in ('publication_authorized','semantic_authority','gateway_candidate'))
         and receipt.get('registry_digest')==registry['registry_digest'] and receipt.get('r9_registry_sha256')==registry_sha256
         and all(receipt.get(k)==v for k,v in {'repositories':45,'kristals':127,'scopes':762,'semantic':77,'documentary':50,'proofs':462}.items())
         and receipt.get('document_translation')=='DISABLED' and receipt.get('prior_C4')=='REFUSED'
         and receipt.get('C4')=='NOT_RUN_PRIVATE_ONLY','Current FINISH receipt does not match the verified registry or reader profile')
    inventory=sealed_json(run/'SITE-INVENTORY.json',receipt.get('inventory_sha256'))
    need(inventory.get('format')=='konstellation.light-private-site-inventory/1.0','Invalid current FINISH inventory')
    files=normalized_inventory(inventory)
    site=checked_path(run/'private-site')

    coverage=sealed_json(run/'COVERAGE-762.json',receipt.get('coverage_sha256'))
    members={slug for host in registry['repositories'].values() for slug in host['members']}
    need(len(members)==127 and coverage.get('publication_authorized') is False and isinstance(coverage.get('rows'),list)
         and len(coverage['rows'])==762,'Private FINISH coverage required')
    scopes={}
    for row in coverage['rows']:
        key=(row['slug'],row['locale']);mode=row['mode'];source=row.get('scope_source')
        need(key[0] in members and key[1] in LANGS and key not in scopes and mode in (GRAPH_MODE,NATIVE_MODE)
             and (source is None or (source=='CURRENT_NATIVE_REBUILT' and mode==NATIVE_MODE)),'Unexpected FINISH coverage scope')
        scopes[key]=(mode,source)
    scope_modes={slug:scopes[slug,LANGS[0]] for slug in members}
    need(all(scopes[slug,locale]==scope_modes[slug] for slug in members for locale in LANGS),
         'FINISH coverage mode differs across locales')
    need(sum(mode==GRAPH_MODE for mode,_ in scope_modes.values())==77
         and sum(source=='CURRENT_NATIVE_REBUILT' for _,source in scope_modes.values())==receipt.get('documentary_scopes_refreshed'),
         'FINISH coverage totals differ')
    for rel,d in files.items():claim(site/rel,d)
    return site,files,receipt,{slug:mode for slug,(mode,_) in scope_modes.items()}

def descriptor(site,files,d,kind):
    rel=d['path'];need(re.fullmatch('data/'+kind+r'-[a-f0-9]{64}\.json',rel) and rel in files and files[rel]=={k:d[k] for k in ('sha256','bytes')} and rel.endswith(d['sha256'][7:]+'.json'),'Descriptor not in seal')
    return read(site/rel)
def git_env():
    env=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_TERMINAL_PROMPT='0',GIT_NO_LAZY_FETCH='1',GIT_NO_REPLACE_OBJECTS='1')
    for k in list(env):
        if k.startswith('GIT_CONFIG_') or k in ('GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_NAMESPACE'):env.pop(k,None)
    return env
def git(p,*args):
    return subprocess.run(['git','-C',str(p),*args],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=git_env(),timeout=180).stdout
def extract(p,head,slug,target,*,include_skope=False):
    prefix='kristals/'+slug+'/'
    paths={};skope={}
    for item in git(p,'ls-tree','-r','-z',head,'--',prefix).split(b'\0'):
        if not item: continue
        info,raw=item.split(b'\t',1);mode,kind,oid=info.decode().split()
        full=raw.decode('utf8');need(full.startswith(prefix),'Git path escaped member')
        rel=relpath(full[len(prefix):])
        if include_skope and (rel=='sources/wikidata-skope/current.json' or re.fullmatch(r'sources/wikidata-skope/runs/[A-Za-z0-9_-]{1,90}/(?:crosswalk-candidates\.jsonl|raw/review-candidates\.generated\.csv)',rel)):
            skope[rel]=(mode,kind,oid)
        if not (rel.startswith(('canon/','.kristal/v11/')) or rel in ('kristal.workspace.json','state/state-snapshot.json','build/v9/state-snapshot.json','.kristal/v9/states/current.state-snapshot.json')):continue
        # No executable source from a Kristal is imported; canonical scripts can be hashed.
        need(mode in ('100644','100755') and kind=='blob' and re.fullmatch('[a-f0-9]{40}',oid),'Non-regular Git source')
        need(rel.casefold() not in paths,'Case-colliding member path');paths[rel.casefold()]=(rel,oid)
    current='sources/wikidata-skope/current.json'
    if current in skope:
        # Optional Skope observations are independent of lexical resolution.
        # Inspect only the exact current pointer and two files it references.
        try:
            mode,kind,oid=skope[current]
            need(mode in ('100644','100755') and kind=='blob' and re.fullmatch('[a-f0-9]{40}',oid),'Invalid Skope pointer')
            need(int(git(p,'cat-file','-s',oid))<=1024*1024,'Skope pointer too large')
            b=git(p,'cat-file','blob',oid)
            need(hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==oid,'Invalid Skope pointer blob')
            run_id=json.loads(b).get('run_id')
            need(isinstance(run_id,str) and re.fullmatch(r'[A-Za-z0-9_-]{1,90}',run_id),'Invalid Skope run identifier')
            keep=(current,f'sources/wikidata-skope/runs/{run_id}/crosswalk-candidates.jsonl',f'sources/wikidata-skope/runs/{run_id}/raw/review-candidates.generated.csv')
            extra={}
            for rel in keep:
                if rel in skope:
                    mode,kind,oid=skope[rel]
                    need(mode in ('100644','100755') and kind=='blob' and re.fullmatch('[a-f0-9]{40}',oid),'Invalid Skope observation')
                    need(int(git(p,'cat-file','-s',oid))<=16*1024*1024,'Skope observation too large')
                    need(rel.casefold() not in paths,'Case-colliding Skope path')
                    extra[rel.casefold()]=(rel,oid)
            paths.update(extra)
        except (ValueError,RuntimeError,AttributeError,subprocess.SubprocessError):
            print('  SKOPE optional committed observations refused: '+slug,flush=True)
    need(len(paths)<=6000,'Canonical member file budget exceeded')
    proc=subprocess.Popen(['git','-C',str(p),'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=git_env())
    total=0
    try:
        for rel,oid in paths.values():
            proc.stdin.write((oid+'\n').encode());proc.stdin.flush()
            h=proc.stdout.readline().decode().split();need(len(h)==3 and h[:2]==[oid,'blob'],'Missing Git blob')
            size=int(h[2]);total+=size;need(0<=size<=MAX_FILE and total<=512*1024**2,'Member byte budget')
            b=proc.stdout.read(size);need(len(b)==size and proc.stdout.read(1)==b'\n' and hashlib.sha1(b'blob '+str(size).encode()+b'\0'+b).hexdigest()==oid,'Git blob mismatch')
            f=target/rel;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
        proc.stdin.close();need(proc.wait(timeout=20)==0,'Git reader failed')
    finally:
        if proc.poll() is None:proc.kill();proc.wait()
        proc.stdout.close()
        if not proc.stdin.closed:proc.stdin.close()
    return total
def valid_term(term):
    return isinstance(term,str) and 0<len(term.strip()) and len(term)<=600 and not TECH.fullmatch(term.strip()) and not any(ord(c)<32 or ord(c)==127 for c in term)
# Exact Framework/Kit contract IDs used by public-knowledge.mjs and Kristalizer.
V11_CONTRACTS={'graph':'kristal.v11.semantic-graph','registry':'kristal.v11.identity-registry',
               'crosswalk':'kristal.v11.external-crosswalk','catalog':'kristal.v11.dictionary-catalog'}
V11_TYPES={'graph':'kristal_semantic_graph','registry':'kristal_identity_registry',
           'crosswalk':'kristal_external_crosswalk','catalog':'kristal_dictionary_catalog'}
def select_project(project,graph_path,locals_root=None,slug=None):
    """Bind the actual committed graph and registered v11 companion artifacts.
    A read-only diK Project is not an enabled Kit authoring profile.
    No synthetic files, no selection by strings/labels, no revision merging.
    """
    from dik.operations import Project,load_authoring_project
    project=checked_path(project)
    index=project/'canon/state.index.json'
    rows=read(index)['canonical_artifacts']
    registered={}
    candidates={k:[] for k in V11_CONTRACTS}
    for row in rows:
        rel=relpath(row['path'])
        need(rel not in registered,'Duplicate registered path: '+rel)
        registered[rel]=row
        for role,cid in V11_CONTRACTS.items():
            if (row.get('logical_contract') or {}).get('id')==cid:
                candidates[role].append(rel)
    graph_path=relpath(graph_path)
    need(graph_path in candidates['graph'],'R9 graph not registered as v11 semantic graph')
    graph=read(project/graph_path)
    ns=graph.get('namespace_id')
    need(graph.get('schema_version')=='11.0' and graph.get('artifact_type')==V11_TYPES['graph'] and isinstance(ns,str) and ns,'Invalid R9 graph envelope')
    profile=project/'.kristal/v11/authoring.json'
    if profile.is_file():
        proj=load_authoring_project(project)
        mode='COMMITTED_AUTHORING_PROFILE'
    else:
        eligible_by_role={}
        for role in ('registry','crosswalk','catalog'):
            eligible=[]
            for rel in candidates[role]:
                path=checked_path(project/rel)
                if not path.is_file():continue
                obj=read(path)
                if obj.get('schema_version')!='11.0' or obj.get('artifact_type')!=V11_TYPES[role]:continue
                if role!='crosswalk' and obj.get('namespace_id')!=ns:continue
                if role=='crosswalk' and obj.get('mappings') and not any(
                  (m.get('local_ref') or {}).get('namespace_id')==ns for m in obj['mappings']):continue
                eligible.append(path)
            need(eligible,'REGISTERED_V11_MISSING_'+role.upper())
            eligible_by_role[role]=eligible
        # Preserve the R2 selection where it succeeded.
        sibling=(project/graph_path).parent
        names={'registry':'identity-registry.json','crosswalk':'external-crosswalk.json','catalog':'dictionaries/catalog.json'}
        picked={'graph':project/graph_path}
        ambiguous=[]
        for role,eligible in eligible_by_role.items():
            exact=sibling/names[role]
            if len(eligible)==1:picked[role]=eligible[0]
            elif exact in eligible and (role!='catalog' or exact==eligible[-1]):picked[role]=exact
            else:ambiguous.append(role)
        mode='REGISTERED_V11_QUARTET'
        if ambiguous:
            # Recover only an actual local Kit profile whose four named artifacts
            # match the committed blobs byte for byte. Never create a profile.
            hits=[]
            if locals_root and slug:
                root=checked_path(locals_root)
                if root.is_dir():
                    for folder in root.iterdir():
                        if not folder.is_dir() or folder.name.casefold() not in (slug.casefold(),('Kristal-'+slug).casefold()):continue
                        try:
                            local=load_authoring_project(checked_path(folder))
                            refs={k:checked_path(getattr(local,k)).relative_to(folder).as_posix() for k in V11_CONTRACTS}
                            if refs['graph']!=graph_path:continue
                            found={k:checked_path(project/relpath(r)) for k,r in refs.items()}
                            if not all(found[k].is_file() and refs[k] in candidates[k] and rawhash(found[k])==rawhash(checked_path(getattr(local,k))) for k in V11_CONTRACTS):continue
                            if not all(found[k] in eligible_by_role[k] for k in eligible_by_role):continue
                            hits.append(found)
                        except (OSError,RuntimeError,ValueError,KeyError,TypeError):continue
            if hits:
                need(all(x==hits[0] for x in hits),'REGISTERED_V11_AMBIGUOUS_LOCAL_PROFILE')
                picked=hits[0]
                mode='EXACT_LOCAL_PROFILE'
            else:
                # The graph is pinned by R9. A complete, unique registered
                # companion set in that *same graph directory* is a coherent
                # historical revision; a newer/older sibling elsewhere is not.
                # Catalogue is allowed at the documented dictionaries/ subdir.
                same_revision={}
                for role,eligible in eligible_by_role.items():
                    allowed={sibling,sibling/'dictionaries'} if role=='catalog' else {sibling}
                    same_revision[role]=[p for p in eligible if p.parent in allowed]
                need(all(len(v)==1 for v in same_revision.values()),'REGISTERED_V11_AMBIGUOUS_'+ambiguous[0].upper())
                picked={'graph':project/graph_path,**{k:v[0] for k,v in same_revision.items()}}
                mode='REGISTERED_GRAPH_REVISION_QUARTET'
        proj=Project(manifest=index,**picked)
    need(proj.graph==project/graph_path,'Selected graph differs from R9')
    for role in V11_CONTRACTS:
        path=checked_path(getattr(proj,role))
        need(path.is_file() and path.relative_to(project).as_posix() in candidates[role],'Unregistered or incompatible v11 '+role)
    return proj,mode

def proposal_binding(proj,project,bound):
    return {**bound,'files':{k:{'path':getattr(proj,k).relative_to(project).as_posix(),'sha256':rawhash(getattr(proj,k))} for k in V11_CONTRACTS}}

def coverage(bundle,prior,additions=None):
    nodes={x['id'] for x in bundle['nodes'] if x.get('kind')=='notion' and not x.get('technical_identifier') and KID.fullmatch(x['id'])}
    rels={x['relation'] for x in bundle['edges'] if KID.fullmatch(x['relation'])}
    sets={l:{k:set(prior[l][k]) for k in ('entries','relations')} for l in LANGS}
    if additions:
        for l in LANGS:
            for k,idkey in (('entries','node_id'),('relations','relation_id')):sets[l][k].update(r[idkey] for r in additions[l][k])
    result={l:collections.Counter() for l in LANGS}
    for l in LANGS:
        for k,universe in (('entries',nodes),('relations',rels)):
            direct=sets[l][k]&universe
            fallback=(sets['en'][k]&universe)-direct if l!='en' else set()
            result[l][k+'_exact']+=len(direct)
            result[l][k+'_en_fallback']+=len(fallback)
            result[l][k+'_not_in_direct_or_en_sidecars']+=len(universe-direct-fallback)
    return result

def candidate_cells(report,bundle,prior,graph_digest,catalog_digest,proposal_ids=None):
    need(report.get('publication_authorized') is False and report.get('locales')==list(LANGS),'Invalid owner batch')
    need(report['graph_sha256'].removeprefix('sha256:')==graph_digest and report['catalog_sha256'].removeprefix('sha256:')==catalog_digest,'Resolver graph/catalog digest mismatch')
    n={x['id'] for x in bundle['nodes'] if x.get('kind')=='notion' and not x.get('technical_identifier') and KID.fullmatch(x['id'])}
    e={x['relation'] for x in bundle['edges'] if KID.fullmatch(x['relation'])}
    seen=set();out={l:{'entries':[],'relations':[]} for l in LANGS};stats={l:collections.Counter() for l in LANGS}
    receipt=sha(encoded(report))
    for r in report['results']:
        sid,l=r['semantic_id'],r['requested_locale'];key=(sid,l)
        need(key not in seen and l in LANGS and r['namespace_id']==report['namespace_id'] and r['graph_sha256']==report['graph_sha256'] and r['catalog_sha256']==report['catalog_sha256'] and r.get('publication_authorized') is False,'Mixed or duplicate resolution scope')
        seen.add(key)
        if sid not in n|e:continue
        role='entries' if sid in n else 'relations';idkey='node_id' if sid in n else 'relation_id'
        if sid in prior[l][role]:
            stats[l]['existing_preserved']+=1;continue
        if r.get('status')=='STRUCTURED_VALUE' or r.get('display_only') or r.get('status')=='DISPLAY_ONLY_LABEL':
            stats[l]['representation_not_name']+=1;continue
        if r.get('status') not in ('resolved','OBSERVED_LABEL') or r.get('effective_locale')!=l or r.get('fallback') is True:
            stats[l]['no_new_exact']+=1
            if not r.get('mapping_id'):
                stats[l]['no_accepted_mapping']+=1
                if proposal_ids is not None:proposal_ids.add(sid)
            continue
        if not valid_term(r.get('term')):stats[l]['unsafe_or_technical']+=1;continue
        if r.get('source_kind') not in ('KRISTAL_CATALOG','DIK_OPERATIONAL_V5','WIKIDATA_V6_MIRROR','DIK_R7_INTERNAL_ATTESTED'):
            stats[l]['unsupported_source']+=1;continue
        out[l][role].append({idkey:sid,'label':r['term'],'provenance':{'provider':'dik','review_status':'candidate','source_refs':[receipt,'sha256:'+graph_digest,'sha256:'+catalog_digest]}})
        stats[l]['new_exact_'+role]+=1
    return out,stats

def native_view(summary,nodes,assertions,deps,project):
    structure=summary['structure'];obs=structure.get('native_contract_observation')
    items=[]
    if obs:
        for item in obs['selected_artifacts']:
            rel=item['path'];d=deps.get(rel) or {}
            need(d.get('status')=='read' and rawhash(project/rel)==d['sha256'],'Native reader source changed')
            # Metadata is projected; full original can be consulted via the exact GitHub source.
            items.append({k:item[k] for k in ('path','kind','role','contract_id','content_coverage','resource_count','embedded_assertion_rows','reported_assertion_rows','reported_assertion_count','embedded_file_count','native_shape') if k in item}|{'sha256':'sha256:'+d['sha256']})
    elif summary['mode'] in ('registered_legacy_v6','active_v11') and summary.get('graph_path'):
        rel=summary['graph_path'];d=deps.get(rel) or {}
        need(d.get('status')=='read' and rawhash(project/rel)==d['sha256'],'Native graph source changed')
        items.append({'path':rel,'kind':'owner_graph','content_coverage':'owner_graph','sha256':'sha256:'+d['sha256'],'reported_assertion_rows':len(assertions)})
    else:
        for item in structure.get('native_registered_json_inventory',[]):
            rel=item['path'];d=deps.get(rel) or {}
            if d.get('status')=='read' and rawhash(project/rel)==d['sha256']:
                items.append({'path':rel,'kind':'unrecognized','content_coverage':'unrecognized','contract_id':item.get('contract_id'),'sha256':'sha256:'+d['sha256']})
    # Show only actual assertions produced by the existing Manager reader;
    # no synthetic graph, aliases, or assumptions about ID semantics.
    rows=[]
    label={i: (t if isinstance(t,str) and t else i) for i,_,t,_ in nodes}
    for a in assertions[:200]:
        if a.get('_catalog_variant'): continue
        o=a.get('object')
        item={'id':a.get('id'),'subject':label.get(a['subject'],a['subject']),'predicate':label.get(a['predicate'],a['predicate']),'object':o}
        if len(encoded(item))<=24*1024:rows.append(item)
    return {'mode':summary['mode'],'coverage':obs.get('coverage') if obs else summary['content_status'],'native_kind':summary.get('native_kind'),'items':items,'assertions':rows,'assertions_total':len(assertions),'unrecognized':len(obs.get('unknown_registered_artifacts',[])) if obs else sum(x['kind']=='unrecognized' for x in items),'issues_count':len(summary.get('issues',[]))}

def put_resource(site,files,prefix,obj):
    b=encoded(obj);h=sha(b);rel=f'data/{prefix}-{h[7:]}.json'
    p=site/rel
    if p.exists():need(p.read_bytes()==b,'Resource collision')
    else:p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    files[rel]={'sha256':h,'bytes':len(b)}
    return {'path':rel,**files[rel]}

def bind_r7(light,coll,book,stack):
    if not book or coll is None:return None
    import importlib.util
    spec=importlib.util.spec_from_file_location('owner_light_r7',light/'scripts/resolve-light-r7.py')
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    from dik.admission_r7 import open_book,gen
    from dik import consolidation_r6 as r6
    from dik.private_lexical import resolve_reference,select_observation,ATTESTED
    book=checked_path(book);g=mod.GENERATION
    need(book.parent.name=='r7-'+g['index_sha256'][:24] and coll.source['sha1']==g['source_sha1'],'R7 generation mismatch')
    root=book.parents[2]
    def locate(n,key):
        hits=[p.parent for p in (root/f'federation-r{n}').glob(f'r{n}-*/report.json') if read(p).get('index_sha256')==g[key]]
        need(len(hits)==1,'Expected unique owner R'+str(n)+' receipt');return hits[0]
    need(gen(r6.verify(locate(6,'index_sha256'),locate(4,'r4_index_sha256'),locate(5,'r5_index_sha256')))==g,'R7 chain mismatch')
    # diK open_book is itself a context manager yielding a read-only SQLite connection.
    db=stack.enter_context(open_book(book,g));db.execute('BEGIN')
    return lambda report,resolver:mod.enrich(report,resolver.by_local,lambda q,l:resolve_reference(db,coll,q,l),select_observation,ATTESTED)

def build(a):
    manager,light,dik,clones,run,out=map(checked_path,(a.manager,a.light,a.dik,a.clones,a.r9,a.out))
    need(all(p.is_dir() for p in (manager,light,dik,clones,run)),'Tool or input absent')
    need(not out.exists() and all(not out.is_relative_to(p) and not p.is_relative_to(out) for p in (manager,light,dik,clones,run)),'New disjoint output required')
    need(not any((p/'.git').exists() for p in (out,*out.parents)),'Output inside Git refused')
    sys.path[:0]=[str(manager),str(dik/'src')]
    from kristal_manager import github_federation as fed
    registry_arg=getattr(a,'registry',None)
    receipt_sha256=getattr(a,'r9_receipt_sha256',None)
    need(bool(registry_arg)==bool(receipt_sha256),'Current FINISH requires --registry and --r9-receipt-sha256 together')
    registry=None;receipt=None
    if registry_arg:
        from kristal_manager import current_federation as current
        registry_path=checked_path(registry_arg)
        need(not registry_path.is_relative_to(out),'Output overlaps registry')
        registry_sha256='sha256:'+rawhash(registry_path)
        os.environ['GIT_NO_LAZY_FETCH']='1'
        os.environ['GIT_NO_REPLACE_OBJECTS']='1'
        registry=current.verify(clones,registry_path)
        site0,original,receipt,mode_by_slug=locate_current_candidate(run,receipt_sha256,registry,registry_sha256)
    else:
        site0,original=locate_candidate(run)
    catalog=read(site0/'data/catalog.json')
    need(catalog.get('format')=='konstellation.light-catalog/1.0' and catalog.get('publication_authorized') is False and len(catalog['entries'])==127,'Invalid R9 catalog')
    entries={r['slug']:r for r in catalog['entries']};need(len(entries)==127 and all(SLUG.fullmatch(s) for s in entries),'Invalid scope')
    from kristal_manager.content_catalog import inspect_content
    from dik.wikidata_v6 import Collection,ProjectResolver
    from dik.operational_v5 import OperationalDictionary
    hosts={};members={}
    for name in sorted(registry['repositories'] if registry else fed.REPOS):
        p,head=fed._checkout(clones,name);rows,trees=fed._committed(p,head);hosts[name]=(p,head)
        if registry:
            registered=registry['repositories'][name]
            need(head==registered['commit'] and trees=={s:m['tree'] for s,m in registered['members'].items()},
                 'Clone no longer matches verified registry: '+name)
        for s,r in rows.items():
            need(s not in members and s in entries,'Unexpected hosted member')
            e=entries[s]
            need(e['revision']==head and e['state_ref']==r['state_ref'] and e['surface_digest']==r['surface_digest'],'Current clone differs from audited R9: '+s)
            members[s]=(p,head,name)
    need(len(hosts)==45 and set(members)==set(entries),'Incomplete federation')
    out.mkdir(parents=True);site=out/'private-site';site.mkdir();files=dict(original)
    private=out/'PRIVATE-REPORTS';private.mkdir()
    for rel in original:
        dst=site/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(site0/rel,dst);claim(dst,original[rel])
    index={'format':'light.final-additive/1','publication_authorized':False,'members':{}}
    summary={'format':'light.final-batch-report/1','publication_authorized':False,'semantic_authority':False,'qualification':'NOT_EVALUATED','r9_inventory_sha256':'sha256:'+AUDITED,'repositories':45,'kristals':127,'scopes':762,'document_translation':'DISABLED','scopes_checked':0,'native':{},'by_locale':{l:collections.Counter() for l in LANGS},'native_counts':collections.Counter(),'lexical_refused':{},'source_resources':{},'browser_review_required':True,'sidecar_coverage_before':{l:collections.Counter() for l in LANGS},'sidecar_coverage_after':{l:collections.Counter() for l in LANGS},'coverage_note':'Sidecar records only; excludes R6 display decisions, not a count of unnamed concepts.','project_selection':{},'selection_refused_codes':{},'kristalizer_proposals':{},'kristalizer_counts':{}}
    if receipt:
        summary.update(registry_digest=registry['registry_digest'],registry_sha256=registry_sha256,
                       r9_inventory_sha256=receipt['inventory_sha256'],r9_receipt_sha256=receipt_sha256,
                       r9_coverage_sha256=receipt['coverage_sha256'],documentary_scopes_refreshed=receipt['documentary_scopes_refreshed'])
    count_sem=count_other=0
    with contextlib.ExitStack() as stack:
        coll=stack.enter_context(Collection(checked_path(a.v6))) if a.v6 else None
        v5=stack.enter_context(OperationalDictionary(checked_path(a.v5))) if a.v5 else None
        need(coll or v5,'At least one actual local owner dictionary required')
        if coll:
            summary['source_resources']['v6_source_sha1']=coll.source['sha1']
            summary['source_resources']['v6_code_states']={l:coll.code_state(l) for l in LANGS}
        if v5:summary['source_resources']['v5_generation']=v5.generation
        r7=bind_r7(light,coll,a.r7,stack)
        summary['source_resources']['r7_reused']=r7 is not None
        for i,(s,row) in enumerate(sorted(entries.items()),1):
            p,head,host=members[s]
            bundle=descriptor(site0,original,row,'pack')
            need(bundle['slug']==s and bundle['revision']==head and bundle['state_ref']==row['state_ref'] and bundle['surface_digest']==row['surface_digest'] and bundle.get('semantic_authority') is False,'Pack identity mismatch')
            if registry:
                source=bundle.get('source') or {}
                need(source.get('repository')=='https://github.com/'+registry['repositories'][host]['repository']
                     and source.get('commit')==head,'Pack does not identify the verified source: '+s)
                mode={'derived-public-knowledge':GRAPH_MODE,'derived-hosting-navigation':NATIVE_MODE}
                need(mode.get(bundle['view_kind'])==mode_by_slug[s],'Pack differs from sealed FINISH coverage: '+s)
            bound={'slug':s,'revision':head,'state_ref':row['state_ref'],'surface_digest':row['surface_digest'],'pack_sha256':row['sha256'],'publication_authorized':False}
            print(f'FINAL {i}/127 {s}',flush=True)
            with tempfile.TemporaryDirectory(prefix='source-',dir=out) as tmp:
                project=Path(tmp)/s;project.mkdir();extract(p,head,s,project,include_skope=a.propose_missing and bundle['view_kind']=='derived-public-knowledge')
                if bundle['view_kind']=='derived-public-knowledge':
                    count_sem+=1
                    prior={}
                    for l in LANGS:
                        d=(row.get('localizations') or {}).get(l);need(d,'Missing audited ML6 sidecar: '+s+'/'+l)
                        doc=descriptor(site0,original,d,'lang')
                        need(doc['slug']==s and doc['locale']==l and doc['state_ref']==row['state_ref'] and doc['surface_digest']==row['surface_digest'],'Sidecar scope mismatch')
                        prior[l]={'entries':{r['node_id'] for r in doc['entries']},'relations':{r['relation_id'] for r in doc.get('relations',[])}}
                    baseline=coverage(bundle,prior)
                    for l in LANGS:summary['sidecar_coverage_before'][l].update(baseline[l])
                    final_coverage=baseline
                    try:
                        proj,selection=select_project(project,bundle['knowledge']['graph_path'],a.locals_root,s)
                        summary['project_selection'][s]=selection
                        write(private/(s+'-selected-quartet.json'),{**proposal_binding(proj,project,bound),'selection':selection})
                        need(proj.graph.relative_to(project).as_posix()==bundle['knowledge']['graph_path'],'Selected authoring graph differs from R9')
                        graph=read(proj.graph)
                        need({x['id'] for x in bundle['nodes'] if x['kind']=='notion'}==set(graph['entities']),'Graph node set differs from audited projection')
                        # Check every displayed assertion against its original ID and exact endpoints.
                        asserted={x['id']:x for x in graph['assertions']}
                        for edge in bundle['edges']:
                            ar=asserted.get(edge['assertion_id']);need(ar and ar['subject']==edge['from'] and ar['predicate']==edge['relation'],'Graph edge identity mismatch')
                            obj=ar['object'];need(edge['to']==(obj['id'] if obj['kind']=='entity' else 'value:'+ar['id']),'Graph endpoint differs')
                        resolver=ProjectResolver(proj,coll,list(LANGS),operational=v5)
                        report=resolver.batch()
                        if r7:report=r7(report,resolver)
                        proposal_ids=set()
                        additions,counts=candidate_cells(report,bundle,prior,rawhash(proj.graph),rawhash(proj.catalog),proposal_ids)
                        if any(additions[l]['entries'] or additions[l]['relations'] for l in LANGS):
                            write(private/(s+'-resolution.json'),report)
                        locs={}
                        for l in LANGS:
                            summary['by_locale'][l].update(counts[l])
                            d=additions[l]
                            if d['entries'] or d['relations']:
                                locs[l]=put_resource(site,files,'final-lexical',{'format':'light.final-lexical/1',**bound,'locale':l,'base_sidecar_sha256':row['localizations'][l]['sha256'],**d})
                        if locs:index['members'][s]={'lexical':locs}
                        final_coverage=coverage(bundle,prior,additions)
                        if a.propose_missing and proposal_ids:
                            # Separate optional forensic/proposal phase. No workspace
                            # discovery, no admission, no effect on completed diK status.
                            dest=private/'KRISTALIZER-PROPOSALS'/s
                            dest.parent.mkdir(parents=True,exist_ok=True)
                            log=private/(s+'-kristalizer.log')
                            bind=private/(s+'-proposal-binding.json')
                            try:
                                write(bind,{**proposal_binding(proj,project,bound),'target_ids':sorted(proposal_ids)})
                                print(f'  KRISTALIZER {s}: bounded analysis ({a.proposal_timeout}s max)',flush=True)
                                with log.open('xb') as f:
                                    try:
                                        code=subprocess.run([sys.executable,'-B',str(Path(__file__).parent/'proposal_worker.py'),
                                            '--project',str(project),'--binding',str(bind),'--output',str(dest),
                                            '--index',a.compact,'--kristalizer',a.kristalizer,'--owner-core',a.owner_core],
                                            stdout=f,stderr=subprocess.STDOUT,timeout=a.proposal_timeout).returncode
                                    except subprocess.TimeoutExpired:code=-1
                                if code==0:
                                    result=read(dest/'SUMMARY.json')
                                    need(result['publication_authorized'] is False and result['slug']==s,'Proposal report scope mismatch')
                                    summary['kristalizer_counts'][s]=result['candidates']
                                    summary['kristalizer_proposals'][s]='CANDIDATES_ONLY' if result['candidates'] else 'NO_CANDIDATES'
                                else:
                                    summary['kristalizer_proposals'][s]='TIMEOUT' if code==-1 else 'ANALYSIS_REFUSED'
                            except Exception as exc:
                                write(private/(s+'-proposal-refusal.json'),{'type':type(exc).__name__,'message':str(exc)})
                                summary['kristalizer_proposals'][s]='ANALYSIS_REFUSED'
                            print('  KRISTALIZER '+s+': '+summary['kristalizer_proposals'][s],flush=True)
                    except Exception as exc:
                        # Preserve the exact audited R9 representation; local detail is not shared.
                        detail={'type':type(exc).__name__,'message':str(exc)}
                        if re.fullmatch(r'REGISTERED_V11_[A-Z_]+',str(exc)):
                            summary['selection_refused_codes'][s]=str(exc)
                            detail['graph_path']=bundle['knowledge']['graph_path']
                            rows=read(project/'canon/state.index.json')['canonical_artifacts']
                            detail['registered_v11']=[{'role':role,'path':r['path'],'sha256':rawhash(project/relpath(r['path']))}
                                for r in rows for role,cid in V11_CONTRACTS.items()
                                if (r.get('logical_contract') or {}).get('id')==cid and (project/relpath(r['path'])).is_file()]
                        write(private/(s+'-refusal.json'),detail)
                        summary['lexical_refused'][s]=type(exc).__name__
                    for l in LANGS:summary['sidecar_coverage_after'][l].update(final_coverage[l])
                elif bundle['view_kind']=='derived-hosting-navigation':
                    count_other+=1
                    try:
                        result=inspect_content(project);sum0,nodes,assertions,terms,deps=result
                        need(sum0.get('state_ref') in (None,row['state_ref']),'Native reader state mismatch')
                        view=native_view(sum0,nodes,assertions,deps,project)
                        # Keep actual source contracts and bounded original structured record samples.
                        for item in view['items']:
                            if item['content_coverage'] not in ('embedded_canonical_content','structured_native','structural_logical_payload'):continue
                            obj=read(project/item['path'])
                            # Data only, no source code execution; canonical pointer is explicit.
                            fields={}
                            for k,v in obj.items():
                                if isinstance(v,list): fields[k]={'length':len(v),'sample':v[:2]}
                                elif isinstance(v,(str,bool,int,float)) or v is None: fields[k]=v
                                elif isinstance(v,dict):fields[k]={'keys':list(v)[:30]}
                            # Bounded source sample, never truncate JSON mid-record.
                            if len(encoded(fields))<=24*1024:item['structured_sample']=fields
                    except Exception as exc:
                        write(private/(s+'-native-refusal.json'),{'type':type(exc).__name__,'message':str(exc)})
                        view={'mode':'refused','coverage':'not_evaluated','items':[],'assertions':[],'assertions_total':0,'unrecognized':0,'issues_count':1}
                    summary['native'][s]={'mode':view['mode'],'coverage':view['coverage'],'artifacts':len(view['items']),'assertions':view['assertions_total'],'unrecognized':view['unrecognized'],'issues':view['issues_count']}
                    summary['native_counts'][view['mode']]+=1
                    index['members'][s]={'native':put_resource(site,files,'final-native',{'format':'light.final-native/1',**bound,**view})}
                else:raise RuntimeError('Unsupported audited bundle mode: '+s)
            summary['scopes_checked']+=6
    need((count_sem,count_other)==(77,50),'Unexpected audited source split')
    for name,(p,h) in hosts.items():need(git(p,'rev-parse','HEAD').decode().strip()==h,'Clone advanced during batch')
    if registry:
        need('sha256:'+rawhash(checked_path(registry_path))==registry_sha256,'Registry bytes changed during batch')
    for rel,rec in original.items():claim(site0/rel,rec);claim(site/rel,rec)
    # Only the new candidate app and HTML are adapted; every original data byte stays as audited.
    indexd=put_resource(site,files,'final-index',index)
    subprocess.run([a.node,str(Path(__file__).parent/'validate-candidate.mjs'),str(site),json.dumps(indexd,separators=(',',':'))],check=True)
    app=(site/'app.js').read_text(encoding='utf-8')
    need(app.count('async function fetchLocalization(')==1 and app.count('function render() {')==1,'R9 app hook differs; do not patch an unknown reader')
    app=app.replace('async function fetchLocalization(','async function finalR9FetchLocalization(',1).replace('function render() {','function finalR9Render() {',1)
    extra=(Path(__file__).parent/'reader-hook.js').read_text('utf-8').replace('__FINAL_INDEX__',json.dumps(indexd,separators=(',',':')))
    app=app+'\n'+extra+'\n'
    # Concept-first navigation: only presentation bytes are replaced.
    from light_patch import patch_app, patch_helpers
    helper=site/'exploration-v19.mjs'
    helper.write_bytes(patch_helpers(helper.read_text('utf-8')).encode('utf-8'))
    files['exploration-v19.mjs']={'bytes':helper.stat().st_size,'sha256':'sha256:'+rawhash(helper)}
    subprocess.run([a.node,'--check',str(helper)],check=True)
    app=patch_app(app,True)
    (site/'app.js').write_bytes(app.encode('utf-8'))
    files['app.js']={'bytes':(site/'app.js').stat().st_size,'sha256':'sha256:'+rawhash(site/'app.js')}
    subprocess.run([a.node,'--input-type=module','--check'],input=app.encode(),check=True)
    # A transport inventory is separate from the existing R9 inventory and no qualification is inherited.
    write(out/'FINAL-INVENTORY.json',{'format':'light.final-private-inventory/1','publication_authorized':False,'files':files})
    summary['original_data_unchanged']=True;summary['native_observation_not_activation']=True
    summary['native_graph_projection_count']=0
    summary['semantic_projection_count_r9']=count_sem
    summary['native_views_added']=count_other
    summary['native_views_with_recognized_artifacts']=sum(v['artifacts']>v['unrecognized'] for v in summary['native'].values())
    summary['exact_additions']=sum(c['new_exact_entries']+c['new_exact_relations'] for c in summary['by_locale'].values())
    summary['lexical_scopes_refreshed']=(count_sem-len(summary['lexical_refused']))*6
    summary['status']='PRIVATE_ADDITIVE_CANDIDATE_PARTIAL' # no claim of six-language completeness
    summary['C4']='NOT_RUN_PRIVATE_ONLY'
    summary['resources']=len(files)
    write(out/'REPORTS-A-PARTAGER'/'SUMMARY.json',summary)
    print(json.dumps(summary['by_locale'],ensure_ascii=False),flush=True)
    print('FINAL CANDIDATE:',site,flush=True)
    return summary

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('manager','light','dik','clones','r9','out','node'):p.add_argument('--'+k,required=True)
    for k in ('v5','v6','r7','kristalizer','compact','locals-root','owner-core'):p.add_argument('--'+k)
    p.add_argument('--registry',help='Manager-verified registry for a new FINISH generation')
    p.add_argument('--r9-receipt-sha256',help='sha256: digest of the new FINISH-RECEIPT.json')
    p.add_argument('--propose-missing',action='store_true')
    p.add_argument('--proposal-timeout',type=int,default=120)
    a=p.parse_args()
    if bool(a.registry)!=bool(a.r9_receipt_sha256):p.error('--registry and --r9-receipt-sha256 must be used together')
    if a.r9_receipt_sha256 and not re.fullmatch(r'sha256:[a-f0-9]{64}',a.r9_receipt_sha256):p.error('Invalid FINISH receipt digest')
    if not 10<=a.proposal_timeout<=3600:p.error('proposal-timeout must be 10..3600 seconds')
    if a.propose_missing and (not a.kristalizer or not a.compact or not a.owner_core or not Path(a.owner_core).is_file() or not (Path(a.kristalizer)/'kristalizer.py').is_file() or not Path(a.compact).is_file()):p.error('Provide the existing Kristalizer and compact index for proposals')
    try:build(a)
    except Exception as exc:
        import traceback
        print('STOP FINAL: '+str(exc),file=sys.stderr)
        traceback.print_exc(file=sys.stderr);return 1
    return 0
if __name__=='__main__':raise SystemExit(main())
