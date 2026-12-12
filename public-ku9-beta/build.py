"""Reproducible public beta build. No publishing commands; exact B seal required."""
import argparse, hashlib, json, os, shutil, subprocess, sys, time, re
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS=json.loads((HERE/'pins.json').read_text(encoding='utf-8'))
LANGS=['fr','en','es','it','fi','de']
REPO='Rejean-McCormick/kristal-public'
URL='https://github.com/'+REPO
COMMIT='e1ff7897d6db591e0bde1a3311ad34a5fd91d4d5'
INDEX='sha256:b3e8c1d4babde56641b8964e1fcd59e2111767ed60ac1f45d831e6c81fdca055'
INDEX_BYTES='sha256:7a3fb0393a337d1776ed121c96b58354e238c5192c308f1f5c5861c80f7aca39'
SEAL='f7e7d3b45bec5377f9f4840215b045dcb26ce5e95a42082355bcc537a2c75c6f'
LOGO='c2a2c3522a8867502e69648545ca7ff3eb2432b63109fe203b3a116b70bd69cd'
NOTICE_STYLE='position:relative;z-index:10;padding:0.7rem 1rem;margin:0;background:#fff3cd;color:#392800;border-bottom:2px solid #8a6d00;font:600 0.93rem/1.5 system-ui,sans-serif'

def sha(b): return hashlib.sha256(b).hexdigest()

def require(ok,msg):
    if not ok: raise RuntimeError(msg)

def regular(p):
    p=Path(p)
    for a in [p,*p.parents]:
        s=a.lstat()
        require(not a.is_symlink() and not (getattr(s,'st_file_attributes',0)&0x400),f'Lien/reparse point interdit: {a}')
    require(p.is_file(),f'Fichier absent: {p}'); return p.read_bytes()

def normalize(b): return b.replace(b'\r\n',b'\n')

def source_snapshot(repo):
    out={}
    for name,h in PINS['source_files'].items():
        b=normalize(regular(repo/name));require(sha(b)==h,f'Source modifiee depuis snapshot: {name}');out[name]=b
    return out

def adapt(files):
    files=dict(files)
    app=files['light/src/app.js'].decode('utf-8')
    needle='function drawInspection(){'
    hook="  const localizedDefinition=state.localized?.get(n.id)?.definition;"
    require(app.count(needle)==1 and app.count(hook)==1 and 'drawPublicKnowledgeSummary' not in app,'Ancre native inattendue')
    app=app.replace(needle,(HERE/'inspector.js').read_text(encoding='utf-8')+'\n'+needle).replace(hook,'  drawPublicKnowledgeSummary(target,d,n);\n'+hook)
    # Clear prior selection during a new load and after integrity/network failure.
    load_anchor="  $('visual').replaceChildren(element('div', 'loading', t('checkingBundle')));"
    failure_anchor="function showFailure(err) {\n  state.bundle = null;"
    require(app.count(load_anchor)==1 and app.count(failure_anchor)==1,'Ancres de reinitialisation inattendues')
    app=app.replace(load_anchor,"  $('inspection').replaceChildren();\n"+load_anchor).replace(failure_anchor,failure_anchor+"\n  $('inspection').replaceChildren();")
    files['light/src/app.js']=app.encode('utf-8')
    files['light/src/style.css']+=b'\n'+(HERE/'inspector.css').read_bytes()
    old=b"const CACHE = 'konstellation-light-public-v231-ml6-source';"
    require(files['light/src/sw.js'].count(old)==1,'Cache source inattendu')
    files['light/src/sw.js']=files['light/src/sw.js'].replace(old,b"const CACHE = 'konstellation-light-public-ku9-adaptation-a';")
    return files

def run(args,cwd,log,timeout):
    print('LIGHT PUBLIC A:',log.name,flush=True)
    with log.open('w',encoding='utf-8') as f:
        p=subprocess.Popen([str(x) for x in args],cwd=cwd,stdout=f,stderr=subprocess.STDOUT)
        try:
            begin=time.monotonic()
            while p.poll() is None:
                if time.monotonic()-begin>timeout:
                    p.kill();p.wait();raise RuntimeError(f'Delai depasse: {log.name}')
                time.sleep(1)
                if int(time.monotonic()-begin)%15==0: print(f'  {log.name} : {int(time.monotonic()-begin)} s',flush=True)
        finally:
            if p.poll() is None:p.kill();p.wait()
    if p.returncode:
        tail=log.read_text(encoding='utf-8',errors='replace')[-2500:]
        raise RuntimeError(f'{log.name}: code {p.returncode}\n{tail}')

