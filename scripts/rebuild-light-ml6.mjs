#!/usr/bin/env node
// Private local preview only. No network, Git, publication or modification of source repos.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {audit} from './prepare-reviewed-localizations.mjs';
import {inspectSite} from './c4-publication-gate.mjs';
import {buildIndex} from './c1-light-references.mjs';
import {validateLocalization} from '../shared/multilingual-read.mjs';
export const LANGS=['fr','en','es','it','fi','de'];
export const PRIVATE_MODE='dik-private-local-candidates-v1';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const hash=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const bare=x=>String(x||'').replace(/^sha256:/,'');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const write=(f,b)=>fs.writeFileSync(f,b,{flag:'wx'});
const sameDigest=(a,b)=>/^[a-f0-9]{64}$/.test(bare(a))&&bare(a)===bare(b);
const labelOk=s=>typeof s==='string'&&s.trim().length>0&&s.length<=600&&!/[\x00-\x1f\x7f]/.test(s);
const inside=(a,b)=>{const rel=path.relative(a,b);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
function newOutput(out,inputs){check(!fs.existsSync(out),'Output must be new: '+out);for(const p of inputs.filter(Boolean)){const r=fs.realpathSync(p);check(!inside(r,out)&&!inside(out,r),'Output overlaps an input: '+r);}for(let p=path.dirname(out);;p=path.dirname(p)){if(fs.existsSync(p))check(!fs.lstatSync(p).isSymbolicLink()&&(process.platform==='win32'?fs.realpathSync(p).toLowerCase()===p.toLowerCase():fs.realpathSync(p)===p),'Linked output ancestor refused: '+p);if(path.dirname(p)===p)break;}}
// Strict graph/namespace match. Only observed preferred exact labels are projected;
// English fallback is stored ONLY in en and reconstructed in the private reader.
export function compileReport(report,scope,bundle,reportDigest){
 check(report&&report.publication_authorized===false&&Array.isArray(report.results)&&Array.isArray(report.locales),'Unexpected diK report contract');
 check(report.namespace_id===scope.namespace_id&&sameDigest(report.graph_sha256,scope.graph_sha256),'diK namespace or graph mismatch');
 check(LANGS.every(l=>report.locales.includes(l))&&report.locales.length===LANGS.length,'Unexpected diK locales');
 check(/^[a-f0-9]{64}$/.test(bare(report.catalog_sha256)),'Missing diK catalog digest');
 check(bundle.slug===scope.slug&&bundle.state_ref===scope.state_ref&&bundle.surface_digest===scope.surface_digest&&bundle.knowledge?.graph_path===scope.graph_path,'Light bundle scope mismatch');
 const nodes=new Set(bundle.nodes.filter(n=>n.kind==='notion'&&!n.technical_identifier&&/^KQ[1-9]\d*$/.test(n.id)).map(n=>n.id));
 const preds=new Set(bundle.edges.map(e=>e.relation).filter(id=>/^KP[1-9]\d*$/.test(id)));
 const seen=new Set(),cells=new Map(),counts=Object.fromEntries(LANGS.map(l=>[l,{exact:0,englishFallback:0,missing:0,displayOnly:0}]));
 for(const r of report.results){
   check(r.namespace_id===scope.namespace_id&&sameDigest(r.graph_sha256,scope.graph_sha256)&&sameDigest(r.catalog_sha256,report.catalog_sha256),'Mixed diK report scopes');
   const id=r.semantic_id,l=r.requested_locale;check(LANGS.includes(l)&&typeof id==='string'&&/^K[QP][1-9]\d*$/.test(id),'Invalid report identity/locale');
   const key=id+'\0'+l;check(!seen.has(key),'Duplicate diK cell');seen.add(key);
   if(!nodes.has(id)&&!preds.has(id))continue;
   if(r.display_only===true||r.status==='DISPLAY_ONLY_LABEL'){counts[l].displayOnly++;continue;}
   if(!['resolved','OBSERVED_LABEL'].includes(r.status)||!labelOk(r.term))continue;
   if(r.effective_locale!==l||r.fallback===true)continue;
   const provenance={provider:'dik',review_status:'candidate',source_refs:[reportDigest,'sha256:'+bare(report.catalog_sha256),'sha256:'+bare(scope.graph_sha256)]};
   cells.set(key,{label:r.term,provenance});
 }
 const docs={};let total=0;
 for(const l of LANGS){const entries=[],relations=[];for(const id of [...nodes,...preds]){const cell=cells.get(id+'\0'+l);if(cell){counts[l].exact++;total++;if(nodes.has(id))entries.push({node_id:id,...cell});else relations.push({relation_id:id,...cell});}else if(l!=='en'&&cells.has(id+'\0en'))counts[l].englishFallback++;else counts[l].missing++;}
   if(entries.length||relations.length||counts[l].englishFallback){const doc={format:'konstellation.multilingual-read/1.0',authority:'derived_non_authoritative',slug:scope.slug,state_ref:scope.state_ref,surface_digest:scope.surface_digest,locale:l,entries,...(relations.length?{relations}:{})};validateLocalization(doc,bundle,{reviewed:false});docs[l]=doc;}}
 return {docs,counts,total,identities:nodes.size+preds.size};
}
function replaceOnce(text,from,to){check(text.split(from).length===2,'Reader source changed; adapt private preview patch: '+from.slice(0,90));return text.replace(from,to);}
export function patchReader(source){let s=source;const rep=(a,b)=>{s=replaceOnce(s,a,b);};
 rep("const publicSourceMode=()=>state.catalog?.lexical_source==='wikidata-public-cc0-v1';",`const publicSourceMode=()=>state.catalog?.lexical_source==='wikidata-public-cc0-v1';\nconst privateMode=()=>state.catalog?.lexical_source==='${PRIVATE_MODE}'&&['127.0.0.1','localhost'].includes(location.hostname);\nconst privateStatus=()=>({fr:'Aperçu privé diK — libellés candidats non révisés. [EN] : repli anglais.',en:'Private diK preview — unreviewed candidate labels. [EN]: English fallback.',es:'Vista privada diK — términos candidatos sin revisar. [EN]: inglés.',it:'Anteprima privata diK — termini candidati non revisionati. [EN]: inglese.',fi:'Yksityinen diK-esikatselu — tarkistamattomat termiehdokkaat. [EN]: englanti.',de:'Private diK-Vorschau — ungeprüfte Begriffskandidaten. [EN]: Englisch.'}[activeUi]);\nconst fallbackLabel=(cell)=>cell?.label?(cell.englishFallback?cell.label+' [EN]':cell.label):undefined;`);
 rep('const localizedLabel=state.localized?.get(n.id)?.label;','const localizedLabel=fallbackLabel(state.localized?.get(n.id));');
 rep('const localized=state.localizedRelations?.get(relation)?.label;','const localized=fallbackLabel(state.localizedRelations?.get(relation));');
 rep('if (content !== undefined) e.textContent = String(content);',"if (content !== undefined) { e.textContent = String(content); if(String(content).includes(' [EN]'))e.style.fontStyle='italic'; }");
 rep("if(publicSourceMode())validateLocalization(doc,bundle,{publicSource:true});else validateLocalization(doc,bundle);","if(privateMode())validateLocalization(doc,bundle,{reviewed:false});else if(publicSourceMode())validateLocalization(doc,bundle,{publicSource:true});else validateLocalization(doc,bundle);");
 rep("entry.provenance.review_status==='reviewed'||(publicSourceMode()&&entry.provenance.review_status==='public_source')","entry.provenance.review_status==='reviewed'||(privateMode()&&entry.provenance.review_status==='candidate')||(publicSourceMode()&&entry.provenance.review_status==='public_source')");
 rep('const doc=await fetchLocalization(tag,desc,bundle);\n  if(generation!==displayGeneration||bundle!==state.bundle)return false;\n  state.locale=tag;state.localized=localizationMap(doc);state.localizedRelations=relationLocalizationMap(doc);return true;',`const doc=await fetchLocalization(tag,desc,bundle);
  const nodes=localizationMap(doc),relations=relationLocalizationMap(doc);
  if(privateMode()&&tag!=='en'&&currentDescriptors().en){
    const english=await fetchLocalization('en',currentDescriptors().en,bundle);
    for(const [id,cell] of localizationMap(english))if(!nodes.has(id))nodes.set(id,{...cell,englishFallback:true});
    for(const [id,cell] of relationLocalizationMap(english))if(!relations.has(id))relations.set(id,{...cell,englishFallback:true});
  }
  if(generation!==displayGeneration||bundle!==state.bundle)return false;
  state.locale=tag;state.localized=nodes;state.localizedRelations=relations;return true;`);
 // Keep originals searchable by default and avoid describing candidates as reviewed.
 rep('originalSearchOverride===null ? !searchTags().some(tag=>Object.hasOwn(currentDescriptors(),tag))', 'originalSearchOverride===null ? (privateMode()||!searchTags().some(tag=>Object.hasOwn(currentDescriptors(),tag)))');
 rep("? (publicSourceMode()?t('publicSourceOnly'):t('reviewedOnly'))", "? (privateMode()?privateStatus():publicSourceMode()?t('publicSourceOnly'):t('reviewedOnly'))");
 s=s.replaceAll("publicSourceMode()?t('publicSourceText'):t('reviewedText')", "privateMode()?privateStatus():publicSourceMode()?t('publicSourceText'):t('reviewedText')");
 rep('async function main(){',"async function main(){\n  if(!['127.0.0.1','localhost'].includes(location.hostname)){document.body.textContent='Private diK build: loopback only.';return;}");
 rep('state.catalog=catalog;',`if(catalog.lexical_source!=='${PRIVATE_MODE}'||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Private diK build: loopback only.');
    state.catalog=catalog;
    const banner=element('div','',privateStatus());banner.style.cssText='position:sticky;top:0;z-index:1000;background:#713f12;color:white;padding:8px 16px;font-weight:bold;';document.body.prepend(banner);
    $('share').hidden=true; if($('export'))$('export').hidden=true; $('offline').hidden=true;`);
 rep("const best=item.matches[0],display=state.localized?.get(node.id)?.label;","const best=item.matches[0],display=fallbackLabel(state.localized?.get(node.id));");
 rep("const title=svgElement('text',{x:500,y:439,class:'v19-title-text'});","const title=svgElement('text',{x:500,y:439,class:'v19-title-text',...(centerLabel.includes(' [EN]')?{'font-style':'italic'}:{})});");
 rep("const cap=svgElement('g',{class:'v19-title-group'});","const cap=svgElement('g',{class:'v19-title-group',...(item.label.includes(' [EN]')?{'font-style':'italic'}:{})});");
 rep("description.textContent=String(item.meta||item.relationLabel||'').slice(0,34);", "description.textContent=String(item.meta||item.relationLabel||'').slice(0,34);if(String(item.meta||item.relationLabel||'').includes(' [EN]'))description.setAttribute('font-style','italic');");
 return s;
}
function run(cmd,args,opts={}){const r=spawnSync(cmd,args,{cwd:root,stdio:'inherit',...opts});check(!r.error&&r.status===0,`Command failed (${r.error?.message||r.status}): ${cmd} ${args[0]}`);}
function projectFor(collection,projects,slug){const candidates=[path.join(collection,'kristals',slug)];if(projects){const target=new Set([slug.toLowerCase(),('Kristal-'+slug).toLowerCase()]);for(const e of fs.readdirSync(projects,{withFileTypes:true}))if(e.isDirectory()&&target.has(e.name.toLowerCase()))candidates.push(path.join(projects,e.name));}return candidates.filter(p=>fs.existsSync(path.join(p,'.kristal/v11/authoring.json')));}
function main(){const opts={};const args=process.argv.slice(2);for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];check(['--collection','--projects','--dik','--v5-db','--v6-collection','--r7-db','--out','--expected-count','--python','--slug','--reviewed-handoff','--handoff-sha256'].includes(k)&&v&&!v.startsWith('--')&&!Object.hasOwn(opts,k),'Invalid option: '+k);opts[k]=v;}
 for(const k of ['--collection','--dik','--out','--expected-count'])check(opts[k],k+' is required');check(opts['--v5-db']||opts['--v6-collection'],'Supply at least one explicit diK generation');
 const collection=fs.realpathSync(opts['--collection']),dik=fs.realpathSync(opts['--dik']),projects=opts['--projects']?fs.realpathSync(opts['--projects']):null,out=path.resolve(opts['--out']);const v5=opts['--v5-db']?fs.realpathSync(opts['--v5-db']):null,v6=opts['--v6-collection']?fs.realpathSync(opts['--v6-collection']):null,handoff=opts['--reviewed-handoff']?fs.realpathSync(opts['--reviewed-handoff']):null;check(Boolean(handoff)===Boolean(opts['--handoff-sha256']),'Reviewed handoff and digest must be supplied together');
 const r7=opts['--r7-db']?fs.realpathSync(opts['--r7-db']):null;check(!r7||v6,'R7 requires matching V6 collection');
 newOutput(out,[root,collection,dik,projects,v5,v6,handoff,r7]);check(fs.existsSync(path.join(dik,'src/dik/cli.py')),'diK source not found');check(fs.existsSync(path.join(root,'light/src/assets/logo_k.svg')),'Official logo missing; restore light/src/assets/logo_k.svg');
 const scopes=audit(collection);check(scopes.total===Number(opts['--expected-count']),'Collection count mismatch');check(!scopes.rows.some(r=>r.status==='BLOCKED'),'Collection integrity audit refused');
 const selected=scopes.rows.filter(r=>!opts['--slug']||r.slug===opts['--slug']);check(selected.length,'Unknown slug');
 fs.mkdirSync(out,{recursive:true});const rawDir=path.join(out,'private-reports');fs.mkdirSync(rawDir);write(path.join(rawDir,'collection-audit.json'),json(scopes));
 const base=path.join(out,'base-site'),site=path.join(out,'private-site');const build=['scripts/preparer-site-web-126.mjs','--collection',collection,'--out',base,'--expected-count',opts['--expected-count'],'--local-only','YES'];
 if(handoff){const target=path.join(out,'reviewed');run(process.execPath,['scripts/prepare-ml6-handoff.mjs',collection,handoff,target,opts['--handoff-sha256']]);build.push('--localizations',path.join(target,'localizations'));}
 run(process.execPath,build);check(inspectSite(base).github_pages_gate==='BLOCK_REAL_COLLECTION','Unexpected base C4 gate');
 const catalog=JSON.parse(fs.readFileSync(path.join(base,'data/catalog.json')));check(catalog.lexical_source===undefined,'Unexpected base lexical source');
 const patched=patchReader(fs.readFileSync(path.join(base,'app.js'),'utf8'));const prepared=[],summary=[];let exported=0,r7Added=0,r7Journal=null;
 const python=opts['--python']||'py',prefix=/^py(?:\.exe)?$/i.test(path.basename(python))?['-3']:[];
 const env={...process.env,PYTHONPATH:path.join(dik,'src'),PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'};
 run(python,[...prefix,'-m','dik','--version'],{env});
 for(const scope of selected){const slug=scope.slug;console.log('diK ML6: '+slug);if(scope.status!=='VERIFIED_TRANSPORT_ONLY'){summary.push({slug,status:'DOCUMENTARY_OR_NATIVE'});continue;}
   const row=catalog.entries.find(e=>e.slug===slug);check(row,'Missing base bundle');const bundle=JSON.parse(fs.readFileSync(path.join(base,row.path)));
   const candidates=projectFor(collection,projects,slug);let project=null;
   for(const p of candidates){try{const profile=JSON.parse(fs.readFileSync(path.join(p,'.kristal/v11/authoring.json')));const g=fs.realpathSync(path.resolve(p,profile.graph));if(inside(fs.realpathSync(p),g)&&sameDigest(hash(fs.readFileSync(g)),scope.graph_sha256)){project=p;break;}}catch{}}
   if(!project){summary.push({slug,status:'NO_EXACT_AUTHORING_PROJECT',candidates:candidates.length});continue;}
   const output=path.join(rawDir,slug+'.json');const command=r7?[...prefix,path.join(root,'scripts/resolve-light-r7.py'),'--kristal',project,'--r7-db',r7,'--output',output]:[...prefix,'-m','dik','dictionaries','resolve-batch','--kristal',project,'--locale',...LANGS,'--output',output];if(v5)command.push('--v5-db',v5);if(v6)command.push('--v6-collection',v6);
   const r=spawnSync(python,command,{cwd:dik,env,stdio:['ignore','ignore','inherit']});if(r.error||r.status!==0){check(!r7,'R7 resolution failed for '+slug+'; no private site produced');summary.push({slug,status:'DIK_FAILED',exitCode:r.status});continue;}
   try{const bytes=fs.readFileSync(output),report=JSON.parse(bytes),result=compileReport(report,scope,bundle,hash(bytes));if(r7){const ext=report.r7_extension;check(ext?.mapping_policy==='accepted_exact_only'&&ext.publication_authorized===false&&Number.isInteger(ext.counts?.r7_added??0)&&Number.isInteger(ext.decision_events)&&Number.isInteger(ext.latest_event_id),'Invalid R7 receipt');const j=JSON.stringify([ext.generation,ext.decision_events,ext.latest_event_id]);check(r7Journal===null||r7Journal===j,'R7 journal changed during build');r7Journal=j;r7Added+=ext.counts.r7_added??0;}prepared.push({row,bundle,...result});exported+=result.total;summary.push({slug,status:result.total?'CANDIDATE_LABELS':'NO_LABELS',...{identities:result.identities,coverage:result.counts},generation:report.operational_v5_generation,...(r7?{r7:report.r7_extension}:{}),report_sha256:hash(bytes)});}catch(e){check(!r7,'R7 report refused for '+slug+': '+e.message);summary.push({slug,status:'REPORT_REFUSED',reason:e.message});}
 }
 const reportPath=path.join(out,'ML6-REPORT.json');const report={format:'light.private-dik-preview-report/1',publication_authorized:false,base_site:base,private_site:site,selected:selected.length,exact_candidate_labels:exported,r7_requested:!!r7,r7_added_before_projection:r7Added,r7_journal:r7Journal?JSON.parse(r7Journal):null,rows:summary};write(reportPath,json(report));
 check(!r7||r7Journal!==null,'No R7 project receipt; no private site produced');
 check(exported>0,'No exact labels could be compiled. See '+reportPath+'; no private site produced.');
 fs.cpSync(base,site,{recursive:true,errorOnExist:true,force:false});
 // Preserve admitted labels in the reviewed base; combine only in the private copy.
 for(const {row,bundle,docs} of prepared){row.localizations??={};for(const [locale,doc] of Object.entries(docs)){
   const old=row.localizations[locale];if(old){const prior=JSON.parse(fs.readFileSync(path.join(base,old.path)));const merge=(a,b,k)=>[...new Map([...a,...b].map(x=>[x[k],x])).values()];doc.entries=merge(doc.entries,prior.entries,'node_id');doc.relations=merge(doc.relations||[],prior.relations||[],'relation_id');}
   validateLocalization(doc,bundle,{reviewed:false});const bytes=json(doc);check(bytes.length<=4*1024*1024,'Candidate sidecar too large');const sha=hash(bytes),rel='data/lang-'+bare(sha)+'.json';const file=path.join(site,rel);if(!fs.existsSync(file))write(file,bytes);row.localizations[locale]={path:rel,sha256:sha,bytes:bytes.length};
 }}
 catalog.lexical_source=PRIVATE_MODE;catalog.notice='PRIVATE LOCAL DIK CANDIDATES — NOT AUTHORIZED FOR PUBLICATION';fs.writeFileSync(path.join(site,'data/catalog.json'),json(catalog));fs.writeFileSync(path.join(site,'app.js'),patched);
 // The existing C4 gate must refuse this artefact even if it contains only reviewed rows.
 let refused=false;try{inspectSite(site);}catch(e){refused=e.code==='SOURCE_BETA_ONLY'||String(e.message).includes('Source-only beta');}check(refused,'Private site not refused by C4; do not serve.');
 write(path.join(site,'PRIVATE-DO-NOT-PUBLISH.txt'),'Private local candidate preview. No publication authorization.\n');
 // A scoped lexical preview retains the complete base collection, but does not
 // claim a complete transversal index. Full private builds always index.
 if(selected.length===scopes.rows.length){
   const refs=buildIndex(collection,out);
   report.shared_references={status:'INDEXED_PRIVATE',...refs};
 }else{report.shared_references={status:'SKIPPED_PARTIAL_LEXICAL_SCOPE',publication_authorized:false};}
 fs.writeFileSync(reportPath,json(report));
 console.log('ML6 report: '+reportPath);if(r7)console.log('R7 exact additions before projection: '+r7Added);console.log('Exact candidate labels: '+exported+'; Kristals with labels: '+summary.filter(r=>r.status==='CANDIDATE_LABELS').length+'/'+selected.length);for(const r of summary.filter(r=>!['CANDIDATE_LABELS','DOCUMENTARY_OR_NATIVE'].includes(r.status)))console.warn(r.slug+': '+r.status);console.log('Private local site: '+site);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
