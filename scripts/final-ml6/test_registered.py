"""R2 fixture: registered canonical quartet without either authoring marker.
Actual diK schemas/resolver and, optionally, installed Kristalizer/SQLite reader.
"""
import sys,tempfile,sqlite3,contextlib,json,subprocess,shutil
from pathlib import Path
from final_batch import select_project,proposal_binding,write,read,rawhash,V11_CONTRACTS,LANGS
from proposal_worker import analyze

def check_fail(f):
    try:f()
    except RuntimeError:return
    raise AssertionError('Expected refusal')

def main():
    dik=Path(sys.argv[1]).resolve()
    sys.path.insert(0,str(dik/'src'))
    from dik.wikidata_v6 import ProjectResolver
    from dik._framework import dictionaries as ref
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);project=root/'fixture';rev='canon/domain/v11/updates/wikidata-2026-10-27-v11-2';base=project/rev
        ns='urn:fixture:r2'
        paths={'graph':rev+'/semantic-graph.json','registry':rev+'/identity-registry.json',
            'crosswalk':rev+'/external-crosswalk.json','catalog':rev+'/dictionaries/catalog.json'}
        header={'schema_version':'11.0','namespace_id':ns}
        write(project/paths['graph'],{**header,'artifact_type':'kristal_semantic_graph','graph_id':'fixture.g',
            'entities':['KQ1'],'properties':[],'sources':[],'assertions':[]})
        write(project/paths['registry'],{**header,'artifact_type':'kristal_identity_registry','registry_id':'fixture.r',
            'identities':[{'id':'KQ1','kind':'entity','status':'stable'}]})
        write(project/paths['crosswalk'],{'schema_version':'11.0','artifact_type':'kristal_external_crosswalk',
            'crosswalk_id':'fixture.c','mappings':[{'mapping_id':'fixture.m','local_ref':{'namespace_id':ns,'id':'KQ1'},
              'external_ref':{'system':'wikidata','id':'Q1'},'relation':'exactMatch','status':'candidate'},
              {'mapping_id':'foreign.m','local_ref':{'namespace_id':'urn:fixture:foreign','id':'KQ1'},
              'external_ref':{'system':'wikidata','id':'Q2'},'relation':'exactMatch','status':'candidate'}]})
        languages=[]
        for locale in LANGS:
            layer=base/'dictionaries'/f'{locale}.json'
            write(layer,{**header,'artifact_type':'kristal_curated_dictionary','language':locale,
              'entries':[{'semantic_id':'KQ1','preferred_term':'fixture '+locale,
                'review':{'decision_id':'fixture','reviewer':'fixture','reason':'synthetic test'}}]})
            languages.append({'tag':locale,'fallbacks':[],'layers':[{'layer_id':locale,'kind':'curated','priority':1,'path':layer.name,'sha256':rawhash(layer)}]})
        write(project/paths['catalog'],{**header,'artifact_type':'kristal_dictionary_catalog','catalog_id':'fixture.d','languages':languages})
        index=project/'canon/state.index.json'
        rows=[{'path':v,'logical_contract':{'id':V11_CONTRACTS[k],'version':'11.0'}} for k,v in paths.items()]
        write(index,{'canonical_artifacts':rows})
        before={str(p):rawhash(p) for p in project.rglob('*') if p.is_file()}
        assert not (project/'kristal.workspace.json').exists() and not (project/'.kristal/v11/authoring.json').exists()
        proj,mode=select_project(project,paths['graph'])
        assert mode=='REGISTERED_V11_QUARTET'
        report=ProjectResolver(proj,None,list(LANGS)).batch()
        assert len(report['results'])==6 and all(r['status']=='resolved' and r['effective_locale']==r['requested_locale'] and r['mapping_id'] is None for r in report['results'])
        assert report['publication_authorized'] is False
        if len(sys.argv)>2:
            kristalizer=Path(sys.argv[2]).resolve()
            compact=root/'compact.sqlite'
            with contextlib.closing(sqlite3.connect(compact)) as db:
                db.executescript("CREATE TABLE entity(id INTEGER PRIMARY KEY,wid TEXT,kind TEXT,label_fr TEXT,label_en TEXT,description_fr TEXT,description_en TEXT); CREATE TABLE name(norm TEXT,entity_id INTEGER); CREATE INDEX idx_name_norm ON name(norm); INSERT INTO entity VALUES(1,'Q1','Q','fixture fr','fixture en','fixture','fixture'); INSERT INTO name VALUES('fixture fr',1);")
                db.commit()
            binding=root/'binding.json';write(binding,{**proposal_binding(proj,project,{'slug':'fixture','publication_authorized':False}),'target_ids':['KQ1']})
            # Test the same worker process as production, real owner modules.
            out=root/'proposals'
            from prepare_owner import prepare,load_prepared,transform
            owner_core=Path(sys.argv[3]).resolve() if len(sys.argv)>3 else root/'owner'/ 'core.py'
            if len(sys.argv)<=3:prepare(kristalizer,owner_core.parent)
            core=load_prepared(kristalizer,owner_core)
            assert core.v11_assets(project) is None  # actual R2 failure shape
            assert not core.v11_assets(project,registered_paths=paths)['active_profile']
            assert transform(owner_core.read_bytes())==owner_core.read_bytes()
            result=analyze(project,binding,out,compact,kristalizer,owner_core)
            assert result['candidates']==1 and result['publication_authorized'] is False
            assert result['state']=='V11_NON_ACTIVE'
            assert read(out/'OBSERVATION-OWNER.json')['owner_audit']['candidates'][0]['decision_hint']=='review'
            assert not (out/'DECISIONS.csv').exists()
            print('PASS Kristalizer actual owner audit_project, no workspace; real read-only SQLite fixture; candidate only.')
        assert before=={str(p):rawhash(p) for p in project.rglob('*') if p.is_file()}
        # Explicit committed authoring profile remains the preferred branch.
        profile=project/'.kristal/v11/authoring.json'
        write(profile,{'format':'kristal.authoring-v11-profile/1.0','semantic_profile':'kristal.semantic-identity/11.0',**paths})
        _,active_mode=select_project(project,paths['graph'])
        assert active_mode=='COMMITTED_AUTHORING_PROFILE'
        profile.unlink()
        check_fail(lambda:select_project(project,'canon/absent.json'))
        # Removing registration must refuse even though the file still exists.
        index.write_text(json.dumps({'canonical_artifacts':rows[:-1]}))
        check_fail(lambda:select_project(project,paths['graph']))
        index.write_text(json.dumps({'canonical_artifacts':rows}))
        # Two non-co-located registered registry candidates: refuse ambiguity.
        alt='canon/alternate/identity-registry.json'
        write(project/alt,read(proj.registry))
        another='canon/alternate2/identity-registry.json';write(project/another,read(proj.registry))
        # The recognized co-located path is not silently chosen if it is no
        # longer registered; remaining two are truly ambiguous.
        other=[r for r in rows if r['path']!=paths['registry']]
        other.extend({'path':v,'logical_contract':{'id':V11_CONTRACTS['registry'],'version':'11.0'}} for v in (alt,another))
        index.write_text(json.dumps({'canonical_artifacts':other}))
        check_fail(lambda:select_project(project,paths['graph']))
        # Recover an exact local profile with the two competing registered
        # registries (only when its four references match by SHA-256).
        localroot=root/'locals';local=localroot/'Kristal-fixture'
        shutil.copytree(project,local)
        local_paths={**paths,'registry':alt}
        write(local/'.kristal/v11/authoring.json',{'format':'kristal.authoring-v11-profile/1.0','semantic_profile':'kristal.semantic-identity/11.0',**local_paths})
        recovered,recovery=select_project(project,paths['graph'],localroot,'fixture')
        assert recovery=='EXACT_LOCAL_PROFILE' and recovered.registry==project/alt
        assert len(ProjectResolver(recovered,None,list(LANGS)).batch()['results'])==6
        assert not profile.exists()
        (local/alt).write_text('{}')
        check_fail(lambda:select_project(project,paths['graph'],localroot,'fixture'))
        # An alternate filename in the graph revision is uniquely bound by
        # its logical contract. A different registered catalogue can be last
        # without displacing the graph's complete same-revision quartet.
        same=rev+'/registry-revision.json'
        write(project/same,read(proj.registry))
        other.append({'path':same,'logical_contract':{'id':V11_CONTRACTS['registry'],'version':'11.0'}})
        historical='canon/alternate/dictionaries/catalog.json'
        write(project/historical,read(proj.catalog))
        other.append({'path':historical,'logical_contract':{'id':V11_CONTRACTS['catalog'],'version':'11.0'}})
        index.write_text(json.dumps({'canonical_artifacts':other}))
        coherent,mode=select_project(project,paths['graph'])
        assert mode=='REGISTERED_GRAPH_REVISION_QUARTET' and coherent.registry==project/same and coherent.catalog==proj.catalog
        assert len(ProjectResolver(coherent,None,list(LANGS)).batch()['results'])==6
        # Two same-revision registries still refuse; no arbitrary ranking.
        duplicate=rev+'/registry-other.json';write(project/duplicate,read(proj.registry))
        other.append({'path':duplicate,'logical_contract':{'id':V11_CONTRACTS['registry'],'version':'11.0'}})
        index.write_text(json.dumps({'canonical_artifacts':other}))
        check_fail(lambda:select_project(project,paths['graph']))
        if len(sys.argv)>2:
            # Explicit owner API refuses missing registration.
            try:core.v11_assets(project,registered_paths=paths)
            except ValueError:pass
            else:raise AssertionError('Owner accepted unregistered registry')
        print('PASS nested revision, exact profile recovery, mismatched-profile refusal, unique co-located contract and persistent ambiguity.')
        print('PASS diK actual ProjectResolver, six locales on registered canonical quartet without profile, refusal of wrong graph, unregistered and ambiguous role.')
if __name__=='__main__':main()
