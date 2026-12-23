"""Backward-compatible Kristalizer registered-quartet API correction.
Prepare an exact, tested source file outside the owner checkout before installation.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, sys
from pathlib import Path

OLD_DISCOVERY = """def v11_assets(project):
    p=project/'.kristal/v11/authoring.json'
    if p.is_file():
"""
NEW_DISCOVERY = """def v11_assets(project, *, registered_paths=None):
    p=project/'.kristal/v11/authoring.json'
    active_profile=p.is_file()
    if registered_paths is not None:
        # Explicit committed quartet, not implicit discovery or authoring activation.
        contracts={'graph':'kristal.v11.semantic-graph',
                   'registry':'kristal.v11.identity-registry',
                   'crosswalk':'kristal.v11.external-crosswalk',
                   'catalog':'kristal.v11.dictionary-catalog'}
        types={'graph':'kristal_semantic_graph','registry':'kristal_identity_registry',
               'crosswalk':'kristal_external_crosswalk','catalog':'kristal_dictionary_catalog'}
        if not isinstance(registered_paths,dict) or set(registered_paths)!=set(contracts):
            raise ValueError('Quartet v11 explicite incomplet.')
        rows=load(goodpath(project,'canon/state.index.json'))['canonical_artifacts']
        files={}
        for key,contract in contracts.items():
            rel=registered_paths[key]
            verified=[r for r in rows if r.get('path')==rel]
            if len(verified)!=1 or (verified[0].get('logical_contract') or {}).get('id')!=contract:
                raise ValueError('Artefact v11 non enregistré: '+key)
            path=goodpath(project,rel)
            obj=load(path)
            if obj.get('schema_version')!='11.0' or obj.get('artifact_type')!=types[key]:
                raise ValueError('Contrat v11 incompatible: '+key)
            files[key]=path
        if len(set(files.values()))!=len(contracts):
            raise ValueError('Artefacts v11 non distincts.')
        active_profile=False
        if p.is_file():
            profile=load(p)
            active_profile=all(profile.get(k)==registered_paths[k] for k in contracts)
    elif p.is_file():
"""
OLD_ACTIVE = "'active_profile':p.is_file(), 'ids':"
NEW_ACTIVE = "'active_profile':active_profile, 'ids':"
OLD_AUDIT = """def audit_project(project,db,max_lookups=8):
    assets=v11_assets(project)
"""
NEW_AUDIT = """def audit_project(project,db,max_lookups=8,*,registered_paths=None,include_topics=True,semantic_ids=None):
    assets=v11_assets(project,registered_paths=registered_paths)
"""
OLD_TOPICS = '    topics,suggestions,catalog_count=topics_from_sources(project,db,max_lookups)\n'
NEW_TOPICS = '    topics,suggestions,catalog_count=topics_from_sources(project,db,max_lookups) if include_topics else ([],[],0)\n'
# Preserve the owner candidate routine but bind crosswalk rows to this graph namespace.
OLD_MAPPING = "        if er.get('system')=='wikidata':candidate(lr.get('id',''),er.get('id',''),'crosswalk_'+m.get('status','candidate'))"
NEW_MAPPING = "        if lr.get('namespace_id')==ns and er.get('system')=='wikidata':candidate(lr.get('id',''),er.get('id',''),'crosswalk_'+m.get('status','candidate'))"
OLD_IDS = "    ids=assets['ids'];ns=assets['namespace']\n    labels,_=labels_from_catalog(project,assets)"
NEW_IDS = """    ids=assets['ids'];ns=assets['namespace']
    targets=None if semantic_ids is None else set(semantic_ids)
    if targets is not None and (not targets or any(ids.get(x) not in ('entity','property') for x in targets)):
        raise ValueError('Identités cibles non enregistrées.')
    labels,_=labels_from_catalog(project,assets)"""
OLD_CANDIDATE = "    def candidate(local_id,ext,origin):\n        if not ID_RE.fullmatch"
NEW_CANDIDATE = "    def candidate(local_id,ext,origin):\n        if targets is not None and local_id not in targets:return\n        if not ID_RE.fullmatch"
OLD_SEARCH = "        for local,kind in ids.items():\n            if kind not in"
NEW_SEARCH = "        for local,kind in ids.items():\n            if targets is not None and local not in targets:continue\n            if kind not in"
PAIRS=[(OLD_DISCOVERY,NEW_DISCOVERY),(OLD_ACTIVE,NEW_ACTIVE),(OLD_AUDIT,NEW_AUDIT),(OLD_TOPICS,NEW_TOPICS),(OLD_MAPPING,NEW_MAPPING),(OLD_IDS,NEW_IDS),(OLD_CANDIDATE,NEW_CANDIDATE),(OLD_SEARCH,NEW_SEARCH)]

def transform(raw):
    # Preserve BOM and the original newline convention. Refuse changed anchors.
    bom=raw.startswith(b'\xef\xbb\xbf')
    txt=raw.decode('utf-8-sig')
    newline='\r\n' if '\r\n' in txt else '\n'
    if '\r' in txt.replace('\r\n',''):raise RuntimeError('Unsupported Kristalizer newline convention')
    txt=txt.replace('\r\n','\n')
    installed=all(txt.count(new)==1 and txt.count(old)==0 for old,new in PAIRS)
    if not installed:
        for old,new in PAIRS:
            if txt.count(old)!=1 or txt.count(new)!=0:
                raise RuntimeError('Unexpected Kristalizer core API; no owner patch applied')
        for old,new in PAIRS:txt=txt.replace(old,new,1)
    compile(txt,'kristalizer/core.py','exec')
    return (b'\xef\xbb\xbf' if bom else b'')+txt.replace('\n',newline).encode('utf-8')

def prepare(root,out):
    root=Path(root).resolve()
    src=root/'kristalizer/core.py'
    before=src.read_bytes()
    after=transform(before)
    out=Path(out);out.mkdir(parents=True,exist_ok=False)
    (out/'core.py').write_bytes(after)
    receipt={'before':hashlib.sha256(before).hexdigest(),'after':hashlib.sha256(after).hexdigest()}
    (out/'OWNER-PATCH.json').write_text(json.dumps(receipt,indent=2),encoding='utf-8')
    return receipt

def load_prepared(root,path):
    root=Path(root).resolve();path=Path(path).resolve()
    expected=transform((root/'kristalizer/core.py').read_bytes())
    if path.read_bytes()!=expected:raise RuntimeError('Prepared owner source changed or does not derive from installed owner')
    sys.path.insert(0,str(root))
    import kristalizer
    if not Path(kristalizer.__file__).resolve().is_relative_to(root):raise RuntimeError('Unexpected Kristalizer package')
    spec=importlib.util.spec_from_file_location('kristalizer._registered_core',path)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--root',required=True);p.add_argument('--out',required=True)
    a=p.parse_args();print(json.dumps(prepare(a.root,a.out)))
