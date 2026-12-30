import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as eq} from 'node:util';
import {execFileSync} from 'node:child_process';
import {LANGS,DIG} from './reference/r6-policy.mjs';
import {validateProof,composeLocale,relationCellAllowed} from './reference/r6-reader.mjs';
import {validateLocalization,localizationMap,relationLocalizationMap} from './reference/multilingual-read.mjs';
import {patchReader} from './patch-reader.mjs';
import {adaptRefs} from '../bind-federated-ml6.mjs';
import {canRefreshDocumentary} from '../project-current-ml6.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
export const H=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const JSONB=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
export const must=(x,m)=>{if(!x)throw Error(m)};
const canon=p=>{const x=path.resolve(p);return process.platform==='win32'?x.toLowerCase():x};
const within=(a,b)=>{const p=path.relative(canon(a),canon(b));return !p||(!p.startsWith('..'+path.sep)&&p!=='..'&&!path.isAbsolute(p))};
export function raw(f){must(fs.lstatSync(f).isFile()&&canon(fs.realpathSync(f))===canon(f),'Linked or non-file: '+f);return fs.readFileSync(f)}
const read=f=>JSON.parse(raw(f)),sealed=(f,d)=>{const b=raw(f);must(DIG.test(d)&&H(b)===d,'Digest mismatch: '+f);return b};
const put=(f,b)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b,{flag:'wx'})};
const write=(f,x)=>put(f,JSONB(x));
const allowed=/^(?:index\.html|[a-zA-Z0-9-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|(?:pack|lang|c1-references|c1-documents|r6-proof|r7-doc)-[a-f0-9]{64}\.json))$/;
const publicPattern=/^(?:index\.html|[a-zA-Z0-9-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|(?:pack|lang|c1-references|r6-proof)-[a-f0-9]{64}\.json))$/;
function tree(root){const files=[];function walk(dir){must(canon(fs.realpathSync(dir))===canon(dir),'Linked directory');for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);must(!e.isSymbolicLink(),'Linked input');if(e.isDirectory())walk(f);else{must(e.isFile(),'Non-file');files.push(path.relative(root,f).split(path.sep).join('/'))}}}walk(root);return files.sort()}
export function verify(site,inv,strict=true){
 must(inv?.publication_authorized===false&&inv.files&&typeof inv.files==='object'&&!Array.isArray(inv.files),'Private inventory required');
 const files=Object.keys(inv.files).sort();if(strict)must(eq(files,tree(site)),'Site inventory differs: '+site);
 for(const f of files){const d=inv.files[f];must(allowed.test(f)&&Number.isSafeInteger(d.bytes)&&d.bytes>0,'Invalid inventory path or size: '+f);must(sealed(path.join(site,f),d.sha256).length===d.bytes,'Size mismatch: '+f)}
}
function res(site,inv,d,kind){
 must(d?.path==='data/'+kind+'-'+d.sha256?.slice(7)+'.json'&&DIG.test(d.sha256)&&d.bytes===inv.files[d.path]?.bytes&&d.sha256===inv.files[d.path]?.sha256,'Descriptor mismatch: '+kind);
 return JSON.parse(sealed(path.join(site,d.path),d.sha256));
}
const requireFile=(candidates)=>{const found=candidates.filter(f=>fs.existsSync(f));must(found.length>0,'Required file missing: '+candidates.join(' | '));must(found.every(f=>H(raw(f))===H(raw(found[0]))),'Ambiguous files: '+found.join(' | '));return found[0]};
const rowMap=cat=>{must(cat?.format==='konstellation.light-catalog/1.0'&&cat.publication_authorized===false&&Array.isArray(cat.entries)&&new Set(cat.entries.map(r=>r.slug)).size===cat.entries.length,'Invalid private catalogue');return new Map(cat.entries.map(r=>[r.slug,r]))};
export function sameScope(a,b){
 return ['slug','title','state_ref','declared_commitment','surface_digest','view_kind','nodes','edges','knowledge','relation_labels','reading','metrics'].every(k=>eq(a[k],b[k]));
}
const norm=x=>typeof x==='string'&&x.startsWith('sha256:')?x:'sha256:'+x;
export function checkProof(doc,proof,bundle,lang,side){
 if(side)validateLocalization(side,bundle,{reviewed:false});
 const nodes=side?localizationMap(side):new Map(),rels=side?relationLocalizationMap(side):new Map();
 let exact=0,exceptions=0;
 for(const [id,r] of proof.rows){
  const cell=(r.kind==='node'?nodes:rels).get(id);
  if(r.proof==='EXACT_SIDECAR'){
   must(cell&&typeof cell.label==='string'&&[proof.report_sha256,proof.graph_sha256,proof.catalog_sha256].every(x=>cell.provenance.source_refs.some(y=>norm(y)===x)),'Missing exact cell/provenance: '+bundle.slug+'/'+lang+'/'+id);exact++;
   if(r.relation_exception){must(r.relation_exception.label===cell.label&&relationCellAllowed(id,cell,proof),'Exception binding differs');exceptions++}
  }else must(!cell,'Report-only record would override sidecar');
 }
 must(exact===nodes.size+rels.size,'Sidecar not completely proved: '+bundle.slug+'/'+lang);
 return {exact,exceptions,nodes,rels};
}
function git(clone,args){return execFileSync('git',['-C',clone,...args],{encoding:'utf8',maxBuffer:64*1024*1024,windowsHide:true,env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}}).trim()}
function sourceVerifier(clones){
 const repos=new Map();
 return {repos,check(bundle){
  const src=bundle.source,match=/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)$/.exec(src?.repository||'');
  must(match&&/^[0-9a-f]{40}$/.test(src.commit)&&match[2].toLowerCase()!=='kristal-public','Federated source required: '+bundle.slug);
  const name=match[2],clone=path.join(clones,name);must(within(clones,clone)&&canon(fs.realpathSync(clone))===canon(clone)&&fs.statSync(path.join(clone,'.git')).isDirectory(),'Standalone clone missing: '+name);
  if(!repos.has(name)){
   const head=git(clone,['rev-parse','HEAD']);must(head===src.commit,'Current HEAD differs; R9 needs recapture: '+name);
   const origin=git(clone,['remote','get-url','origin']).replace(/\.git$/i,'').replace(/^git@github\.com:/i,'https://github.com/').replace(/^ssh:\/\/git@github\.com\//i,'https://github.com/');
   must(origin.toLowerCase()===src.repository.toLowerCase(),'Origin mismatch: '+name);
   const paths=new Set(git(clone,['-c','core.quotepath=false','ls-tree','-r','--name-only',head]).split(/\r?\n/));
   repos.set(name,{head,paths,source:src.repository});
  }
  const r=repos.get(name);must(r.head===src.commit&&r.source===src.repository,'Conflicting source commit');
  const docs=(bundle.reading?.documents||[]).map(d=>d.path);
  const filePaths=bundle.nodes.filter(n=>n.kind==='hosted_file').map(n=>n.label);
  const all=[...new Set([...docs,...filePaths])];
  // Pin the link prefix only if every represented path is actually in this commit.
  const options=[...new Set(['kristals/'+bundle.slug+'/','',typeof src.prefix==='string'?src.prefix:'',typeof src.path==='string'?src.path.replace(/\/?$/,'/'): ''])].filter(p=>p===''||/^(?:[A-Za-z0-9_.-]+\/)+$/.test(p)&&!p.split('/').includes('..'));
  const valid=all.length?options.filter(prefix=>all.every(f=>r.paths.has(prefix+f))):[];
  return valid.length===1?valid[0]:null;
 }};
}
function indexCheck(index,rows,bundles){
 must(index.format==='light.private-shared-references/1'&&index.publication_authorized===false&&index.semantic_authority===false&&Array.isArray(index.groups),'Reference index contract');
 const seen=new Set();
 for(const g of index.groups){
  must(/^Q[1-9]\d*$/.test(g.reference)&&!seen.has(g.reference)&&g.targets.length>=2,'Invalid reference group');seen.add(g.reference);
  const slugs=new Set();
  for(const t of g.targets){const r=rows.get(t.slug),b=bundles.get(t.slug);must(r&&r.revision===t.revision&&r.sha256===t.pack_sha256&&!slugs.has(t.slug)&&b.nodes.some(n=>n.id===t.id&&n.kind==='notion'&&!n.technical_identifier)&&DIG.test(t.graph_sha256)&&DIG.test(t.crosswalk_sha256)&&typeof t.namespace==='string'&&t.namespace,'Invalid reference target');slugs.add(t.slug)}
 }
}
function federationMembers(registry,source,exp){
 must(registry.format==='koa.manager.current-federation/1'&&registry.publication_authorized===false&&DIG.test(registry.registry_digest),'Current Manager registry required');
 const hosts=new Set(),members=new Map(),repos=registry.repositories;
 must(source.format==='konstellation.light-private-federation-sources/1.0'&&source.visibility==='private-local'&&source.publication_authorized===false&&
   source.registry_digest===registry.registry_digest&&source.kristals===exp.kristals&&
   Object.keys(repos).length===exp.repos&&source.repositories.length===exp.repos,'R9 source does not match Manager registry');
 for(const host of source.repositories){
  const expected=repos[host.name];
  must(expected&&!hosts.has(host.name)&&['repository','commit','index_digest'].every(k=>host[k]===expected[k])&&
    host.members.length===Object.keys(expected.members).length,'R9 host differs from Manager registry');
  hosts.add(host.name);
  for(const member of host.members){
   const registered=expected.members[member.slug];
   must(registered&&!members.has(member.slug)&&['tree','state_ref','surface_digest'].every(k=>member[k]===registered[k]),'R9 member differs from Manager registry');
   members.set(member.slug,{...registered,commit:host.commit,repository:'https://github.com/'+host.repository});
  }
 }
 must(members.size===exp.kristals,'R9 registry membership differs');
 return members;
}
const EXPECTED={oldCat:'sha256:822cd689c83185b8c2933a2796bfb5a41951bf5a394e5aeb409929e9053c0041',registry:'sha256:b65a7b7a390271820dee5ce5d490fd84935b8f987ab20555d9ddc7be02fa6f4b',kristals:127,semantic:77,exact:88216,exceptions:4112,proofs:462,repos:45};
export function build({r9,r7,clones,out,current=null,fixture=null}){
 const exp=fixture||EXPECTED;
 [r9,r7,clones,out]=[r9,r7,clones,out].map(p=>path.resolve(p));
 must(!fs.existsSync(out)&&[r9,r7,clones,HERE].every(p=>!within(p,out)&&!within(out,p)),'Fresh isolated output required');
 for(let p=path.dirname(out);;p=path.dirname(p)){if(fs.existsSync(p))must(canon(fs.realpathSync(p))===canon(p)&&(fixture||!fs.existsSync(path.join(p,'.git'))),'Output must be outside Git and links');if(path.dirname(p)===p)break}
 const cur=path.join(r9,'CURRENT-LIGHT'),old=path.join(r7,'PRIVATE-STATIC-CANDIDATE');
 const ccat=requireFile([path.join(cur,'private-site','data/catalog.json'),path.join(cur,'data/catalog.json')]),cs=path.dirname(path.dirname(ccat)),os=path.join(old,'private-site');
 const reportFile=requireFile([path.join(cur,'CURRENT-READING-REPORT.json'),path.join(r9,'CURRENT-READING-REPORT.json')]),report=read(reportFile);
 const registryFile=current?path.resolve(current.file):path.join(r9,'CURRENT-REGISTRY.json');
 const registryBytes=current?sealed(registryFile,current.pin):raw(registryFile),registry=JSON.parse(registryBytes);
 const registryDigest=current?registry.registry_digest:exp.registry;
 must(registry.registry_digest===registryDigest,'Current registry digest differs');
 must(report.format==='light.current-reading-report/1'&&report.status==='PRIVATE_CURRENT_CANDIDATE'&&report.publication_authorized===false&&
   report.registry_digest===registryDigest&&report.source_catalog_sha256===exp.oldCat&&report.C4==='REFUSED','R9 exact private report required');
 if(!current)must(report.exact_scope_count===exp.kristals&&report.reference_status==='EXACT_REBOUND','R9 exact private report required');
 const registered=current?federationMembers(registry,read(path.join(cur,'FEDERATION-SOURCES.json')),exp):null;
 const ciFile=requireFile([path.join(cur,'SITE-INVENTORY.json'),path.join(r9,'SITE-INVENTORY.json')]),ci=read(ciFile);
 verify(cs,ci);
 const r7receipt=read(path.join(old,'R7-RECEIPT.json'));
 must(r7receipt.format==='light.r7-private-binding/1'&&r7receipt.publication_authorized===false&&r7receipt.semantic_authority===false&&r7receipt.gateway_candidate===false,'R7 receipt refused');
 const oi=JSON.parse(sealed(path.join(old,'SITE-INVENTORY.json'),r7receipt.inventory_sha256));verify(os,oi);
 const r6receipt=JSON.parse(sealed(path.join(old,'R6-RECEIPT.json'),r7receipt.r6_receipt_sha256));
 must(r6receipt.format==='light.r6-private-binding/1'&&r6receipt.status==='PRIVATE_TYPED_CANDIDATE'&&r6receipt.publication_authorized===false&&r6receipt.semantic_authority===false&&r6receipt.gateway_candidate===false&&r6receipt.typed_resources===exp.proofs&&r6receipt.relation_exceptions===exp.exceptions,'R6 receipt refused');
 const i6=JSON.parse(sealed(path.join(old,'R6-SITE-INVENTORY.json'),r7receipt.r6_inventory_sha256));
 must(r7receipt.r6_inventory_sha256===r6receipt.inventory_sha256,'R6 inventory binding differs');
 for(const [f,k] of [['R4-LEXICAL-BINDING-REPORT.json','baseline_r41_receipt_sha256'],['R3-BASELINE-ML6-BINDING-REPORT.json','baseline_binding_sha256'],['R3-DOCUMENT-RECEIPT.json','accounting_receipt_sha256']])sealed(path.join(old,f),r6receipt[k]);
 for(const [f,d] of Object.entries(i6.files))if(!['app.js','data/catalog.json'].includes(f))must(eq(oi.files[f],d),'R6 immutable file differs: '+f);
 for(const f of ['app.js','ui-languages.mjs','semantic-display.mjs','multilingual-read.mjs','r6-policy.mjs','r6-reader.mjs']){const b=sealed(path.join(HERE,'reference',f),i6.files[f]?.sha256);must(b.length===i6.files[f].bytes,'Reference size mismatch')}
 const oldcat=JSON.parse(sealed(path.join(os,'data/catalog.json'),exp.oldCat)),cat=JSON.parse(sealed(ccat,ci.files['data/catalog.json'].sha256));
 const A=rowMap(oldcat),B=rowMap(cat);must(A.size===exp.kristals&&B.size===A.size&&[...A.keys()].every(k=>B.has(k)),'Fleet membership differs');
 must(oldcat.lexical_source==='dik-private-local-candidates-v1'&&oldcat.federated_private===true&&oldcat.r4_lexical_candidate===true&&oldcat.r6_typed_candidate===true&&cat.publication_authorized===false,'Historical private lexical mode required'); console.log('R9 catalogue metadata (view only): '+JSON.stringify({lexical_source:cat.lexical_source??null,federated_private:cat.federated_private??null,publication_authorized:cat.publication_authorized}));
 const staged=new Map(),bundles=new Map(),exactBundles=new Map(),gitSource=fixture?null:sourceVerifier(clones),coverage=[];
 let documentaryRefreshed=0;
 let counts={semantic:0,documentary:0,exact:0,exceptions:0,proofs:0,missingSourcePrefix:0};
 const add=(rel,bytes)=>{must(publicPattern.test(rel)&&!staged.has(rel),'Unsafe/duplicate final resource: '+rel);staged.set(rel,bytes)};
 const addRes=(site,inv,d,kind)=>{const x=res(site,inv,d,kind);if(!staged.has(d.path))add(d.path,sealed(path.join(site,d.path),d.sha256));return x};
 for(const [slug,row] of B){
  must(/^[a-z0-9][a-z0-9-]{0,99}$/.test(slug),'Invalid slug');
  const prior=A.get(slug),base=addRes(cs,ci,row,'pack'),prev=res(os,oi,prior,'pack');
  must(['slug','revision','state_ref','surface_digest'].every(k=>row[k]===base[k]&&prior[k]===prev[k]),'Pack descriptor differs: '+slug);
  const match=sameScope(base,prev);
  const rebuilt=!match&&current&&canRefreshDocumentary(prev,base,prior,row);
  must(match||rebuilt,'Scope changed: '+slug);
  if(match)exactBundles.set(slug,base);
  if(rebuilt)documentaryRefreshed++;
  if(registered){
   const member=registered.get(slug);
   must(member&&row.revision===member.commit&&base.source?.commit===member.commit&&base.source?.repository===member.repository&&
     ['state_ref','surface_digest'].every(k=>row[k]===member[k]),'Pack does not match Manager registry: '+slug);
  }
  must(base.semantic_authority===false,'Non-derived pack refused');
  bundles.set(slug,base);must(eq(row.localizations||{},prior.localizations||{}),'Lexical descriptors changed: '+slug);
  row.finish_source_prefix=gitSource?gitSource.check(base):'kristals/'+slug+'/';
  if(row.finish_source_prefix===null)counts.missingSourcePrefix++;
  delete row.r7_documents;delete row.r6_proofs;
  if(base.view_kind==='derived-public-knowledge'){
   counts.semantic++;row.r6_proofs={};
   const maps=new Map();
   for(const lang of LANGS){
    const d=prior.r6_proofs?.[lang];must(d&&eq(i6.files[d.path],oi.files[d.path]),'Unsealed R6 proof: '+slug+'/'+lang);
    const doc=addRes(os,oi,d,'r6-proof'),proof=validateProof(doc,base,lang,d);
    const sd=row.localizations?.[lang],side=sd?addRes(cs,ci,sd,'lang'):null;
    must(!side||side.locale===lang,'Locale mismatch');const ck=checkProof(doc,proof,base,lang,side);
    counts.exact+=ck.exact;counts.exceptions+=ck.exceptions;counts.proofs++;row.r6_proofs[lang]=d;maps.set(lang,{...ck,proof});
   }
   for(const lang of LANGS){const h=maps.get(lang),en=maps.get('en'),x=composeLocale({requested:lang,nodes:h.nodes,relations:h.rels,proof:h.proof,englishNodes:en.nodes,englishRelations:en.rels,englishProof:en.proof});
    coverage.push({slug,locale:lang,mode:'SEMANTIC_PROJECTION',exact:h.exact,exceptions:h.exceptions,named:[...x.nodes.values()].filter(v=>v.label).length,relations:x.relations.size,typed:[...h.proof.rows.values()].filter(v=>v.mode==='STRUCTURED'||v.mode==='DISPLAY_ONLY'||v.mode==='AUTHORIZED_FALLBACK').length});}
  }else{
   must(!Object.keys(row.localizations||{}).length&&!Object.keys(prior.r6_proofs||{}).length,'Nonsemantic lexical resource unexpected');
   counts.documentary++;for(const lang of LANGS)coverage.push({slug,locale:lang,mode:'DOCUMENT_INVENTORY_NO_SEMANTIC_PROJECTION',
     ...(rebuilt?{scope_source:'CURRENT_NATIVE_REBUILT'}:{})});
  }
  if((counts.semantic+counts.documentary)%10===0)console.log('Verified scopes: '+(counts.semantic+counts.documentary)+'/'+exp.kristals);
 }
 for(const k of ['semantic','exact','exceptions','proofs'])must(counts[k]===exp[k],'Fleet count differs: '+k+' '+counts[k]);
 must(counts.semantic+counts.documentary===exp.kristals&&coverage.length===6*exp.kristals,'Fleet coverage mismatch');
 if(gitSource)must(gitSource.repos.size===exp.repos,'Expected 45 federated repositories');
 const idx=cat.c1_shared_references;must(idx,'R9 reference index missing');
 const references=addRes(cs,ci,idx,'c1-references');indexCheck(references,B,bundles);
 if(current){
  must(report.exact_scope_count===exactBundles.size&&report.documentary_scopes_refreshed===documentaryRefreshed&&
    report.reference_status===(documentaryRefreshed?'EXACT_GRAPH_REBOUND':'EXACT_REBOUND'),'R9 scope report differs');
  const priorReferences=res(os,oi,oldcat.c1_shared_references,'c1-references');
  must(eq(references,adaptRefs(priorReferences,A,B,exactBundles)),'R9 references differ from exact graph scopes');
 }
 for(const [f,d] of Object.entries(i6.files))if(!f.startsWith('data/')&&!['app.js','sw.js'].includes(f))add(f,sealed(path.join(os,f),d.sha256));
 add('app.js',Buffer.from(patchReader(raw(path.join(HERE,'reference/app.js')).toString('utf8'))));
 delete cat.r7_document_candidate;delete cat.r7_document_projection;delete cat.c1_document_candidate;
 Object.assign(cat,{finish_r9:true,r6_typed_candidate:true,r4_lexical_candidate:true,lexical_source:oldcat.lexical_source,federated_private:true,publication_authorized:false});
 add('data/catalog.json',JSONB(cat));
 fs.mkdirSync(out,{recursive:true});const site=path.join(out,'private-site'),files={};
 for(const [f,b] of staged){put(path.join(site,f),b);files[f]={sha256:H(b),bytes:b.length}}
 const inv={format:'konstellation.light-private-site-inventory/1.0',publication_authorized:false,files};verify(site,inv);
 const coverageReport={publication_authorized:false,rows:coverage};
 const output={format:'light.finish-r9/1',status:'PRIVATE_CURRENT_CANDIDATE',publication_authorized:false,semantic_authority:false,gateway_candidate:false,registry_digest:registryDigest,kristals:exp.kristals,scopes:coverage.length,...counts,repositories:gitSource?.repos.size??0,document_translation:'DISABLED',native_activation:'NOT_EVALUATED',qualification:'NOT_EVALUATED',C4:'NOT_RUN_PRIVATE_ONLY',prior_C4:'REFUSED',browser_review_required:true,inventory_sha256:H(JSONB(inv)),r9_report_sha256:H(raw(reportFile)),r9_registry_sha256:H(registryBytes),r9_catalog_sha256:H(raw(ccat)),r6_receipt_sha256:r7receipt.r6_receipt_sha256};
 if(current)Object.assign(output,{coverage_sha256:H(JSONB(coverageReport)),documentary_scopes_refreshed:documentaryRefreshed});
 write(path.join(out,'SITE-INVENTORY.json'),inv);write(path.join(out,'COVERAGE-762.json'),coverageReport);write(path.join(out,'FINISH-RECEIPT.json'),output);
 console.log(JSON.stringify(output,null,2));return output;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [r9,r7,clones,out,mode,file,pin,...extra]=process.argv.slice(2);
  must(out&&!extra.length&&(mode===undefined||(mode==='--current'&&file&&DIG.test(pin))),
    'Usage: finish.mjs R9_RUN R7_RUN CLONES OUT [--current REGISTRY SHA256]');
  build({r9,r7,clones,out,current:mode?{file,pin}:null});
 }catch(e){console.error('STOP FINITION: '+e.stack);process.exitCode=1}
}
