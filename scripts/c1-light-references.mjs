// Private static navigation only. No publication, no network, no new assertions.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {inspectGithubKristal,verifyCollectionIndex} from '../shared/kristal-v10.mjs';
import {projectPublicKnowledge} from '../shared/public-knowledge.mjs';
import {exactMappings} from './ml6-wikidata-public.mjs';
import {inspectSite} from './c4-publication-gate.mjs';
const need=(x,m)=>{if(!x)throw Error(m);};
const sha=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const HEX=/^sha256:[a-f0-9]{64}$/;
const isQ=x=>/^Q[1-9]\d*$/.test(x||'');
const isKQ=x=>/^KQ[1-9]\d*$/.test(x||'');
const key=x=>`${x.slug}\0${x.revision}`;
const packKeys=['slug','revision','path','sha256','bytes','state_ref','surface_digest'];
export function chooseCrosswalk(artifacts,gp){
 const rows=artifacts.filter(a=>a.logical_contract?.id==='kristal.v11.external-crosswalk'&&typeof a.path==='string'&&path.posix.dirname(a.path)===path.posix.dirname(gp));
 return rows.length===1?rows[0].path:null;
}
export function groupReferences(records){
 const refs=new Map();
 for(const r of records){need(isQ(r.reference)&&isKQ(r.id)&&HEX.test(r.pack_sha256)&&HEX.test(r.graph_sha256)&&HEX.test(r.crosswalk_sha256)&&typeof r.namespace==='string'&&r.namespace.length>0,'Invalid accepted reference record');
  if(!refs.has(r.reference))refs.set(r.reference,new Map());const bySlug=refs.get(r.reference);
  if(!bySlug.has(r.slug))bySlug.set(r.slug,[]);bySlug.get(r.slug).push(r);
 }
 return [...refs].sort(([a],[b])=>a.localeCompare(b,'en')).flatMap(([reference,bySlug])=>{
  // A shared reference with several local destinations in one Kristal is not a unique passage.
  const targets=[...bySlug.values()].filter(xs=>xs.length===1).map(([r])=>{const {reference,...target}=r;return target;}).sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
  return targets.length>=2?[{reference,targets}]:[];
 });
}
export function deriveRecords(collection,row,bundle){
 if(bundle.view_kind!=='derived-public-knowledge')return [];
 const checked=inspectGithubKristal({directory:collection,kristal:row.slug,maxBytes:128*1024*1024,maxFiles:4096},collection);
 need(checked.sync.state_ref===bundle.state_ref&&checked.sync.surface_digest===bundle.surface_digest,'Source surface changed: '+row.slug);
 const p=projectPublicKnowledge(checked,collection);need(p&&p.knowledge.graph_path===bundle.knowledge.graph_path,'Graph projection mismatch');
 const verified=rel=>{const f=checked.files.find(x=>x.path===rel);need(f,'Undeclared file: '+rel);const file=path.join(collection,'kristals',row.slug,rel);const b=fs.readFileSync(file);need(b.length===f.size&&sha(b)===f.sha256,'Source changed: '+rel);return {obj:JSON.parse(b),hash:f.sha256};};
 const gp=p.knowledge.graph_path,g=verified(gp),si=verified('canon/state.index.json');
 const cp=chooseCrosswalk(si.obj.canonical_artifacts,gp);if(!cp)return [];
 const c=verified(cp);need(c.obj.artifact_type==='kristal_external_crosswalk'&&c.obj.schema_version==='11.0'&&Array.isArray(c.obj.mappings),'Crosswalk contract mismatch');
 const nodes=new Set(bundle.nodes.filter(n=>n.kind==='notion'&&!n.technical_identifier).map(n=>n.id));
 return [...exactMappings(g.obj,c.obj.mappings,p)].filter(([id,q])=>isKQ(id)&&isQ(q)&&nodes.has(id)).map(([id,reference])=>({reference,id,slug:row.slug,revision:row.revision,namespace:g.obj.namespace_id,pack_sha256:row.sha256,graph_sha256:g.hash,crosswalk_sha256:c.hash}));
}
function safeRoot(p){const q=path.resolve(p);need(fs.existsSync(q)&&fs.statSync(q).isDirectory()&&!fs.lstatSync(q).isSymbolicLink(),'Invalid directory');const r=fs.realpathSync(q);need(process.platform==='win32'?r.toLowerCase()===q.toLowerCase():r===q,'Linked directory refused');return r;}
export function buildIndex(collection,run){
 collection=safeRoot(collection);run=safeRoot(run);const base=safeRoot(path.join(run,'base-site')),site=safeRoot(path.join(run,'private-site'));
 need(!run.startsWith(collection+path.sep)&&!collection.startsWith(run+path.sep)&&run!==collection,'Overlapping source/output');
 safeRoot(path.join(site,'data'));safeRoot(path.join(base,'data'));need(!fs.lstatSync(path.join(site,'data/catalog.json')).isSymbolicLink(),'Linked catalog refused');
 const receipt=read(path.join(run,'ML6-REPORT.json'));need(receipt.format==='light.private-dik-preview-report/1'&&receipt.publication_authorized===false&&path.resolve(receipt.private_site)===site&&path.resolve(receipt.base_site)===base,'Private receipt mismatch');
 need(fs.existsSync(path.join(site,'PRIVATE-DO-NOT-PUBLISH.txt')),'Private marker missing');
 need(inspectSite(base).integrity==='PASS','Base integrity refused');
 const catPath=path.join(site,'data/catalog.json'),old=fs.readFileSync(catPath),cat=JSON.parse(old),baseCat=read(path.join(base,'data/catalog.json'));
 need(cat.format==='konstellation.light-catalog/1.0'&&cat.lexical_source==='dik-private-local-candidates-v1','Not a private preview');
 const ix=verifyCollectionIndex(read(path.join(collection,'kristals/index.json')));
 need(ix.kristals.length===baseCat.entries.length&&cat.entries.length===baseCat.entries.length&&cat.entries.length===receipt.selected,'Collection size mismatch');
 const baseRows=new Map(baseCat.entries.map(x=>[key(x),x])),unique=new Set(),records=[];let graphCount=0;
 for(const row of cat.entries){const br=baseRows.get(key(row));need(br&&packKeys.every(k=>row[k]===br[k])&&!unique.has(row.slug),'Private/base revision mismatch');unique.add(row.slug);
  const sr=ix.kristals.find(x=>x.slug===row.slug);need(sr&&sr.state_ref===row.state_ref&&sr.surface_digest===row.surface_digest,'Collection changed: '+row.slug);
  need(/^data\/pack-[a-f0-9]{64}\.json$/.test(row.path)&&row.sha256===`sha256:${row.path.slice(10,-5)}`,'Invalid pack path');
  const f=path.join(site,row.path);need(!fs.lstatSync(f).isSymbolicLink(),'Linked pack refused');const b=fs.readFileSync(f);need(b.length===row.bytes&&sha(b)===row.sha256,'Private pack changed');const bundle=JSON.parse(b);need(bundle.slug===row.slug&&bundle.revision===row.revision&&bundle.state_ref===row.state_ref&&bundle.surface_digest===row.surface_digest,'Pack context mismatch');
  if(bundle.view_kind==='derived-public-knowledge'){graphCount++;records.push(...deriveRecords(collection,row,bundle));}
 }
 const groups=groupReferences(records);const index={format:'light.private-shared-references/1',publication_authorized:false,semantic_authority:false,index_digest:ix.index_digest,groups};const bytes=json(index);need(bytes.length<=16*1024*1024,'Reference index budget exceeded');
 const hash=sha(bytes),rel=`data/c1-references-${hash.slice(7)}.json`,out=path.join(site,rel);
 if(fs.existsSync(out)){need(!fs.lstatSync(out).isSymbolicLink()&&sha(fs.readFileSync(out))===hash,'Existing reference index changed');}else fs.writeFileSync(out,bytes,{flag:'wx'});
 const descriptor={path:rel,sha256:hash,bytes:bytes.length};cat.c1_shared_references=descriptor;
 const backup=path.join(run,'C1-catalog-before-references-'+sha(old).slice(7)+'.json');if(!fs.existsSync(backup))fs.writeFileSync(backup,old,{flag:'wx'});
 need(sha(fs.readFileSync(catPath))===sha(old),'Catalog changed during indexing');
 const tmp=catPath+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,json(cat),{flag:'wx'});fs.renameSync(tmp,catPath);}finally{fs.rmSync(tmp,{force:true});}
 try{let denied=false;try{inspectSite(site);}catch(e){denied=e.code==='SOURCE_BETA_ONLY';}need(denied,'Private publication gate not enforced');}catch(e){fs.writeFileSync(catPath,old);throw e;}
 const report={format:'light.private-shared-references-report/1',publication_authorized:false,graph_count:graphCount,accepted_entity_mappings:records.length,shared_references:groups.length,destination_occurrences:groups.reduce((n,g)=>n+g.targets.length,0),index:descriptor,example:groups.find(g=>g.targets.some(x=>x.slug==='agriculture'))||groups[0]||null};
 fs.writeFileSync(path.join(run,'C1-LIGHT-REFERENCES-REPORT.json'),json(report));return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [collection,run]=process.argv.slice(2);need(collection&&run,'Usage: node scripts/c1-light-references.mjs COLLECTION PREVIEW_RUN');console.log(JSON.stringify(buildIndex(collection,run),null,2));}
