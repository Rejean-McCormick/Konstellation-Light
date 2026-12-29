from copy import deepcopy
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import export_catalog as reader

ROOT=Path(__file__).resolve().parents[4]
framework=Path(os.environ.get('KRISTAL_FRAMEWORK_ROOT',str(ROOT/'framework')))
contract=reader.load_contract(framework)
H='a'*40;T='b'*40;D='sha256:'+'1'*64
class FakeFed:
    OWNER='Example'
    def __init__(self):
        self.calls=[];self.doc={'format':reader.REGISTRY,'owner':self.OWNER,
            'source_repository':'Example/kristal-public','source_revision':H,
            'created_at':'2026-12-28T10:00:00+00:00','remote_checked':True,'parent_registry_digest':D,
            'repositories':{}}
        for slug,vis in [('public-one','public'),('secret-one','private')]:
            self.doc['repositories']['kristal-'+slug]={'baseline_commit':H,'visibility':vis,'categories':['hidden-'+slug],
                'members':{slug:{'tree':T,'state_ref':'urn:'+slug,'surface_digest':D}}}
        self.seal();self.remote_private=False;self.remote_head=H;self.remote_changes=False
    def seal(self):self.doc['registry_digest']=contract.seal_digest(self.doc,'registry_digest')
    def _safe(self,p):return Path(p).resolve()
    def _outside_git(self,p):pass
    def load_registry(self,p):return deepcopy(self.doc)
    def _checkout(self,p,name):
        self.calls.append(('checkout',name))
        return Path(p)/name,H
    def _run(self,args):
        name=args[4].split('/')[-1]
        self.calls.append(('remote_metadata',name))
        if self.remote_changes and sum(t==('remote_metadata',name) for t in self.calls)>1:
            raise ValueError('remote changed')
        return json.dumps({'full_name':self.OWNER+'/'+name,'private':self.remote_private,
            'visibility':'private' if self.remote_private else 'public','default_branch':'main',
            'topics':['kristal-category-science','other']})
    def _remote_head(self,name):
        self.calls.append(('remote_head',name));return self.remote_head
class FakeContinuity:
    def __init__(self):self.calls=[];self.limited=False
    def _selected_committed(self,p,h,slugs):
        s=slugs[0];self.calls.append(s);entry='README.md' if self.limited else 'AI_START_HERE.md'
        row={'title':'Titre '+s,'state_ref':'urn:'+s,'surface_digest':D,'entrypoint':f'kristals/{s}/{entry}'}
        return {s:row},{s:{'oid':T}},D,{s:{'read_surface_format':'kristal.github-private-read-surface/1.0' if self.limited else 'kristal.github-read-surface/1.0'}},{s:{entry:D}},{}

class ReaderTests(unittest.TestCase):
    def setUp(self):
        self.f=FakeFed();self.c=FakeContinuity()
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
    def build(self,audience):
        return reader.build_catalog(self.f,self.c,contract,self.root/'registry.json',self.root,audience,0)
    def test_public_does_not_touch_private(self):
        d=self.build('public');self.assertEqual(d['count'],1)
        self.assertEqual(d['kristals'][0]['categories'],['science'])
        self.assertNotIn('secret-one',json.dumps(d));self.assertNotIn('hidden-public-one',json.dumps(d))
        self.assertNotIn('registry_digest',d)
        self.assertEqual(self.c.calls,['public-one'])
        self.assertFalse(any('secret-one' in name for _,name in self.f.calls))
        self.assertEqual(sum(op=='remote_metadata' for op,_ in self.f.calls),2)
    def test_private_local_no_network(self):
        d=self.build('local-private')
        self.assertEqual(d['count'],2);self.assertFalse(d['remote_checked'])
        self.assertFalse(any(op.startswith('remote') for op,_ in self.f.calls))
    def test_empty_public_catalog(self):
        self.f.doc['repositories']['kristal-public-one']['visibility']='private';self.f.seal()
        self.assertEqual(self.build('public')['count'],0);self.assertFalse(self.f.calls)
    def test_remote_private_stops_before_content(self):
        self.f.remote_private=True
        with self.assertRaises(ValueError):self.build('public')
        self.assertFalse(self.c.calls)
    def test_remote_head_mismatch_stops_before_content(self):
        self.f.remote_head='c'*40
        with self.assertRaises(ValueError):self.build('public')
        self.assertFalse(self.c.calls)
    def test_remote_drift_stops(self):
        self.f.remote_changes=True
        with self.assertRaises(ValueError):self.build('public')
    def test_limited_public_profile_rejected(self):
        self.c.limited=True
        with self.assertRaises(ValueError):self.build('public')
        self.assertEqual(self.build('local-private')['count'],2)

if __name__=='__main__':unittest.main()
