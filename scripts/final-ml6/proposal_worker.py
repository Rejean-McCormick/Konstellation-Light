"""Candidate-only call to the installed Kristalizer owner reader on an exact Git snapshot.
No workspace discovery or creation, no scan decision import, stage, build or activation.
"""
import argparse,json,sys,traceback
from pathlib import Path
from final_batch import checked_path,read,write,rawhash,relpath,need,SLUG,V11_CONTRACTS

def analyze(project,binding,output,index,kristalizer,owner_core):
    project,output,index,kristalizer=map(checked_path,(project,output,index,kristalizer))
    need(project.is_dir() and index.is_file() and (kristalizer/'kristalizer/core.py').is_file(),'Proposal input missing')
    need(not output.exists() and not output.is_relative_to(project) and not project.is_relative_to(output),'Fresh disjoint proposal output required')
    bound=read(checked_path(binding))
    need(bound.get('publication_authorized') is False and SLUG.fullmatch(bound['slug']) and project.name==bound['slug'],'Proposal scope mismatch')
    need(set(bound['files'])==set(V11_CONTRACTS),'Incomplete proposal binding')
    files={}
    for k,d in bound['files'].items():
        p=checked_path(project/relpath(d['path']))
        need(p.is_file() and rawhash(p)==d['sha256'],'Proposal input digest mismatch: '+k)
        files[k]=p
    # Execute the exact prepared owner API, derived from the installed source.
    # The selected paths, not directory discovery, are the contract.
    from prepare_owner import load_prepared
    core=load_prepared(kristalizer,owner_core)
    refs={k:d['path'] for k,d in bound['files'].items()}
    assets=core.v11_assets(project,registered_paths=refs)
    need(assets is not None,'Owner found no v11 quartet in this registered snapshot')
    need({k:Path(v).resolve() for k,v in assets['files'].items()}==files,'Owner selected different v11 quartet: no candidate analysis')
    targets=bound.get('target_ids')
    need(isinstance(targets,list) and targets and len(set(targets))==len(targets) and all(assets['ids'].get(x) in ('entity','property') for x in targets),'Invalid explicit unresolved identity set')
    with core.EncyIndex(index) as db:
        need(db.db is not None,'Compact EncyK index was not connected')
        name_search=db.names
        report=core.audit_project(project,db,registered_paths=refs,include_topics=False,semantic_ids=targets)
    need(report['project']==project.name and report['state'] in ('V11_ACTIF','V11_NON_ACTIVE'),'Owner refused v11 project')
    for k,p in files.items():need(rawhash(p)==bound['files'][k]['sha256'],'Proposal source modified')
    # Native row fields, but intentionally not a full scan/staging receipt.
    # No existing decisions are imported, fabricated or approved.
    candidates=report['candidates']
    need(isinstance(candidates,list) and all(r['project']==project.name and r['local_id'] in targets for r in candidates),'Unexpected proposal rows')
    output.mkdir(parents=True)
    core.write_csv(output/'CANDIDATS.csv',candidates,core.CANDIDATE_FIELDS)
    write(output/'OBSERVATION-OWNER.json',{'format':'light.kristalizer-audit-proposals/1','publication_authorized':False,
        'admission_authorized':False,'binding':bound,'owner_audit':report})
    summary={'format':'light.kristalizer-audit-summary/1','slug':bound['slug'],'publication_authorized':False,
        'admission_authorized':False,'state':report['state'],'candidates':len(candidates),
        'excluded':len(report['excluded']),'name_search_available':name_search,'skope_present':report['skope_present'],
        'topics_not_requested':True,'indexed_labels':report['indexed_labels'],'target_ids_count':len(targets)}
    write(output/'SUMMARY.json',summary)
    return summary

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('project','binding','output','index','kristalizer','owner-core'):p.add_argument('--'+k,required=True)
    a=p.parse_args()
    try:
        print(json.dumps(analyze(a.project,a.binding,a.output,a.index,a.kristalizer,a.owner_core),ensure_ascii=False))
    except Exception:
        traceback.print_exc();return 1
    return 0
if __name__=='__main__':raise SystemExit(main())
