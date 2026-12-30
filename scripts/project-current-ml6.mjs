// Current source + exact previously sealed sidecars. No document translation or new knowledge.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateLocalization, validateLocaleDescriptor} from '../shared/multilingual-read.mjs';
import {patchReader,PRIVATE_MODE} from './rebuild-light-ml6.mjs';
import {adaptRefs,sameScope} from './bind-federated-ml6.mjs';
import {inspectSite} from './c4-publication-gate.mjs';
import {reviseReader,languages} from './current-ui.mjs';
const hash=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const must=(v,m)=>{if(!v)throw Error(m)};
const packRE=/^data\/pack-[a-f0-9]{64}\.json$/;
const langRE=/^data\/lang-[a-f0-9]{64}\.json$/;
const refRE=/^data\/c1-references-[a-f0-9]{64}\.json$/;
const plain=(p,max=64*1024*1024)=>{const real=fs.realpathSync(p),st=fs.lstatSync(p);must(st.isFile()&&!st.isSymbolicLink()&&path.relative(path.resolve(p),real)===''&&st.size<=max,'Unsafe input');return fs.readFileSync(p)};
function checked(root,rec,pattern){
 must(rec&&pattern.test(rec.path)&&Number.isSafeInteger(rec.bytes)&&rec.bytes>0&&/^sha256:[a-f0-9]{64}$/.test(rec.sha256),'Invalid descriptor');
 const b=plain(path.join(root,rec.path));must(b.length===rec.bytes&&hash(b)===rec.sha256&&rec.path.includes(rec.sha256.slice(7)),'Descriptor seal mismatch');return b;
}
function rows(c){must(c.format==='konstellation.light-catalog/1.0'&&c.publication_authorized===false&&Array.isArray(c.entries),'Private catalog required');const m=new Map(c.entries.map(x=>[x.slug,x]));must(m.size===c.entries.length,'Duplicate slug');return m;}
export function decision(old,now){return old&&now&&old.state_ref===now.state_ref&&old.surface_digest===now.surface_digest&&sameScope(old,now);}
export function canRefreshDocumentary(old,now,previousRow,currentRow){
 return old?.view_kind==='derived-hosting-navigation'&&now.view_kind===old.view_kind&&
   old.slug===now.slug&&old.state_ref===now.state_ref&&[previousRow,currentRow].every(
     row=>row&&!Object.keys(row.localizations||{}).length&&!Object.keys(row.r6_proofs||{}).length);
}
export function project(nativeRun,oldCatalog,pin,out,{expected=127,refreshDocumentary=false}={}){
 nativeRun=fs.realpathSync(nativeRun);oldCatalog=path.resolve(oldCatalog);out=path.resolve(out);
 const site=path.join(nativeRun,'private-site'),oldSite=path.dirname(path.dirname(oldCatalog));
 const oldBytes=plain(oldCatalog);must(hash(oldBytes)===pin,'R7 catalog pin mismatch');
 const old=JSON.parse(oldBytes),oldRows=rows(old);must(oldRows.size===expected&&old.lexical_source===PRIVATE_MODE,'Unexpected earlier catalog');
 const inventory=JSON.parse(plain(path.join(nativeRun,'SITE-INVENTORY.json')));
 const source=JSON.parse(plain(path.join(nativeRun,'FEDERATION-SOURCES.json')));
 must(source.kristals===expected&&source.publication_authorized===false&&inventory.publication_authorized===false,'Native candidate required');
 const inputs=new Map();
 for(const [rel,d] of Object.entries(inventory.files)){
  must(/^(?:index\.html|[\w-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|pack-[a-f0-9]{64}\.json))$/.test(rel),'Unexpected input');
  const b=plain(path.join(site,rel));must(b.length===d.bytes&&hash(b)===d.sha256,'Native site inventory mismatch');inputs.set(rel,b);
 }
 const cat=JSON.parse(inputs.get('data/catalog.json')),newRows=rows(cat);
 must(newRows.size===expected&&cat.lexical_source==='federated-native-private-v1','Incomplete current catalog');
 const hostMap=new Map();for(const h of source.repositories)for(const m of h.members){must(!hostMap.has(m.slug),'Duplicate source slug');hostMap.set(m.slug,{...m,commit:h.commit,repository:'https://github.com/'+h.repository})}
 must(hostMap.size===expected,'Incomplete sources');
 const report=[],packs=new Map();let labels=0,sidecars=0,semantic=0,exact=0,documentaryRefreshed=0;
 for(const [slug,row] of newRows){
  const cur=JSON.parse(checked(site,row,packRE)),prev=oldRows.get(slug),s=hostMap.get(slug);
  must(s&&s.state_ref===row.state_ref&&s.surface_digest===row.surface_digest&&s.commit===row.revision&&cur.source?.repository===s.repository&&cur.source?.commit===s.commit,'Current source mismatch');
  must(cur.slug===slug&&cur.state_ref===row.state_ref&&cur.surface_digest===row.surface_digest,'Current pack mismatch');
  const oldPack=prev?JSON.parse(checked(oldSite,prev,packRE)):null;
  const match=decision(oldPack,cur);if(match){exact++;packs.set(slug,cur);}
  const rebuilt=!match&&refreshDocumentary&&canRefreshDocumentary(oldPack,cur,prev,row);
  if(rebuilt)documentaryRefreshed++;
  if(cur.view_kind==='derived-public-knowledge')semantic++;
  const variants={};
  for(const locale of languages){
    const desc=prev?.localizations?.[locale];
    if(!match||!desc){variants[locale]={status:match?'NO_DESCRIPTOR':'SCOPE_CHANGED',nodes:0,relations:0};continue;}
    validateLocaleDescriptor(locale,desc);
    const b=checked(oldSite,desc,langRE),d=JSON.parse(b);must(d.locale===locale,'Locale mismatch');validateLocalization(d,cur,{reviewed:false});
    row.localizations??={};row.localizations[locale]=desc;inputs.set(desc.path,b);
    const n=d.entries.length,r=d.relations?.length||0;sidecars++;labels+=n+r;
    variants[locale]={status:'EXACT_REUSE_CANDIDATE',nodes:n,relations:r};
  }
  report.push({slug,view_kind:cur.view_kind,source_scope_equal:!!match,
    ...(rebuilt?{scope_source:'CURRENT_NATIVE_REBUILT'}:{}),variants});
 }
 let refStatus='NOT_AVAILABLE';
 if(old.c1_shared_references&&exact+documentaryRefreshed===expected){
   const d=JSON.parse(checked(oldSite,old.c1_shared_references,refRE));
   const rebound=adaptRefs(d,oldRows,newRows,packs),b=json(rebound),h=hash(b),rel='data/c1-references-'+h.slice(7)+'.json';
   inputs.set(rel,b);cat.c1_shared_references={path:rel,sha256:h,bytes:b.length};
   refStatus=documentaryRefreshed?'EXACT_GRAPH_REBOUND':'EXACT_REBOUND';
 }else if(old.c1_shared_references)refStatus='BLOCKED_SCOPE_CHANGED';
 cat.lexical_source=PRIVATE_MODE;cat.current_federation=true;cat.publication_authorized=false;cat.notice='PRIVATE CURRENT FEDERATION — candidate projections only, no publication or qualification';
 inputs.set('data/catalog.json',json(cat));
 inputs.set('app.js',Buffer.from(reviseReader(inputs.get('app.js').toString('utf8'),patchReader)));
 inputs.set('current-ui.mjs',plain(fileURLToPath(new URL('./current-ui.mjs',import.meta.url))));
 const html=inputs.get('index.html').toString('utf8').replace(/<aside class="private-federation-notice" role="status">[^<]*<\/aside>/,'');
 inputs.set('index.html',Buffer.from(html));
 const inside=(a,b)=>{const r=path.relative(a,b);return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};
 must(!fs.existsSync(out)&&![nativeRun,oldSite].some(p=>inside(p,out)||inside(out,p)),'New disjoint output required');
 for(let p=path.dirname(out);;p=path.dirname(p)){must(!fs.existsSync(path.join(p,'.git')),'Output inside Git');if(fs.existsSync(p))must(path.relative(p,fs.realpathSync(p))==='','Linked ancestor');if(path.dirname(p)===p)break;}
 fs.mkdirSync(path.dirname(out),{recursive:true});const tmp=fs.mkdtempSync(path.join(path.dirname(out),'.r9-ml6-'));
 try{
  const target=path.join(tmp,'private-site'),files={};fs.mkdirSync(target);
  for(const [rel,b] of inputs){const p=path.join(target,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b,{flag:'wx'});files[rel]={sha256:hash(b),bytes:b.length};}
  let refused=false;try{inspectSite(target)}catch(e){refused=e.code==='SOURCE_BETA_ONLY'}must(refused,'C4 did not refuse');
  const result={format:'light.current-reading-report/1',status:'PRIVATE_CURRENT_CANDIDATE',publication_authorized:false,qualification:'NOT_EVALUATED',registry_digest:source.registry_digest,source_catalog_sha256:pin,kristals:expected,scopes:expected*languages.length,exact_scope_count:exact,sidecars,lexical_cells:labels,semantic,other_views:expected-semantic,reference_status:refStatus,C4:'REFUSED',gateway:'REQUALIFICATION_REQUIRED',native_activation:'NOT_EVALUATED',runtime:'NOT_QUALIFIED',document_translation:'DISABLED',typed_r6_resources:'NOT_IMPORTED',rows:report};
  if(refreshDocumentary)result.documentary_scopes_refreshed=documentaryRefreshed;
  fs.writeFileSync(path.join(tmp,'SITE-INVENTORY.json'),json({format:inventory.format,publication_authorized:false,files}));
  fs.writeFileSync(path.join(tmp,'CURRENT-READING-REPORT.json'),json(result));
  fs.writeFileSync(path.join(tmp,'FEDERATION-SOURCES.json'),json(source));
  fs.copyFileSync(path.join(nativeRun,'NATIVE-CONTRACTS.json'),path.join(tmp,'NATIVE-CONTRACTS.json'));
  fs.renameSync(tmp,out);return result;
 }finally{if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [native,old,pin,out,mode,...extra]=process.argv.slice(2);
 if(!out||extra.length||(mode!==undefined&&mode!=='--refresh-documentary'))throw Error('Usage: node project-current-ml6.mjs NATIVE_RUN R7_CATALOG SHA256 NEW_RUN [--refresh-documentary]');
 const r=project(native,old,pin,out,{refreshDocumentary:mode==='--refresh-documentary'});
 const {rows,...summary}=r;console.log(JSON.stringify(summary,null,2));
}
