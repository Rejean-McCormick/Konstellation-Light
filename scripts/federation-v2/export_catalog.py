#!/usr/bin/env python3
"""Build a new local, commit-pinned catalog candidate. No remote mutations."""
from __future__ import annotations
import argparse
import datetime
import importlib.util
import json
from pathlib import Path
import re
import sys
import time

FORMAT = 'kristal.github-reader-catalog/1.0'
REGISTRY = 'koa.manager.github-federation-registry/2.0'
OID = re.compile(r'^[a-f0-9]{40}$')
SHA = re.compile(r'^sha256:[a-f0-9]{64}$')
CATEGORY = re.compile(r'^kristal-category-([a-z0-9][a-z0-9-]*)$')

def need(ok, message):
    if not ok:
        raise ValueError(message)

def public_observation(fed, name):
    # GET only. Deliberately never called for a route classified private in registry.
    full = fed.OWNER + '/' + name
    metadata = json.loads(fed._run(['gh','api','--method','GET','repos/'+full,'--hostname','github.com']))
    need(str(metadata.get('full_name','')).casefold()==full.casefold()
         and metadata.get('private') is False and metadata.get('visibility')=='public'
         and metadata.get('default_branch')=='main', 'Public identity/visibility/branch not verified')
    topics = metadata.get('topics', [])
    need(isinstance(topics,list) and all(isinstance(t,str) for t in topics), 'Invalid public topics')
    categories = sorted({CATEGORY.fullmatch(t)[1] for t in topics if CATEGORY.fullmatch(t)})
    commit = fed._remote_head(name)
    need(isinstance(commit,str) and OID.fullmatch(commit), 'Public main SHA invalid')
    return commit,categories

def build_catalog(fed, continuity, contract, registry, clones, audience, delay=0.5):
    """Read-only except temporary verification copies, independent of local edits."""
    need(audience in ('public','local-private'), 'Explicit audience required')
    need(delay>=0, 'Invalid delay')
    registry = fed._safe(Path(registry))
    fed._outside_git(registry)
    doc = fed.load_registry(registry)
    contract.validate(doc, expected_kind=REGISTRY)
    need(doc['format']==REGISTRY and doc['owner']==fed.OWNER,'Active v2 registry required')
    clones = fed._safe(Path(clones))
    fed._outside_git(clones)
    need(clones.is_dir(),'Clone root missing')
    public = audience=='public'
    result=[]
    observed={}
    for name, host in sorted(doc['repositories'].items()):
        if public and host['visibility']!='public':
            continue
        slug=name.removeprefix('kristal-')
        need(set(host['members'])=={slug},'Invalid singleton route')
        p, head=fed._checkout(clones,name)
        # On the public path, verify remote visibility and SHA BEFORE reading local objects.
        if public:
            remote,categories=public_observation(fed,name)
            need(remote==head,'Local public HEAD is not the observed remote HEAD')
            observed[name]=(head,categories)
        else:
            categories=host.get('categories', [])
        # Existing continuity reader validates all exact committed member bytes,
        # manifest hashes, index and surface profile without checking out or rebuilding.
        rows,trees,_idx,manifests,hashes,_modes=continuity._selected_committed(p,head,[slug])
        need(set(rows)=={slug} and set(trees)=={slug},'Committed repository not a singleton')
        row=rows[slug];ref=host['members'][slug]['state_ref']
        need(row['state_ref']==ref,'Hosted state identity differs from registry')
        entry=row['entrypoint']
        allowed=(f'kristals/{slug}/AI_START_HERE.md',f'kristals/{slug}/README.md')
        need(entry in allowed,'Invalid committed entrypoint')
        relative=entry.removeprefix(f'kristals/{slug}/')
        digest=hashes[slug].get(relative)
        need(isinstance(digest,str) and SHA.fullmatch(digest),'Missing entrypoint digest')
        if public:
            # A limited private-read projection cannot be admitted to public Light
            # simply because an operator changed repository ACLs.
            need(manifests[slug]['read_surface_format']=='kristal.github-read-surface/1.0',
                 'A public-classified repository has a private/limited read profile; owner review required')
        result.append({'slug':slug,'title':row['title'],'repository':doc['owner']+'/'+name,
                       'visibility':host['visibility'],'commit':head,'tree':trees[slug]['oid'],
                       'state_ref':row['state_ref'],'surface_digest':row['surface_digest'],
                       'entrypoint':entry,'entrypoint_sha256':digest,
                       'categories':list(categories)})
        if public and delay:
            time.sleep(delay)
    # Recheck every selected local HEAD; also re-read each public GitHub identity,
    # visibility and HEAD. Any error or drift stops the entire projection.
    for row in result:
        name='kristal-'+row['slug']
        _,head=fed._checkout(clones,name)
        need(head==row['commit'],'HEAD advanced during catalog capture')
        if public:
            need(public_observation(fed,name)==observed[name],'Public repository changed during capture')
            if delay:
                time.sleep(delay)
    result.sort(key=lambda r:r['slug'])
    catalog={'format':FORMAT,'owner':doc['owner'],'audience':audience,
             'created_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),
             'remote_checked':public,'count':len(result),'kristals':result}
    catalog['catalog_digest']=contract.seal_digest(catalog,'catalog_digest')
    contract.validate(catalog,expected_kind=FORMAT)
    return catalog

