#!/usr/bin/env python3
"""Capture verified singleton Git objects; build the native Light UI, local only."""
from __future__ import annotations
import argparse, importlib.util, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from types import SimpleNamespace
from export_catalog import build_catalog, load_contract, public_observation, need
ROOT=Path(__file__).resolve().parents[2]

def load_blob_reader():
    spec=importlib.util.spec_from_file_location('light_immutable_blob_reader',ROOT/'scripts/federated-light.py')
    need(spec is not None and spec.loader is not None,'Native Git blob reader absent')
    ext=importlib.util.module_from_spec(spec);spec.loader.exec_module(ext)
    def read_git(p,*args):
        return subprocess.check_output(['git','-C',str(p),*args],env=ext.git_env())
    ext.boot=SimpleNamespace(git=read_git)
    return ext

def run(a,fed,continuity,contract,ext):
    clones=fed._safe(a.clones);registry=fed._safe(a.registry);out=fed._safe(a.out)
    fed._outside_git(out)
    for inp in (clones,registry,ROOT,a.manager.resolve(),a.framework.resolve()):
        need(not out.is_relative_to(inp) and not inp.is_relative_to(out),'Output overlaps input')
    need(not out.exists(),'New preview directory required')
    original=fed.load_registry(registry)
    public=a.audience=='public-candidate'
    catalog=build_catalog(fed,continuity,contract,registry,clones,'public' if public else 'local-private',a.delay)
    need(fed.load_registry(registry)==original,'Routing registry changed during capture')
    # Empty public catalog is valid but native Light requires at least one entry.
    out.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(prefix='.light-v2-',dir=out.parent))
    try:
        ext.write_json(stage/'ROUTING-CATALOG.json',catalog)
        if not catalog['count']:
            need(public,'Empty private federation is invalid')
            ext.write_json(stage/'READING-REPORT.json',{'status':'EMPTY_PUBLIC_CATALOG','publication_authorized':False,'kristals':0})
        else:
            sources=stage/'sources';sources.mkdir()
            budget={'bytes':0,'files':0};hosts=[]
            for row in catalog['kristals']:
                slug=row['slug'];name='kristal-'+slug
                p,head=fed._checkout(clones,name)
                need(head==row['commit'],'Selected clone moved during capture')
                # For public candidates, visibility was verified before any blob read by build_catalog.
                # Check again immediately before copying source files to the generation.
                if public:need(public_observation(fed,name)==(head,row['categories']),'Public route changed')
                target=sources/name;target.mkdir()
                ext.extract(p,head,{slug},target,budget)
                index=json.loads((target/'kristals/index.json').read_bytes())
                manifest=json.loads((target/'kristals'/slug/'.kristal/sync-manifest.json').read_bytes())
                need(index['count']==1 and len(index['kristals'])==1 and index['kristals'][0]['slug']==slug and
                     index['kristals'][0]['state_ref']==row['state_ref'] and index['kristals'][0]['surface_digest']==row['surface_digest'],
                     'Captured singleton index does not match verified route')
                profile=manifest.get('read_surface_format')
                need(profile in ('kristal.github-read-surface/1.0','kristal.github-private-read-surface/1.0'), 'Unexpected read profile')
                need(not public or profile=='kristal.github-read-surface/1.0','Private-limited surface in public preview')
                hosts.append({'name':name,'repository':row['repository'],'commit':head,'index_digest':index['index_digest'],
                              'visibility':row['visibility'],'categories':row['categories'],'profile':profile,
                              'members':[{k:row[k] for k in ('slug','tree','state_ref','surface_digest')}]})
                print(f'Capture Light V2: {len(hosts)}/{catalog["count"]}',flush=True)
            ext.write_json(stage/'FEDERATION-SOURCES.json',{'format':ext.FORMAT,'visibility':'private-local',
                'publication_authorized':False,'qualification':'NOT_EVALUATED','topology':'singleton-v2',
                'audience':a.audience,'remote_verified':public,'repositories':hosts,'kristals':len(hosts),
                'git_bytes':budget['bytes'],'git_files':budget['files']})
            subprocess.run(['node',str(ROOT/'scripts/build-federated-light.mjs'),str(stage)],check=True)
            # Do not retain extracted raw Git surfaces in the preview directory.
            shutil.rmtree(sources)
        for row in catalog['kristals']:
            name='kristal-'+row['slug'];_,head=fed._checkout(clones,name)
            need(head==row['commit'],'Selected clone moved during preview build')
            if public:need(public_observation(fed,name)==(head,row['categories']),'Public route changed during preview build')
        need(fed.load_registry(registry)==original,'Routing registry changed during preview build')
        need(not out.exists() and fed._safe(out)==out,'Preview destination appeared or changed')
        stage.rename(out)
        return {'status':'NATIVE_LIGHT_PREVIEW_READY' if catalog['count'] else 'EMPTY_PUBLIC_CATALOG',
                'audience':a.audience,'kristals':catalog['count'],'publication_authorized':False,'out':str(out)}
    finally:
        if stage.exists():shutil.rmtree(stage)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('manager','framework','clones','out'):p.add_argument('--'+name,type=Path,required=True)
    p.add_argument('--registry',type=Path,help='Default: Manager active registry (must be V2)')
    p.add_argument('--audience',choices=('local-private','public-candidate'),required=True)
    p.add_argument('--delay',type=float,default=0.5)
    a=p.parse_args()
    try:
        manager=a.manager.resolve(strict=True)
        sys.path.insert(0,str(manager))
        from kristal_manager import github_federation as fed, publication_continuity as continuity
        need(all(Path(x.__file__).resolve().is_relative_to(manager) for x in (fed,continuity)),'Manager import outside specified root')
        a.registry=a.registry or fed.default_registry()
        result=run(a,fed,continuity,load_contract(a.framework.resolve(strict=True)),load_blob_reader())
        print(json.dumps(result,ensure_ascii=False));return 0
    except Exception as exc:
        # Do not emit the content of a private path/manifest or credential.
        print('STOP: native Light V2 capture failed ('+type(exc).__name__+'). No publication performed.',file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