def doc(p):return json.loads(regular(p))

def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def digest_inventory(v):return sha(json.dumps(v,sort_keys=True,separators=(',',':')).encode())

def safe_dir(p):
    for a in [p,*p.parents]:
        st=a.lstat();require(a.is_dir() and not a.is_symlink() and not (getattr(st,'st_file_attributes',0)&0x400),'Dossier non regulier: '+str(a))

def inventory(site):
    safe_dir(site);out={}
    for p in site.rglob('*'):
        st=p.lstat();require(not p.is_symlink() and not (getattr(st,'st_file_attributes',0)&0x400),'Lien dans le site: '+str(p))
        if p.is_dir():continue
        out[p.relative_to(site).as_posix()]=sha(regular(p))
    return out

def browser_pass(b):
    expected={(s,l,w) for s in ['biology','accounting'] for l in LANGS for w in [390,1440]}
    rows=b['runs'];lex=b['lexical']
    require(b['status']=='PASS' and b['page_errors']==b['external_requests']==0 and len(rows)==24 and {(r['slug'],r['locale'],r['width']) for r in rows}==expected,'Recette navigateur incomplete')
    require(all(r['status']=='PASS' and r['min_height']>=36 and r['keyboard_activations']==6 and r['focus_loss']==0 and r['no_tab_requests'] is True for r in rows),'Ergonomie non conforme')
    require(len(lex)==6 and {r['locale'] for r in lex}==set(LANGS) and all(r['status']=='PASS' and all(r[k] is True for k in ['label','alias','provenance']) for r in lex),'Lexique non qualifie')

def verify_source_pin(pin,index):
    require(pin['format']=='konstellation.light-technical-source-pin/1.0' and pin['repository']==REPO and pin['branch']=='main' and pin['count']==127 and pin['index_digest']==PINS['source_index_digest'] and re.fullmatch('[a-f0-9]{40}',pin['commit']) and all(pin[k] is False for k in ['qualification_verified','authorization_verified','publication_verified','pages_deploy']),'Source publique differente')
    require(pin['index_file_sha256']=='sha256:'+sha(index) and json.loads(index)['index_digest']==pin['index_digest'],'Index du commit local different du distant')

def finish_notice(site,commit):
    p=site/'index.html';h=regular(p).decode('utf-8');old='style="'+NOTICE_STYLE+'"';require(h.count(old)==1 and h.count('id="konstellation-public-beta-disclosure"')==1,'Estampille historique inattendue')
    original='data-ui="betaDisclosure127" '+old+'>'
    require(h.count(original)==1,'Attribut de traduction de la beta absent')
    h=h.replace(original,'class="ku9-public-beta-notice"><span data-ui="betaDisclosure127">').replace('aucune certification sémantique ou éditoriale.</aside>','aucune certification sémantique ou éditoriale.</span> <span lang="fr">Wikidata : libellés, alias et descriptions CC0, couverture partielle.</span> <span lang="en">Wikidata: CC0 labels, aliases and descriptions, partial coverage.</span></aside>');require('Wikidata :' in h,'Mention source absente');p.write_bytes(h.encode('utf-8'))
    with (site/'style.css').open('ab') as f:f.write(('\n.ku9-public-beta-notice{'+NOTICE_STYLE+';overflow-wrap:anywhere}\n').encode())
    sw=site/'sw.js';b=regular(sw);old=b'konstellation-light-public-ku9-adaptation-a';require(b.count(old)==1,'Cache A inattendu');sw.write_bytes(b.replace(old,('konstellation-light-public-ku9-beta-'+commit[:12]).encode()))

