"""R2 fixture: registered canonical quartet without either authoring marker.
Actual diK schemas/resolver and, optionally, installed Kristalizer/SQLite reader.
"""
import sys,tempfile,sqlite3,contextlib,json,subprocess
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
        root=Path(tmp);project=root/'fixture';base=project/'canon/v11'
        ns='urn:fixture:r2'
        paths={'graph':'canon/v11/semantic-graph.json','registry':'canon/v11/identity-registry.json',
            'crosswalk':'canon/v11/external-crosswalk.json','catalog':'canon/v11/dictionaries/catalog.json'}
        header={'schema_version':'11.0','namespace_id':ns}
        write(project/paths['graph'],{**header,'artifact_type':'kristal_semantic_graph','graph_id':'fixture.g',
            'entities':['KQ1'],'properties':[],'sources':[],'assertions':[]})
        write(project/paths['registry'],{**header,'artifact_type':'kristal_identity_registry','registry_id':'fixture.r',
            'identities':[{'id':'KQ1','kind':'entity','status':'stable'}]})
        write(project/paths['crosswalk'],{'schema_version':'11.0','artifact_type':'kristal_external_crosswalk',
            'crosswalk_id':'fixture.c','mappings':[{'mapping_id':'fixture.m','local_ref':{'namespace_id':ns,'id':'KQ1'},
              'external_ref':{'system':'wikidata','id':'Q1'},'relation':'exactMatch','status':'candidate'}]})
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
            binding=root/'binding.json';write(binding,proposal_binding(proj,project,{'slug':'fixture','publication_authorized':False}))
            # Test the same worker process as production, real owner modules.
            out=root/'proposals'
            result=analyze(project,binding,out,compact,kristalizer)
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
        print('PASS diK actual ProjectResolver, six locales on registered canonical quartet without profile, refusal of wrong graph, unregistered and ambiguous role.')
if __name__=='__main__':main()
