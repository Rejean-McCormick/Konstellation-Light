"""Contract fixtures. Uses the installed native observer, never private Kristal data."""
import hashlib,importlib.util,json,subprocess,sys,tempfile
from pathlib import Path
from final_batch import *
manager=Path(sys.argv[1]);node=sys.argv[2]
def fixture_report(tag,ident,**extra):
    return {'semantic_id':ident,'requested_locale':tag,'namespace_id':'urn:fixture','graph_sha256':'a'*64,'catalog_sha256':'b'*64,'publication_authorized':False,'status':'OBSERVED_LABEL','effective_locale':tag,'source_kind':'WIKIDATA_V6_MIRROR','term':'concept '+tag,**extra}
def check_fail(f):
    try:f()
    except RuntimeError:return
    raise AssertionError('Expected refusal')
# 127*6 synthetic scopes, preserve existing, separate typed, fallback, and rejected sources.
for i in range(127):
    b={'nodes':[{'id':'KQ1','kind':'notion'},{'id':'KQ2','kind':'notion'},{'id':'KQ3','kind':'notion'},{'id':'KQ4','kind':'notion'},{'id':'KQ5','kind':'notion'}],'edges':[{'relation':'KP1'}]}
    prior={l:{'entries':{'KQ1'},'relations':set()} for l in LANGS}
    rows=[]
    for l in LANGS:
        rows.extend([fixture_report(l,'KQ1'),fixture_report(l,'KQ2'),fixture_report(l,'KQ3',status='STRUCTURED_VALUE'),fixture_report(l,'KQ4',effective_locale='fr' if l!='fr' else 'en',fallback=True),fixture_report(l,'KQ5',term='KQ123'),fixture_report(l,'KP1')])
    report={'namespace_id':'urn:fixture','publication_authorized':False,'locales':list(LANGS),'graph_sha256':'a'*64,'catalog_sha256':'b'*64,'results':rows}
    docs,stats=candidate_cells(report,b,prior,'a'*64,'b'*64)
    for l in LANGS:
        assert [r['node_id'] for r in docs[l]['entries']]==['KQ2']
        assert [r['relation_id'] for r in docs[l]['relations']]==['KP1']
        assert stats[l]['existing_preserved']==1 and stats[l]['representation_not_name']==1 and stats[l]['no_new_exact']==1 and stats[l]['unsafe_or_technical']==1
    check_fail(lambda:candidate_cells(report,b,prior,'c'*64,'b'*64))
    check_fail(lambda:candidate_cells({**report,'results':rows+[rows[0]]},b,prior,'a'*64,'b'*64))