# Payload is limited to a catalog, a hash inventory and the exact 96 content-addressed
# public Wikidata files. No graph packs, local reports, databases or private paths.
def validate_manifest(m):
    require(isinstance(m,dict) and len(m)==240 and digest_inventory(m)==SEAL,'B seal differs')
    fixed={'.nojekyll','index.html','app.js','graph-core.mjs','profile.mjs','semantic-display.mjs','multilingual-read.mjs','ui-languages.mjs','style.css','visual-v17.css','visual-v19.css','visual-v20.css','visual-v21.css','exploration-v19.mjs','sw.js','assets/logo_k.svg','data/catalog.json'}
    require(set(m)==fixed|{n for n in m if re.fullmatch(r'data/(pack|lang)-[a-f0-9]{64}\.json',n)},'Unapproved B path')
    require(sum(n.startswith('data/pack-') for n in m)==127 and sum(n.startswith('data/lang-') for n in m)==96,'B file counts differ')
    require(all(re.fullmatch('[a-f0-9]{64}',v) for v in m.values()),'Invalid file digest')
    require(all(n.split('-')[-1][:-5]==v for n,v in m.items() if re.fullmatch(r'data/(pack|lang)-[a-f0-9]{64}\.json',n)),'Content address differs')
    return m

def check_payload(payload):
    m=validate_manifest(doc(payload/'site-sha256.json'))
    names={'site-sha256.json','data/catalog.json'}|{n for n in m if n.startswith('data/lang-')}
    observed=inventory(payload)
    require(set(observed)==names,'Unexpected staged payload file')
    require(all(observed[n]==m[n] for n in names-{'site-sha256.json'}),'Staged public bytes changed')
    cat=doc(payload/'data/catalog.json');require(cat['lexical_source']=='wikidata-public-cc0-v1' and len(cat['entries'])==127,'Catalog mismatch')
    require(len({r['slug'] for r in cat['entries']})==127,'Duplicate slug')
    require({r['path'] for r in cat['entries']}=={n for n in m if n.startswith('data/pack-')},'Graph inventory differs')
    langs=[];samples=[]
    for r in cat['entries']:
        require(r['revision']==COMMIT and r['sha256']=='sha256:'+m[r['path']],'Catalog provenance differs')
        loc=r.get('localizations',{});require(not loc or set(loc)==set(LANGS),'Language scope differs')
        for l,d in loc.items():
            rel=d['path'];require(rel in names and rel.startswith('data/lang-'),'Language path invalid')
            raw=regular(payload/rel);require(len(raw)==d['bytes'] and d['sha256']=='sha256:'+m[rel],'Language digest differs')
            data=json.loads(raw);require(data['locale']==l and data['slug']==r['slug'],'Language identity differs')
            langs.append(rel)
            def valid(s):return 3<=len(s.encode('utf-16-le'))//2<=200
            rows=data['entries'];sample=next((e for e in rows if valid(e['label']) and any(valid(a) for a in e.get('aliases',[]))),None) or next((e for e in rows if valid(e['label'])),None)
            if sample:samples.append({'slug':r['slug'],'revision':COMMIT,'locale':l,'node':sample['node_id'],'label':sample['label'],'alias':next((a for a in sample.get('aliases',[]) if valid(a)),None)})
    require(len(langs)==96 and len(set(langs))==96 and set(langs)=={n for n in m if n.startswith('data/lang-')},'96 unique language packs required')
    require(all(any(s['locale']==l and s['alias'] for s in samples) for l in LANGS),'Missing lexical witness')
    return m,cat,samples

def attach_payload(site,payload,m,expected):
    base=doc(site/'data/catalog.json')
    stripped={**expected,'entries':[{k:v for k,v in r.items() if k!='localizations'} for r in expected['entries']]};stripped.pop('lexical_source')
    require(base==stripped,'Remote graph/catalog differs from B')
    for n in m:
        if n.startswith('data/pack-'):require(sha(regular(site/n))==m[n],'Remote graph pack differs: '+n)
        if n.startswith('data/lang-'):
            with (site/n).open('xb') as f:f.write(regular(payload/n))
    (site/'data/catalog.json').write_bytes(regular(payload/'data/catalog.json'))

