import hashlib,importlib.util,json,tempfile,unittest,zipfile
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('federated_ku9',ROOT/'scripts/federated-ku9.py');f=importlib.util.module_from_spec(spec);spec.loader.exec_module(f)
class Tests(unittest.TestCase):
 def setUp(self):
    self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.r=Path(self.temp.name)
    self.launcher=self.r/'KOA-PRIVE.ps1';self.launcher.write_text('fixture',encoding='utf8')
    self.catalog=self.r/'catalog.json';self.catalog.write_text(json.dumps({'lexical_source':'dik-private-local-candidates-v1','entries':[{}]*127}),encoding='utf8')
    self.cfg=self.r/'KU5F-CONFIG.json';self.cfg.write_text(json.dumps({'client':{},'readers':{'light':{'source':{'path':str(self.catalog),'sha256':f.sha(self.catalog)}}}}),encoding='utf8')
    self.doc={'launcher':{'path':str(self.launcher),'sha256':f.sha(self.launcher)},'config':{'path':str(self.cfg),'sha256':f.sha(self.cfg)}}
 def test_pins_resolve(self):
    e=f.resolve_evidence(self.doc);self.assertEqual(e['catalog'],str(self.catalog));self.assertEqual(e['launcher'],str(self.launcher))
 def test_drift_refused(self):
    self.catalog.write_text('{}')
    with self.assertRaises(RuntimeError):f.resolve_evidence(self.doc)
 def test_unpinned_launcher_refused(self):
    self.doc['launcher']=str(self.launcher)
    with self.assertRaises(RuntimeError):f.resolve_evidence(self.doc)
 def test_industrial_chain_real_report_shape(self):
    # KU9 actual top-level shape: launcher + separate launcher_sha256, industrial descriptor.
    runtime=self.r/'KU8F-runtime.json';runtime.write_text(json.dumps({'ku5f':{'path':str(self.cfg),'sha256':f.sha(self.cfg)}}),encoding='utf8')
    industrial=self.r/'industrial.json';industrial.write_text(json.dumps({'runtime':{'path':str(runtime),'sha256':f.sha(runtime)}}),encoding='utf8')
    report={'launcher':str(self.launcher),'launcher_sha256':f.sha(self.launcher),'industrial':{'path':str(industrial),'sha256':f.sha(industrial)}}
    e=f.resolve_evidence(report);self.assertEqual(e['catalog'],str(self.catalog))
    industrial.write_text('{}',encoding='utf8')
    with self.assertRaisesRegex(RuntimeError,'Industrial manifest differs'):f.resolve_evidence(report)
 def test_exact_report_member(self):
    b=json.dumps(self.doc).encode();z=self.r/'report.zip'
    with zipfile.ZipFile(z,'w') as w:w.writestr('final.json',b)
    self.assertEqual(f.report_document(z,hashlib.sha256(b).hexdigest()),self.doc)
    with self.assertRaises(RuntimeError):f.report_document(z,'0'*64)
if __name__=='__main__':unittest.main()
