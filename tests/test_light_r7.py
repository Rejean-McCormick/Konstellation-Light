import importlib.util
from pathlib import Path
import unittest
from copy import deepcopy
from dik.private_lexical import select_observation, ATTESTED, DIRECT, FALLBACK

spec=importlib.util.spec_from_file_location('light_r7',Path(__file__).resolve().parents[1]/'scripts/resolve-light-r7.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)

SCOPE={'namespace_id':'urn:test','graph_sha256':'a'*64,'catalog_sha256':'b'*64,'publication_authorized':False}
def row(sid='KQ1',q='Q44',**kw):
    return {**SCOPE,'semantic_id':sid,'external_id':q,'mapping_id':'map1','requested_locale':'fi','effective_locale':'en','term':'Tool','status':'OBSERVED_LABEL','mode':'ENGLISH_FALLBACK','fallback':True,'italic':True,**kw} if not kw else {**row(sid,q),**kw}
def report(*rows):
    return {**SCOPE,'results':list(rows),'locales':['fi'],'counts':{'fi':{'ENGLISH_FALLBACK':len(rows)}}}
def obs(q,l,source=ATTESTED,term='työkalu'):
    selected={'source':source,'term':term,'locale':l,'italic':False} if source else None
    return {'external_id':q,'requested_locale':l,'scope':'EXTERNAL_REFERENCE_ONLY','publication_authorized':False,'selected_external_observation':selected,'selection_status':source+'|EXACT' if source else 'MULTIPLE_TERMS_NO_AUTOMATIC_PREFERENCE'}
class TestR7(unittest.TestCase):
    def apply(self,r,mapping,resolve=lambda q,l:obs(q,l)):
        return mod.enrich(r,mapping,resolve,select_observation,ATTESTED)
    def test_accepted_only_and_native_id_unchanged(self):
        out=self.apply(report(row(),row('KQ44','Q44')),{'KQ1':'Q44'})
        a,b=out['results'];self.assertEqual(a['semantic_id'],'KQ1');self.assertEqual(a['term'],'työkalu');self.assertEqual(a['r7_prior_display']['term'],'Tool');self.assertEqual(a['source_kind'],'DIK_R7_INTERNAL_ATTESTED');self.assertEqual(b['term'],'Tool');self.assertEqual(out['counts']['fi'],{'EXACT':1,'ENGLISH_FALLBACK':1});self.assertEqual(out['r7_extension']['counts']['r7_added'],1)
    def test_direct_and_structured_kept(self):
        rows=[row(term='native',effective_locale='fi',mode='EXACT'),row('KQ2','Q2',status='STRUCTURED_VALUE',term=None)]
        before=deepcopy(rows);out=self.apply(report(*rows),{'KQ1':'Q44','KQ2':'Q2'},lambda *_:self.fail('Unexpected R7 request'));self.assertEqual(out['results'],before)
    def test_ambiguous_or_direct_v6_not_substituted(self):
        for source in (None,DIRECT):
            r=row();before=deepcopy(r);out=self.apply(report(r),{'KQ1':'Q44'},lambda q,l:obs(q,l,source));self.assertEqual(out['results'][0],before)
    def test_missing_cell_can_be_filled(self):
        out=self.apply(report(row(term=None,effective_locale=None,status='NO_PREFERRED_LABEL')),{'KQ1':'Q44'});self.assertEqual(out['results'][0]['term'],'työkalu')
    def test_mapping_and_scope_mismatch_refused(self):
        for r,m in [(row(),{'KQ1':'Q45'}),(row(mapping_id=None),{'KQ1':'Q44'}),(row(graph_sha256='c'*64),{'KQ1':'Q44'}),(row(publication_authorized=True),{'KQ1':'Q44'})]:
            with self.assertRaises(ValueError):self.apply(report(r),m)
    def test_no_mapping_no_inference(self):
        r=row('KQ44','Q44');out=self.apply(report(r),{},lambda *_:self.fail('No accepted crosswalk'));self.assertEqual(out['results'][0]['term'],'Tool')
if __name__=='__main__':unittest.main()