# Real Manager native observer, synthetic data with reference and embedded body.
p=manager/'kristal_manager/native_contract_reader.py'
spec=importlib.util.spec_from_file_location('existing_owner_native',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Reader:
    def __init__(self,docs):self.docs=docs;self.issues=[]
    def obj(self,rel,optional=False):return self.docs.get(rel,{})
    def blob(self,rel,optional=False):return None
native={'canon/reference.json':{'portable_contract':'kristal_state/6.0','state_id':'native-state','content_hash':{'value':'a'*64},'assertion_count':581},'canon/embedded.json':{'canonical_model':'domain_native_payload','profile':'kristal-domain-native-canonical-payload/1.0','files':[{'path':'native.json','content':{'assertions':[{'id':'n'}]}}]}}
selected={k:{'logical_contract':{'id':'fixture.native','version':'1'}} for k in native}
obs=m.observe(selected,Reader(native))
assert obs['embedded_assertion_rows']==1 and obs['reported_legacy_assertion_count']==581
assert m.observe({'canon/unknown.json':{}},Reader({'canon/unknown.json':{'unrecognized':True}})) is None
with tempfile.TemporaryDirectory() as t:
    base=Path(t);deps={}
    for rel,obj in native.items():
        target=base/rel;write(target,obj);deps[rel]={'status':'read','sha256':rawhash(target)}
    s={'mode':'registered_native_embedded','structure':{'native_contract_observation':obs},'issues':[]}
    view=native_view(s,[],[],deps,base)
    assert len(view['items'])==2 and view['assertions_total']==0
    (base/'canon/embedded.json').write_text('{}')
    check_fail(lambda:native_view(s,[],[],deps,base))
# Browser hook syntax and exact descriptor substitution.
hook=(Path(__file__).parent/'reader-hook.js').read_text('utf-8').replace('__FINAL_INDEX__',json.dumps({'path':'data/final-index-'+'a'*64+'.json','sha256':'sha256:'+'a'*64,'bytes':100}))
subprocess.run([node,'--input-type=module','--check'],input=hook.encode(),check=True)
print('PASS 762 synthetic scopes; actual Manager observer fixture; digest, scope, fallback, technical/typed refusal; additive JS syntax.')

def test_current_finish_admission():
    registry_sha256='sha256:'+'b'*64
    slugs=[f'fixture-{i}' for i in range(127)]
    registry={'registry_digest':'sha256:'+'a'*64,'repositories':{'fixture':{'members':dict.fromkeys(slugs)}}}
    rows=[{'slug':slug,'locale':locale,'mode':GRAPH_MODE if i<77 else NATIVE_MODE}
          for i,slug in enumerate(slugs) for locale in LANGS]
    for row in rows[-6:]:row['scope_source']='CURRENT_NATIVE_REBUILT'
    with tempfile.TemporaryDirectory() as t:
        run=Path(t);site=run/'private-site';site.mkdir()
        files={}
        for i in range(1000):
            file=f'fixture-{i}.json';raw=encoded({'fixture':i})
            (site/file).write_bytes(raw);files[file]={'sha256':sha(raw),'bytes':len(raw)}
        inventory=run/'SITE-INVENTORY.json';coverage=run/'COVERAGE-762.json';receipt=run/'FINISH-RECEIPT.json'
        write(inventory,{'format':'konstellation.light-private-site-inventory/1.0','publication_authorized':False,'files':files})
        write(coverage,{'publication_authorized':False,'rows':rows})
        finish={'format':'light.finish-r9/1','status':'PRIVATE_CURRENT_CANDIDATE','publication_authorized':False,
                'semantic_authority':False,'gateway_candidate':False,'registry_digest':registry['registry_digest'],
                'r9_registry_sha256':registry_sha256,'repositories':45,'kristals':127,'scopes':762,'semantic':77,
                'documentary':50,'proofs':462,'document_translation':'DISABLED','prior_C4':'REFUSED',
                'C4':'NOT_RUN_PRIVATE_ONLY','inventory_sha256':'sha256:'+rawhash(inventory),
                'coverage_sha256':'sha256:'+rawhash(coverage),'documentary_scopes_refreshed':1}
        write(receipt,finish)
        admit=lambda:locate_current_candidate(run,'sha256:'+rawhash(receipt),registry,registry_sha256)
        checked_site,checked_files,checked_receipt,modes=admit()
        assert checked_site==site and checked_files==files and checked_receipt==finish
        assert modes[slugs[0]]==GRAPH_MODE and modes[slugs[-1]]==NATIVE_MODE
        check_fail(lambda:locate_current_candidate(run,'sha256:'+'f'*64,registry,registry_sha256))
        check_fail(lambda:locate_current_candidate(run,'sha256:'+rawhash(receipt),registry,'sha256:'+'f'*64))
        stock_coverage=coverage.read_bytes()
        rows[-1]=rows[-2]
        coverage.write_bytes(encoded({'publication_authorized':False,'rows':rows}))
        check_fail(admit)
        receipt.write_bytes(encoded({**finish,'coverage_sha256':'sha256:'+rawhash(coverage)}))
        check_fail(admit)
        coverage.write_bytes(stock_coverage);receipt.write_bytes(encoded(finish))
        (site/'fixture-0.json').write_bytes(encoded({'fixture':-1}))
        check_fail(admit)
    print('PASS current FINISH admission: receipt/registry binding, missing or duplicate coverage, and modified resource refusal.')

test_current_finish_admission()

# R1 regression: exercise the installed diK R7 open_book contract, not a
# connection double. Only the generation receipts and lookup payload are fixtures.
def test_r7_binding(dik_root):
    import contextlib, sqlite3, types
    from unittest.mock import patch
    sys.path.insert(0,str(Path(dik_root)/'src'))
    from dik import admission_r7 as owner, consolidation_r6 as r6, private_lexical as lexical
    generation={'source_sha1':'a'*40,'index_sha256':'b'*64,'r4_index_sha256':'c'*64,'r5_index_sha256':'d'*64}
    with tempfile.TemporaryDirectory() as t:
        root=Path(t)
        for n,key in ((4,'r4_index_sha256'),(5,'r5_index_sha256'),(6,'index_sha256')):
            write(root/f'federation-r{n}'/f'r{n}-fixture'/'report.json',{'index_sha256':generation[key]})
        book=root/'federation-r7'/('r7-'+generation['index_sha256'][:24])/'dictionary.sqlite'
        book.parent.mkdir(parents=True)
        with contextlib.closing(sqlite3.connect(book)) as db:
            db.executescript(owner.SCHEMA)
            db.executemany('INSERT INTO meta VALUES (?,?)',[(k,json.dumps(v)) for k,v in {'profile':owner.PROFILE,'policy':owner.POLICY,'generation':generation}.items()])
            db.commit()
        source_hash=rawhash(book)
        light=root/'light'
        script=light/'scripts/resolve-light-r7.py'
        script.parent.mkdir(parents=True)
        script.write_text('GENERATION='+repr(generation)+'\ndef enrich(report, accepted, resolve, select, attested):\n    return resolve("Q1", "es")\n',encoding='utf-8')
        coll=types.SimpleNamespace(source={'sha1':generation['source_sha1']})
        resolver=types.SimpleNamespace(by_local={})
        observed=[]
        def resolve(db,collection,q,locale):
            assert isinstance(db,sqlite3.Connection) and db.in_transaction
            assert db.execute('PRAGMA query_only').fetchone()[0]==1
            assert db.execute('SELECT COUNT(*) FROM decision').fetchone()[0]==0
            assert collection is coll and (q,locale)==('Q1','es')
            observed.append(db)
            return {'fixture':True}
        with patch.object(r6,'verify',return_value=generation),patch.object(lexical,'resolve_reference',side_effect=resolve):
            with contextlib.ExitStack() as stack:
                bound=bind_r7(light,coll,book,stack)
                assert bound({},resolver)=={'fixture':True}
            assert len(observed)==1
            try:
                observed[0].execute('SELECT 1')
            except sqlite3.ProgrammingError:
                pass
            else:
                raise AssertionError('R7 connection not closed after ExitStack')
            assert rawhash(book)==source_hash
            # A mismatched generation must still be rejected by the integration.
            with contextlib.ExitStack() as stack:
                check_fail(lambda:bind_r7(light,types.SimpleNamespace(source={'sha1':'f'*40}),book,stack))
    print('PASS R7 actual owner context manager: read-only transaction, generation refusal, closure and unchanged SQLite bytes.')
if len(sys.argv)>3:
    test_r7_binding(sys.argv[3])
