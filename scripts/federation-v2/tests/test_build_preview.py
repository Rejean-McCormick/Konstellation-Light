"""Orchestration boundary tests; Node/native and raw Git extraction have separate real tests."""
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
import json, sys, tempfile, unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import build_preview as preview
from test_export_catalog import FakeFed, FakeContinuity, contract, H, T, D

class FakeReader:
    FORMAT='konstellation.light-private-federation-sources/1.0'
    def __init__(self):self.extracted=[]
    def write_json(self,p,obj):
        with p.open('x',encoding='utf-8') as f:json.dump(obj,f)
    def extract(self,p,h,members,target,budget):
        slug=next(iter(members));self.extracted.append(slug);prefix=target/'kristals'/slug/'.kristal';prefix.mkdir(parents=True)
        self.write_json(prefix/'sync-manifest.json',{'read_surface_format':'kristal.github-read-surface/1.0'})
        self.write_json(target/'kristals/index.json',{'count':1,'index_digest':D,'kristals':[{'slug':slug,'state_ref':'urn:'+slug,'surface_digest':D}]})
        budget['bytes']+=1;budget['files']+=2

class PreviewBoundaryTests(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup);base=Path(tmp.name)
        self.f=FakeFed();self.c=FakeContinuity();self.ext=FakeReader()
        self.a=SimpleNamespace(clones=base/'clones',out=base/'out',registry=base/'registry.json',manager=base/'manager',framework=base/'framework',audience='public-candidate',delay=0)
        self.a.clones.mkdir();self.node_called=[]
    def fake_node(self,args,check):
        stage=Path(args[-1]);self.node_called.append(stage)
        source=json.loads((stage/'FEDERATION-SOURCES.json').read_bytes())
        self.assertFalse(source['publication_authorized']);self.assertEqual(source['audience'],self.a.audience)
        (stage/'private-site').mkdir()
    def run_preview(self):
        with patch.object(preview.subprocess,'run',side_effect=self.fake_node):
            return preview.run(self.a,self.f,self.c,contract,self.ext)
    def test_public_capture_extracts_only_verified_public_and_removes_raw_sources(self):
        self.assertEqual(self.run_preview()['status'],'NATIVE_LIGHT_PREVIEW_READY')
        self.assertEqual(self.ext.extracted,['public-one']);self.assertFalse((self.a.out/'sources').exists())
        self.assertTrue((self.a.out/'private-site').is_dir())
        self.assertNotIn('secret-one',(self.a.out/'FEDERATION-SOURCES.json').read_text());self.assertNotIn('secret-one',(self.a.out/'ROUTING-CATALOG.json').read_text())
    def test_empty_public_capture_never_runs_node(self):
        self.f.doc['repositories']['kristal-public-one']['visibility']='private';self.f.seal()
        self.assertEqual(self.run_preview()['status'],'EMPTY_PUBLIC_CATALOG');self.assertFalse(self.node_called);self.assertFalse(self.ext.extracted)
    def test_drift_during_native_build_never_creates_output(self):
        def drift(args,check):
            self.fake_node(args,check);self.f.remote_head='c'*40
        with patch.object(preview.subprocess,'run',side_effect=drift),self.assertRaises(ValueError):
            preview.run(self.a,self.f,self.c,contract,self.ext)
        self.assertFalse(self.a.out.exists());self.assertFalse(any(self.a.out.parent.glob('.light-v2-*')))
    def test_existing_output_is_not_overwritten(self):
        self.a.out.mkdir();target=self.a.out/'keep';target.write_bytes(b'keep')
        with self.assertRaises(ValueError):self.run_preview()
        self.assertEqual(target.read_bytes(),b'keep')
if __name__=='__main__':unittest.main()
