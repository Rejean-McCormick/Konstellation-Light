import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {build,H,sameScope} from './finish.mjs';
import {canRefreshDocumentary} from '../project-current-ml6.mjs';
import {LANGS} from './reference/r6-policy.mjs';
import {validateProof,composeLocale,formatRepresentation} from './reference/r6-reader.mjs';
import {patchReader} from './patch-reader.mjs';
import {messageKeys,uiText,localizedTitle} from './reference/ui-languages.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),work=path.resolve(process.argv[2]||'.');
fs.mkdirSync(work,{recursive:true});const tmp=fs.mkdtempSync(path.join(work,'test-finish-')),r7=path.join(tmp,'r7'),r9=path.join(tmp,'r9'),clones=path.join(tmp,'clones'),out=path.join(tmp,'result');
const old=path.join(r7,'PRIVATE-STATIC-CANDIDATE'),cur=path.join(r9,'CURRENT-LIGHT'),s7=path.join(old,'private-site'),s9=path.join(cur,'private-site');
const I6={},I7={},I9={},J=x=>Buffer.from(JSON.stringify(x)+'\n'),D='sha256:'+'a'.repeat(64),G='sha256:'+'b'.repeat(64),C='sha256:'+'c'.repeat(64);
const put=(f,b)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);return H(b)};
const write=(f,x)=>put(f,J(x)),file=(site,inv,f,b)=>{put(path.join(site,f),b);return inv[f]={sha256:H(b),bytes:b.length}};
const resource=(site,inv,kind,x)=>{const b=J(x),f='data/'+kind+'-'+H(b).slice(7)+'.json';return {path:f,...file(site,inv,f,b)}};
const inventory=files=>({format:'konstellation.light-private-site-inventory/1.0',publication_authorized:false,files});
const cat=entries=>({format:'konstellation.light-catalog/1.0',lexical_source:'dik-private-local-candidates-v1',publication_authorized:false,federated_private:true,r4_lexical_candidate:true,entries});
try{
 const oldRows=[],newRows=[],provenance={provider:'dik',review_status:'candidate',source_refs:[D,G,C]};
 for(let i=0;i<127;i++){
  const slug=i===0?'governance':i===77?'accounting':'test-'+i,scope={slug,state_ref:'urn:test:'+slug,surface_digest:D},sem=i<77;
  const base={format:'konstellation.light-navigation/1.0',semantic_authority:false,...scope,title:slug,view_kind:sem?'derived-public-knowledge':'derived-hosting-navigation',nodes:sem?[{id:'KQ1',kind:'notion',label:'KQ1'},{id:'KQ2',kind:'notion',label:'KQ2'},{id:'KQ3',kind:'notion',label:'KQ3'}]:[],edges:sem?[{from:'KQ1',to:'KQ2',relation:'KP1'}]:[],reading:{documents:[]},relation_labels:{}};
  const prev={...base,revision:'old',source:{commit:'old'}},next={...base,revision:'current',source:{commit:'current',repository:'https://github.com/fixture/fixture'}};
  assert(sameScope(prev,next));assert(!sameScope(prev,{...next,edges:[{relation:'KP4'}]}));
  const a={...scope,revision:'old',...resource(s7,I6,'pack',prev),localizations:{},r6_proofs:{}},b={...scope,revision:'current',...resource(s9,I9,'pack',next),localizations:{}};
  if(sem)for(const l of LANGS){
   const side={format:'konstellation.multilingual-read/1.0',authority:'derived_non_authoritative',...scope,locale:l,entries:[{node_id:'KQ1',label:l==='en'?'decision':'Concept '+l,provenance}],relations:[{relation_id:'KP1',label:'Deutsch-Begriff',provenance}]};
   a.localizations[l]=resource(s7,I6,'lang',side);b.localizations[l]=resource(s9,I9,'lang',side);
   const cells=[{id:'KQ1',kind:'node',report_index:0,proof:'EXACT_SIDECAR',status:'OBSERVED_LABEL',source_kind:'DIK_OPERATIONAL_V5',effective_locale:l,mode:'LEXICAL'},{id:'KP1',kind:'relation',report_index:1,proof:'EXACT_SIDECAR',status:'OBSERVED_LABEL',source_kind:'DIK_OPERATIONAL_V5',effective_locale:l,mode:'LEXICAL',relation_exception:{source_class:'DIRECT',reason:'CORROBORATED_HYPHENATED_WORD',label:'Deutsch-Begriff',observation_row_sha256:D}},{id:'KQ2',kind:'node',report_index:2,proof:'REPORT_ONLY',status:'STRUCTURED_VALUE',source_kind:'DIK_OPERATIONAL_V5',effective_locale:null,mode:'STRUCTURED',value_type:'quantity',shape_kind:'numeric'}];
   const proofDoc={format:'light.r6-private-typed-read/1',publication_authorized:false,semantic_authority:false,...scope,locale:l,report_sha256:D,graph_sha256:G,catalog_sha256:C,namespace_id:slug,records:cells};
   a.r6_proofs[l]=resource(s7,I6,'r6-proof',proofDoc);
   if(i===0){const p=validateProof(proofDoc,base,l,a.r6_proofs[l]);assert(formatRepresentation(p.rows.get('KQ2'),l,l,2));assert.throws(()=>validateProof({...proofDoc,surface_digest:G},base,l,a.r6_proofs[l]));const x=composeLocale({requested:l,nodes:new Map(),relations:new Map(),proof:p,englishNodes:new Map([['KQ2',{label:'Not a semantic name',provenance}]]),englishProof:p});assert(!x.nodes.has('KQ2'));}
  }
  oldRows.push(a);newRows.push(b);
 }
 // Synthetic reference targets are rebound to CURRENT pack digests and revisions.
 const references=rows=>({format:'light.private-shared-references/1',publication_authorized:false,semantic_authority:false,index_digest:D,
  groups:[{reference:'Q1',targets:rows.slice(0,2).map(r=>({slug:r.slug,revision:r.revision,pack_sha256:r.sha256,id:'KQ1',namespace:r.slug,graph_sha256:G,crosswalk_sha256:C}))}]});
 const idx=references(newRows);
 const ncat=cat(newRows);ncat.lexical_source='fixture-current-r9';delete ncat.federated_private;ncat.c1_shared_references=resource(s9,I9,'c1-references',idx);
 const oc=cat(oldRows);oc.r6_typed_candidate=true;oc.r7_document_candidate=true;
 oc.c1_shared_references=resource(s7,I6,'c1-references',references(oldRows));
 for(const f of fs.readdirSync(path.join(here,'reference')))file(s7,I6,f,fs.readFileSync(path.join(here,'reference',f)));
 file(s7,I6,'index.html',Buffer.from('<!doctype html><html><head><title>Fixture</title></head><body>HTTP fixture only</body></html>'));
 // Reference R6 original catalog and R7 catalogue differ; R7 translation source is never copied.
 file(s7,I6,'data/catalog.json',J({...oc,r7_document_candidate:false}));
 const i6=inventory(I6),i6d=write(path.join(old,'R6-SITE-INVENTORY.json'),i6);
 Object.assign(I7,I6);file(s7,I7,'app.js',Buffer.from('// historical R7 app'));
 oldRows[77].r7_documents={es:resource(s7,I7,'r7-doc',{marker:'do not copy'})};
 const oldCatHash=file(s7,I7,'data/catalog.json',J(oc)).sha256;
 const hashes={};for(const [f,k] of [['R4-LEXICAL-BINDING-REPORT.json','baseline_r41_receipt_sha256'],['R3-BASELINE-ML6-BINDING-REPORT.json','baseline_binding_sha256'],['R3-DOCUMENT-RECEIPT.json','accounting_receipt_sha256']])hashes[k]=write(path.join(old,f),{fixture:true});
 const r6=write(path.join(old,'R6-RECEIPT.json'),{format:'light.r6-private-binding/1',status:'PRIVATE_TYPED_CANDIDATE',publication_authorized:false,semantic_authority:false,gateway_candidate:false,inventory_sha256:i6d,typed_resources:462,relation_exceptions:462,...hashes});
 const r7i=write(path.join(old,'SITE-INVENTORY.json'),inventory(I7));
 write(path.join(old,'R7-RECEIPT.json'),{format:'light.r7-private-binding/1',publication_authorized:false,semantic_authority:false,gateway_candidate:false,inventory_sha256:r7i,r6_inventory_sha256:i6d,r6_receipt_sha256:r6});
 file(s9,I9,'data/catalog.json',J(ncat));write(path.join(cur,'SITE-INVENTORY.json'),inventory(I9));
 write(path.join(r9,'CURRENT-REGISTRY.json'),{registry_digest:D});
 write(path.join(cur,'CURRENT-READING-REPORT.json'),{format:'light.current-reading-report/1',status:'PRIVATE_CURRENT_CANDIDATE',publication_authorized:false,registry_digest:D,source_catalog_sha256:oldCatHash,exact_scope_count:127,reference_status:'EXACT_REBOUND',C4:'REFUSED'});
 const args={r9,r7,clones,out,fixture:{oldCat:oldCatHash,registry:D,kristals:127,semantic:77,exact:924,exceptions:462,proofs:462,repos:0}};
 const receipt=build(args);
 assert.equal(receipt.scopes,762);assert.equal(receipt.documentary,50);assert.equal(receipt.proofs,462);
 const final=JSON.parse(fs.readFileSync(path.join(out,'private-site/data/catalog.json')));
 assert(final.entries[0].revision==='current'&&final.entries[0].r6_proofs.en&&final.entries[77].r7_documents===undefined); assert.equal(final.lexical_source,'dik-private-local-candidates-v1');assert.equal(final.federated_private,true);assert.equal(final.publication_authorized,false);
 assert(!Object.keys(JSON.parse(fs.readFileSync(path.join(out,'SITE-INVENTORY.json'))).files).some(x=>/r7-doc|c1-documents/.test(x)));
 const app=patchReader(fs.readFileSync(path.join(here,'reference/app.js'),'utf8'));assert(!/projectCandidateReading|R3_DOCUMENTS|r7-doc/.test(app));assert(app.includes("details.addEventListener('toggle'"));
 for(const l of LANGS){for(const k of messageKeys())assert.equal(typeof uiText(l,k),'string',k+'/'+l);assert(localizedTitle(l,'accounting','Accounting','Comptabilité'))}
 const http=spawnSync(process.execPath,[path.join(here,'check-http.mjs'),out],{encoding:'utf8',timeout:120000,windowsHide:true});assert.equal(http.status,0,http.stderr);console.log(http.stdout);

 const documentary=newRows[77],priorDoc=JSON.parse(fs.readFileSync(path.join(s7,oldRows[77].path)));
 const currentDoc={...JSON.parse(fs.readFileSync(path.join(s9,documentary.path))),surface_digest:G,reading:{documents:[{path:'current.md'}]}};
 assert(canRefreshDocumentary(priorDoc,currentDoc,oldRows[77],documentary));
 assert(!canRefreshDocumentary(priorDoc,{...currentDoc,view_kind:'derived-public-knowledge'},oldRows[77],documentary));
 assert(!canRefreshDocumentary(priorDoc,currentDoc,{...oldRows[77],r6_proofs:{en:{}}},documentary));
 assert(!canRefreshDocumentary(priorDoc,{...currentDoc,state_ref:'urn:other'},oldRows[77],documentary));
 fs.unlinkSync(path.join(s9,documentary.path));
 delete I9[documentary.path];
 Object.assign(documentary,{surface_digest:G,...resource(s9,I9,'pack',currentDoc)});
 file(s9,I9,'data/catalog.json',J(ncat));
 write(path.join(cur,'SITE-INVENTORY.json'),inventory(I9));
 const members=newRows.map(({slug,state_ref,surface_digest})=>({slug,state_ref,surface_digest,tree:'a'.repeat(40)}));
 const host={repository:'fixture/fixture',commit:'current',index_digest:D};
 const registry=path.join(tmp,'registry.json');
 const registryPin=write(registry,{format:'koa.manager.current-federation/1',publication_authorized:false,registry_digest:G,repositories:{
  fixture:{...host,members:Object.fromEntries(members.map(({slug,...member})=>[slug,member]))}}});
 write(path.join(cur,'FEDERATION-SOURCES.json'),{format:'konstellation.light-private-federation-sources/1.0',visibility:'private-local',publication_authorized:false,registry_digest:G,kristals:127,repositories:[{name:'fixture',...host,members}]});
 write(path.join(cur,'CURRENT-READING-REPORT.json'),{format:'light.current-reading-report/1',status:'PRIVATE_CURRENT_CANDIDATE',publication_authorized:false,
  registry_digest:G,source_catalog_sha256:oldCatHash,exact_scope_count:126,documentary_scopes_refreshed:1,reference_status:'EXACT_GRAPH_REBOUND',C4:'REFUSED'});
 const fresh={...args,out:path.join(tmp,'refreshed'),current:{file:registry,pin:registryPin},fixture:{...args.fixture,repos:1}};
 assert.throws(()=>build({...fresh,current:{...fresh.current,pin:D}}),/Digest mismatch/);
 const refreshed=build(fresh),coverage=fs.readFileSync(path.join(fresh.out,'COVERAGE-762.json'));
 assert.equal(refreshed.r9_registry_sha256,registryPin);
 assert.equal(refreshed.coverage_sha256,H(coverage));
 assert.equal(refreshed.documentary_scopes_refreshed,1);
 assert.equal(JSON.parse(coverage).rows.filter(row=>row.scope_source==='CURRENT_NATIVE_REBUILT'&&row.slug==='accounting').length,6);
 assert.equal(JSON.parse(fs.readFileSync(path.join(fresh.out,'private-site',documentary.path))).reading.documents[0].path,'current.md');

 fs.appendFileSync(path.join(s9,newRows[0].path),'tampered');assert.throws(()=>build({...fresh,out:path.join(tmp,'bad')}),/Digest mismatch/);assert(!fs.existsSync(path.join(tmp,'bad')));
 console.log('PASS: 127 Kristals / 762 scopes (synthetic), exact R6 proof reuse, verified documentary refresh, preserved reference targets, tamper refusal.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
