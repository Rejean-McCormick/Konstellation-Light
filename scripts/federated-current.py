"""Build from Manager's current registry and the exact committed Git blobs, not kristal-public."""
from __future__ import annotations
import argparse, importlib.util, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from types import SimpleNamespace
ROOT=Path(__file__).resolve().parents[1]
def need(ok,msg):
    if not ok:raise ValueError(msg)
def run(a):
    sys.path.insert(0,str(a.manager.resolve()))
    from kristal_manager import current_federation as current
    from kristal_manager import github_federation as fed
    spec=importlib.util.spec_from_file_location('legacy_blob_reader',ROOT/'scripts/federated-light.py')
    ext=importlib.util.module_from_spec(spec);spec.loader.exec_module(ext)
    # Reuse reviewed immutable Git-blob reader, not the historical plan/prepare function.
    def read_git(p,*args):return subprocess.check_output(['git','-C',str(p),*args],env=ext.git_env())
    ext.boot=SimpleNamespace(git=read_git)
    a.clones=fed._safe(a.clones);out=fed._safe(a.out);fed._outside_git(out)
    need(not out.exists(),'New output required')
    for inp in (a.clones,ROOT,a.manager.resolve(),a.registry.resolve()):
        need(not out.is_relative_to(inp) and not inp.is_relative_to(out),'Output overlaps input')
    doc=current.verify(a.clones,a.registry)
    out.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(prefix='.r9-capture-',dir=out.parent))
    try:
        sources=stage/'sources';sources.mkdir()
        budget={'bytes':0,'files':0};hosts=[]
        for name,r in doc['repositories'].items():
            p,head=fed._checkout(a.clones,name);need(head==r['commit'],'HEAD drift: '+name)
            t=sources/name;t.mkdir()
            print('Extracting '+name,flush=True);ext.extract(p,head,set(r['members']),t,budget)
            index=json.loads((t/'kristals/index.json').read_bytes());need(index['index_digest']==r['index_digest'],'Index drift: '+name)
            hosts.append({'name':name,'repository':r['repository'],'commit':head,'index_digest':r['index_digest'],
                         'members':[{'slug':s,**m} for s,m in r['members'].items()]})
        # Declared native contracts, never convert arbitrary assertions or claim activation.
        contracts={}
        for h in hosts:
            for m in h['members']:
                s=m['slug'];f=sources/h['name']/'kristals'/s/'canon/state.index.json'
                rows=[]
                if f.is_file() and f.stat().st_size<=16*1024**2:
                    j=json.loads(f.read_bytes())
                    for rec in j.get('canonical_artifacts',[]):
                        if not isinstance(rec,dict):continue
                        c=rec.get('logical_contract') or {}
                        rows.append({'path':rec.get('path'),'contract':c.get('id') if isinstance(c,dict) else None})
                contracts[s]={'declared_artifacts':rows,'v11_graph_declared':any(r['contract']=='kristal.v11.semantic-graph' for r in rows),'activation':'NOT_EVALUATED'}
        ext.write_json(stage/'FEDERATION-SOURCES.json',{'format':ext.FORMAT,'visibility':'private-local','publication_authorized':False,
          'qualification':'NOT_EVALUATED','registry_digest':doc['registry_digest'],'remote_verified':doc['remote_checked'],'repositories':hosts,'kristals':127,'git_bytes':budget['bytes'],'git_files':budget['files']})
        ext.write_json(stage/'NATIVE-CONTRACTS.json',{'format':'light.declared-native-contracts/1','publication_authorized':False,'members':contracts})
        subprocess.run([a.node,str(ROOT/'scripts/build-federated-light.mjs'),str(stage)],check=True)
        need(current.verify(a.clones,a.registry)==doc,'Registry changed during build')
        shutil.rmtree(sources)
        need(not out.exists(),'Output appeared')
        stage.rename(out)
    finally:
        if stage.exists():shutil.rmtree(stage)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('manager','clones','registry','out'):p.add_argument('--'+k,type=Path,required=True)
    p.add_argument('--node',default='node',help='Node.js executable (default: node from PATH)')
    a=p.parse_args()
    try:run(a);return 0
    except Exception as e:print('STOP: '+str(e),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
