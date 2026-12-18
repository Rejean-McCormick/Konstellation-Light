// Derive a new private federated preview from exact, previously pinned ML6 sidecars.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {validateLocalization,validateLocaleDescriptor} from '../shared/multilingual-read.mjs';
import {patchReader,LANGS,PRIVATE_MODE} from './rebuild-light-ml6.mjs';
import {inspectSite} from './c4-publication-gate.mjs';
const hash=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const samePath=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
const inside=(a,b)=>{const r=path.relative(a,b);return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};
const HEX=/^sha256:[a-f0-9]{64}$/;
const PACK=/^data\/pack-[a-f0-9]{64}\.json$/;
const LANG=/^data\/lang-[a-f0-9]{64}\.json$/;
const REFS=/^data\/c1-references-[a-f0-9]{64}\.json$/;
function root(p){const q=path.resolve(p);check(samePath(fs.realpathSync(q),q)&&fs.statSync(q).isDirectory(),'Linked directory refused: '+q);return q;}
function plain(p,max=32*1024*1024){const st=fs.lstatSync(p);check(st.isFile()&&!st.isSymbolicLink()&&samePath(fs.realpathSync(p),path.resolve(p))&&st.size<=max,'Unsafe file: '+p);return fs.readFileSync(p);}
function checked(site,rec,pattern){check(pattern.test(rec.path)&&HEX.test(rec.sha256)&&Number.isSafeInteger(rec.bytes)&&rec.bytes>=0,'Invalid descriptor');const b=plain(path.join(site,rec.path));check(b.length===rec.bytes&&hash(b)===rec.sha256&&rec.path.includes(rec.sha256.slice(7)),'Descriptor digest mismatch: '+rec.path);return b;}
function rowMap(cat){check(cat.format==='konstellation.light-catalog/1.0'&&Array.isArray(cat.entries),'Invalid catalog');const out=new Map();for(const r of cat.entries){check(!out.has(r.slug)&&typeof r.slug==='string'&&typeof r.state_ref==='string'&&HEX.test(r.surface_digest),'Invalid/duplicate row');out.set(r.slug,r);}return out;}
export function sameScope(a,b){
 return ['slug','title','state_ref','declared_commitment','surface_digest','view_kind','nodes','edges','knowledge','relation_labels','reading','metrics'].every(k=>isDeepStrictEqual(a[k],b[k]));
}
export function adaptRefs(doc,oldRows,newRows,packs){
 check(doc.format==='light.private-shared-references/1'&&doc.publication_authorized===false&&doc.semantic_authority===false&&HEX.test(doc.index_digest)&&Array.isArray(doc.groups),'Invalid private reference index');
 const seen=new Set();return {...doc,groups:doc.groups.map(g=>{
  check(/^Q[1-9]\d*$/.test(g.reference)&&!seen.has(g.reference)&&Array.isArray(g.targets)&&g.targets.length>=2,'Invalid shared reference');seen.add(g.reference);
  const slugs=new Set();return {...g,targets:g.targets.map(t=>{
   const a=oldRows.get(t.slug),b=newRows.get(t.slug),p=packs.get(t.slug);
   check(a&&b&&p&&!slugs.has(t.slug)&&t.revision===a.revision&&t.pack_sha256===a.sha256&&/^KQ[1-9]\d*$/.test(t.id)&&HEX.test(t.graph_sha256)&&HEX.test(t.crosswalk_sha256)&&typeof t.namespace==='string'&&p.nodes.some(n=>n.id===t.id&&n.kind==='notion'&&!n.technical_identifier),'Reference target differs from sealed scope');
   slugs.add(t.slug);return {...t,revision:b.revision,pack_sha256:b.sha256};
  })};
 })};
}
export function bindMl6(nativeRun,pinnedCatalog,pin,out,{expected=127,hosts=45}={}){
 nativeRun=root(nativeRun);pinnedCatalog=path.resolve(pinnedCatalog);const oldsite=root(path.dirname(path.dirname(pinnedCatalog))),site=root(path.join(nativeRun,'private-site'));
 check(path.basename(pinnedCatalog)==='catalog.json'&&path.basename(path.dirname(pinnedCatalog))==='data'&&fs.existsSync(path.join(oldsite,'PRIVATE-DO-NOT-PUBLISH.txt')),'Pinned private ML6 catalog required');
 const oldbytes=plain(pinnedCatalog),old=JSON.parse(oldbytes);check(HEX.test(pin)&&hash(oldbytes)===pin&&old.lexical_source===PRIVATE_MODE,'Pinned ML6 catalog mismatch');
 const source=JSON.parse(plain(path.join(nativeRun,'FEDERATION-SOURCES.json'))),inv=JSON.parse(plain(path.join(nativeRun,'SITE-INVENTORY.json')));
 check(source.format==='konstellation.light-private-federation-sources/1.0'&&source.remote_verified===true&&source.kristals===expected&&source.repositories.length===hosts&&source.publication_authorized===false,'Verified native federation required');
 check(inv.format==='konstellation.light-private-site-inventory/1.0'&&inv.publication_authorized===false,'Native inventory required');
 const inputs=new Map();for(const [rel,d] of Object.entries(inv.files)){check(/^(?:index\.html|[\w-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|pack-[a-f0-9]{64}\.json))$/.test(rel),'Unexpected native file');const b=plain(path.join(site,rel));check(b.length===d.bytes&&hash(b)===d.sha256,'Native inventory mismatch: '+rel);inputs.set(rel,b);}
 const current=JSON.parse(inputs.get('data/catalog.json'));check(current.lexical_source==='federated-native-private-v1'&&current.publication_authorized===false,'Native catalog required');
 const oldRows=rowMap(old),newRows=rowMap(current);check(oldRows.size===expected&&newRows.size===expected,'Incomplete catalog');
 const sources=new Map(),hostNames=new Set();for(const h of source.repositories){check(!hostNames.has(h.repository)&&/^Rejean-McCormick\/[a-z0-9-]+$/.test(h.repository)&&/^[a-f0-9]{40}$/.test(h.commit),'Invalid host');hostNames.add(h.repository);for(const m of h.members){check(!sources.has(m.slug),'Duplicate federated slug');sources.set(m.slug,{...m,repository:'https://github.com/'+h.repository,commit:h.commit});}}
 check(sources.size===expected,'Invalid federation membership');
 const packs=new Map();let localized=0,sidecars=0,semantic=0,labels=0;const changes=[];
 for(const [slug,row] of newRows){
  const prior=oldRows.get(slug),s=sources.get(slug);
  if(!prior||!s||row.state_ref!==prior.state_ref||row.surface_digest!==prior.surface_digest||s.state_ref!==row.state_ref||s.surface_digest!==row.surface_digest){changes.push(slug);continue;}
  const b=JSON.parse(checked(site,row,PACK)),a=JSON.parse(checked(oldsite,prior,PACK));
  if(!sameScope(a,b)||b.source?.repository!==s.repository||b.source?.commit!==s.commit||b.revision!==row.revision){changes.push(slug);continue;}
  packs.set(slug,b);if(b.view_kind==='derived-public-knowledge')semantic++;
  const langs=prior.localizations||{};if(Object.keys(langs).length)localized++;
  if(Object.keys(langs).length)row.localizations={};
  for(const [locale,d] of Object.entries(langs)){
   check(LANGS.includes(locale),'Unexpected locale: '+locale);validateLocaleDescriptor(locale,d);
   const bytes=checked(oldsite,d,LANG),doc=JSON.parse(bytes);
   check(doc.locale===locale,'Locale drift');validateLocalization(doc,b,{reviewed:false});
   inputs.set(d.path,bytes);row.localizations[locale]=d;sidecars++;labels+=doc.entries.length+(doc.relations?.length||0);
  }
 }
 check(changes.length===0,'Surfaces changed; no transfer, rebuild/requalify diK and KU9 first: '+changes.join(', '));check(labels>0&&localized>0,'No usable ML6 labels');
 let groups=0;
 if(old.c1_shared_references){
  const before=JSON.parse(checked(oldsite,old.c1_shared_references,REFS)),after=adaptRefs(before,oldRows,newRows,packs);
  groups=after.groups.length;const b=json(after),h=hash(b),rel='data/c1-references-'+h.slice(7)+'.json';inputs.set(rel,b);current.c1_shared_references={path:rel,sha256:h,bytes:b.length};
 }
 current.lexical_source=PRIVATE_MODE;current.federated_private=true;current.publication_authorized=false;current.notice='PRIVATE FEDERATED ML6 — exact reused diK projections; new candidate, not KU9 qualification or publication.';
 inputs.set('data/catalog.json',json(current));inputs.set('app.js',Buffer.from(patchReader(inputs.get('app.js').toString('utf8'))));
 const html=inputs.get('index.html').toString('utf8').replace('Native preview · Non qualifiée','ML6 diK · Nouvelle génération non qualifiée');
 inputs.set('index.html',Buffer.from(html));
 out=path.resolve(out);check(!fs.existsSync(out)&&!inside(nativeRun,out)&&!inside(oldsite,out)&&!inside(out,nativeRun)&&!inside(out,oldsite),'New disjoint output required');
 for(let p=path.dirname(out);;p=path.dirname(p)){check(!fs.existsSync(path.join(p,'.git')),'Output inside Git refused');if(fs.existsSync(p))check(samePath(fs.realpathSync(p),p),'Linked output ancestor');if(path.dirname(p)===p)break;}
 fs.mkdirSync(path.dirname(out),{recursive:true});const tmp=fs.mkdtempSync(path.join(path.dirname(out),'.ml6-bind-'));
 try{
  const target=path.join(tmp,'private-site'),files={};fs.mkdirSync(target);
  for(const [rel,b] of inputs){const p=path.join(target,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b,{flag:'wx'});files[rel]={sha256:hash(b),bytes:b.length};}
  let refused=false;try{inspectSite(target);}catch(e){refused=e.code==='SOURCE_BETA_ONLY';}check(refused,'C4 did not refuse private generation');
  fs.writeFileSync(path.join(tmp,'SITE-INVENTORY.json'),json({format:inv.format,publication_authorized:false,files}));
  fs.writeFileSync(path.join(tmp,'FEDERATION-SOURCES.json'),json(source));
  const report={status:'FEDERATED_ML6_EXACT_REUSE',publication_authorized:false,qualification:'NOT_EVALUATED',ku9_gateway:'ORIGINAL_PINNED_GENERATION_ONLY',repositories:hosts,kristals:expected,semantic,documentary:expected-semantic,localized,sidecars,labels,shared_references:groups,source_catalog_sha256:pin,source_catalog:pinnedCatalog,native_run:nativeRun};
  fs.writeFileSync(path.join(tmp,'ML6-BINDING-REPORT.json'),json(report));
  fs.renameSync(tmp,out);return report;
 }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==6)throw Error('Usage: node bind-federated-ml6.mjs NATIVE_RUN PINNED_CATALOG SHA256 NEW_RUN');
 console.log(JSON.stringify(bindMl6(...process.argv.slice(2)),null,2));
}