def load_contract(framework):
    file=framework/'tools'/'validate_singleton_federation.py'
    need(file.is_file() and not file.is_symlink(), 'Framework v2 validation tool missing; install the pack first')
    spec=importlib.util.spec_from_file_location('kristal_singleton_contract',file)
    need(spec is not None and spec.loader is not None,'Framework validator unavailable')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    for arg in ('manager','framework','registry','clones','out'):
        ap.add_argument('--'+arg,type=Path,required=True)
    ap.add_argument('--audience',required=True,choices=('public','local-private'))
    ap.add_argument('--delay',type=float,default=0.5)
    a=ap.parse_args()
    try:
        manager=a.manager.resolve(strict=True)
        framework=a.framework.resolve(strict=True)
        need((manager/'kristal_manager'/'github_federation.py').is_file(),'Manager path invalid')
        sys.path.insert(0,str(manager))
        from kristal_manager import github_federation as fed
        from kristal_manager import publication_continuity as continuity
        need(Path(fed.__file__).resolve().is_relative_to(manager),'Manager import resolved outside specified root')
        need(Path(continuity.__file__).resolve().is_relative_to(manager),'Continuity import resolved outside specified root')
        contract=load_contract(framework)
        out=fed._safe(a.out)
        fed._outside_git(out)
        clones=fed._safe(a.clones)
        need(not out.exists() and out.parent.is_dir(),'Specify a new file in an existing local directory')
        need(not any(out.is_relative_to(root) or root.is_relative_to(out) for root in (clones,manager,framework)),
             'Catalog output must be outside clone and application roots')
        data=build_catalog(fed,continuity,contract,a.registry,clones,a.audience,a.delay)
        # Existing exclusive, complete-write helper. No destination replacement.
        fed._write_new(out,data)
        print(json.dumps({'status':'CATALOG_CANDIDATE_CREATED_LOCALLY','audience':a.audience,
                          'count':data['count'],'catalog_digest':data['catalog_digest'],
                          'publication_authorized':False},ensure_ascii=False))
        return 0
    except Exception as exc:
        # Print safe error categories, no private identifier, API responses or credentials.
        print('STOP: catalog verification or output failed ('+type(exc).__name__+'). No catalog publication performed. Check local Manager/registry, selected repository visibility, exact HEAD, surface profile and output path.',file=sys.stderr)
        return 2

if __name__=='__main__':
    raise SystemExit(main())
