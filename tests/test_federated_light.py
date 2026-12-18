import importlib.util,json,subprocess,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import sys,os
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('federated_light',ROOT/'scripts/federated-light.py')
f=importlib.util.module_from_spec(spec);spec.loader.exec_module(f)
def git(p,*args):return subprocess.check_output(['git','-C',str(p),*args],stderr=subprocess.PIPE).decode().strip()
class GitReader:
    @staticmethod
    def git(p,*args):return subprocess.check_output(['git','-C',str(p),*args],stderr=subprocess.PIPE)
class FederationGitTests(unittest.TestCase):
 def setUp(self):
    self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
    self.p=self.root/'repo';self.p.mkdir();f.boot=GitReader
    git(self.p,'init','-b','main');git(self.p,'config','user.name','Fixture');git(self.p,'config','user.email','fixture@example.invalid');git(self.p,'config','core.autocrlf','false')
    (self.p/'kristals/a').mkdir(parents=True);(self.p/'kristals/index.json').write_bytes(b'{}')
    (self.p/'kristals/a/README.md').write_bytes(b'committed\r\n')
    git(self.p,'add','.');git(self.p,'commit','-m','fixture');self.head=git(self.p,'rev-parse','HEAD')
 def test_exact_blob_not_worktree(self):
    (self.p/'kristals/a/README.md').write_bytes(b'changed')
    out=self.root/'out';out.mkdir();budget={'files':0,'bytes':0}
    f.extract(self.p,self.head,{'a'},out,budget)
    self.assertEqual((out/'kristals/a/README.md').read_bytes(),b'committed\r\n')
    self.assertEqual(budget['files'],2)
 def test_unknown_member_refused(self):
    with self.assertRaises(RuntimeError):f.records(self.p,self.head,{'b'})
 def test_budget_refused(self):
    out=self.root/'out';out.mkdir()
    with patch.object(f,'MAX_BYTES',1),self.assertRaises(RuntimeError):f.extract(self.p,self.head,{'a'},out,{'files':0,'bytes':0})
 def test_no_overwrite(self):
    out=self.root/'out';(out/'kristals/a').mkdir(parents=True);(out/'kristals/a/README.md').write_bytes(b'keep')
    with self.assertRaises(FileExistsError):f.extract(self.p,self.head,{'a'},out,{'files':0,'bytes':0})
    self.assertEqual((out/'kristals/a/README.md').read_bytes(),b'keep')
if __name__=='__main__':unittest.main()