def build(repo,work,collection=None,playwright=None,chromium=None):
    require(not work.exists(),'Fresh work folder required');work.mkdir(parents=True);logs=work/'LOGS';logs.mkdir()
    payload=HERE/'payload';m,cat,samples=check_payload(payload)
    original=source_snapshot(repo);logo=regular(repo/'light/src/assets/logo_k.svg');require(sha(logo)==LOGO,'Logo changed')
    project=work/'BUILD-SOURCES';project.mkdir();new=adapt(original);new['light/src/assets/logo_k.svg']=logo
    for n,b in new.items():p=project/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    node=shutil.which('node');require(node,'Node required')
    def call(args,name,timeout):run([node,*args],project,logs/name,timeout)
    call(['--test',HERE/'inspector.test.mjs',HERE/'lexical-browser.test.mjs'],'inspector-tests.log',120)
    call(['--test',*PINS['original_tests']],'original-tests.log',300)
    # In CI the official importer fetches ONLY the exact public commit from GitHub.
    if collection is None:
        collection=work/'PUBLIC-COMMIT'
        call([project/'scripts/import-pinned-collection.mjs','--repository',REPO,'--commit',COMMIT,'--expected-index-digest',INDEX,'--out',collection],'public-import.log',1800)
    # Local caller must extract the exact Git object; local proof is not deployment authority.
    pin={'format':'konstellation.light-technical-source-pin/1.0','repository':REPO,'branch':'main','commit':COMMIT,'count':127,'index_digest':INDEX,'index_file_sha256':INDEX_BYTES,'qualification_verified':False,'authorization_verified':False,'publication_verified':False,'pages_deploy':False,'usage':'READ_ONLY_TECHNICAL_PREVIEW_ONLY'}
    verify_source_pin(pin,regular(collection/'kristals/index.json'));pinfile=work/'source-pin.json';write(pinfile,pin)
    site=work/'SITE-CANDIDAT';call([project/'scripts/build-light.mjs','--collection',collection,'--out',site,'--public','YES','--revision',COMMIT,'--repository',URL,'--commit',COMMIT],'build.log',1200)
    p=subprocess.run([node,str(project/'scripts/c4-publication-gate.mjs'),'--site',str(site)],cwd=project,capture_output=True,timeout=180)
    (logs/'c4.log').write_bytes(p.stdout+p.stderr);require(p.returncode==3,'C4 base integrity/gate unexpected');g=json.loads(p.stdout);require(g['integrity']=='PASS' and g['github_pages_gate']=='BLOCK_REAL_COLLECTION','C4 must remain blocked')
    attach_payload(site,payload,m,cat)
    call([project/'scripts/estampiller-beta-publique-126.mjs','--expected-count','127','--site',site,'--source-report',pinfile],'stamp.log',120);finish_notice(site,COMMIT)
    verify=[project/'scripts/ml6-wikidata-public.mjs','verify',collection,site,project/'public-ml6-source/scope.json','sha256:'+PINS['source_scope_sha256']]
    call(verify,'public-verify.log',1200);require(inventory(site)==m,'Rebuilt 240-file site differs from B')
    # Preserve sample order from scope, same as historical acquisition.
    scope=doc(project/'public-ml6-source/scope.json');order={g['slug']:i for i,g in enumerate(scope['groups'])};samples.sort(key=lambda s:(order[s['slug']],LANGS.index(s['locale'])))
    (work/'WIKIDATA').mkdir();write(work/'WIKIDATA/samples.json',samples)
    if playwright:
        args=[HERE/'browser.mjs',site,playwright,work/'browser.json'];
        if chromium:args.append(chromium)
        call(args,'browser.log',900);br=doc(work/'browser.json');browser_pass(br);require(br['beta_notice_checked']==24 and br['pages_path']=='/Konstellation-Light/','Pages browser coverage incomplete')
    call(verify,'final-verify.log',1200);require(inventory(site)==m and source_snapshot(repo)==original and sha(regular(repo/'light/src/assets/logo_k.svg'))==LOGO,'Drift after verification')
    return site

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--repo',required=True,type=Path);p.add_argument('--work',required=True,type=Path);p.add_argument('--playwright',required=True,type=Path);a=p.parse_args()
    site=build(a.repo.resolve(),a.work.resolve(),playwright=a.playwright.resolve());print('EXACT_PUBLIC_BETA_REBUILT:',SEAL,site)
