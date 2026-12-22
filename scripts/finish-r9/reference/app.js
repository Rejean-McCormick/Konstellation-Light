import {PRIORITY_LANGUAGES,priorityLocale,searchProfile,eligibleDescriptors,uiText,uiFormat,translateShell,localizedTitle} from './ui-languages.mjs';
import {clampSatellites, graphNeighborhood, navigationPath, buildNeighborIndex, previewNeighbors, readableKnowledgeEdges, connectedEntry, secondaryRing} from './graph-core.mjs';
import {portraitFor, orbitPreview} from './profile.mjs';
import {directNeighborPages, connectedEntryPoints, graphCaptionLines, readableMapPositions, mapGeometrySafe} from './exploration-v19.mjs';
import {semanticLabel, readableNodeLabel, semanticQueryMatch, publicKristalTitle, isUnlabeledKnowledge, publicNodeKind, publicDescription, publicRelationLabel, isMachineRelationLabel, publicConceptLabel, publicReaderLabel, publicReaderDescription, isOpaqueReaderText, isNamedForReader, readerKnowledgeSummary, defaultReaderLens, readerPreferredFocus, readerDocumentGroups, readerDocumentMap, readerDocumentCategory, readerConnectedNamedFocus, readableDocumentTitle, readerMediaCategory, readerMediaGroups, isReaderMachineValue, isReaderPredicateCode} from './semantic-display.mjs';
import {validateLocalization, validateLocaleDescriptor, localizationMap, relationLocalizationMap, normalizeLocale, selectedSearchLocales, selectedDescriptors, searchMatches, loadSearchResources, MAX_SEARCH_LANGUAGES} from './multilingual-read.mjs';
import {emptyProof,validateProof,composeLocale,r6Text,formatRepresentation} from './r6-reader.mjs';
import {isRepresentation} from './r6-policy.mjs';
// Konstellation Light: same-origin, dependency-free reader of build-verified derived bundles.
// All untrusted labels are inserted with textContent; no semantic authority is inferred.
// A candidate translation is a presentation only. Bind every text to the exact source
// document digest and exact original string. Never mutate a bundle or its canonical graph.
function projectCandidateReading(reading, locale, sidecar, packSha, slug){
 if(!reading?.documents?.length || !priorityLocale(locale) || sidecar?.format!=='light.private-document-translation/1' || sidecar.locale!==locale || sidecar.slug!==slug || sidecar.pack_sha256!==packSha || !/^sha256:[a-f0-9]{64}$/.test(packSha) || sidecar.publication_authorized!==false || sidecar.semantic_authority!==false || sidecar.review_status!=='candidate' || !Array.isArray(sidecar.documents) || sidecar.documents.length>reading.documents.length) return null;
 const byPath=new Map();
 for(const d of sidecar.documents){
   if(!d || typeof d.path!=='string' || byPath.has(d.path) || !Array.isArray(d.strings) || d.strings.length>100) return null;
   const source=reading.documents.find(x=>x.path===d.path);
   if(!source || source.sha256!==d.sha256 || !/^sha256:[a-f0-9]{64}$/.test(d.sha256))return null;
   const required=new Set([source.title,source.excerpt,...source.sections.map(x=>x.title),...(source.path===reading.overview_path?[reading.intro,...reading.topics.flatMap(x=>[x.title,x.detail,x.section])]:[])].filter(Boolean));
   const map=new Map();
   for(const item of d.strings){if(!item || typeof item.original!=='string' || !required.has(item.original) || map.has(item.original) || typeof item.translation!=='string' || !item.translation.trim() || item.translation.length>4000)return null;map.set(item.original,item.translation);}
   if(map.size!==required.size)return null;
   byPath.set(d.path,map);
 }
 if(!byPath.size)return null;
 const overview=byPath.get(reading.overview_path),convert=(map,value)=>map?.get(value)??value;
 return {...reading,c1Candidate:true,c1TranslatedDocuments:byPath.size,intro:convert(overview,reading.intro),topics:reading.topics.map(x=>({...x,title:convert(overview,x.title),detail:convert(overview,x.detail),section:convert(overview,x.section),c1Candidate:Boolean(overview)})),documents:reading.documents.map(d=>{const m=byPath.get(d.path);return m?{...d,c1Candidate:true,title:convert(m,d.title),excerpt:convert(m,d.excerpt),sections:d.sections.map(x=>({...x,title:convert(m,x.title)}))}:d;}),c1OverviewCandidate:Boolean(overview)};
}

const $ = (id) => document.getElementById(id);
const element = (tag, className, content) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (content !== undefined) { e.textContent = String(content); if(String(content).includes(' [EN]'))e.style.fontStyle='italic'; }
  return e;
};
const svgElement = (tag, attributes = {}) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) e.setAttribute(name, String(value));
  return e;
};
const short = (s, n = 34) => String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s);
// Human-readable labels are ONLY a rendering function; node IDs and predicates are unchanged.
const publicSourceMode=()=>state.catalog?.lexical_source==='wikidata-public-cc0-v1';
const privateMode=()=>state.catalog?.lexical_source==='dik-private-local-candidates-v1'&&state.catalog?.federated_private===true&&state.catalog?.publication_authorized===false&&['127.0.0.1','localhost'].includes(location.hostname);
const isKnowledge = () => state.bundle?.view_kind === 'derived-public-knowledge';
const isReferenceOrMachineValue=n=>Boolean(readerMediaCategory(n)||isReaderMachineValue(n));
const r4NodeOk=x=>typeof x==='string'&&x.trim()&&!isOpaqueReaderText(x);
const r4RelationOk=x=>r4NodeOk(x)&&!isMachineRelationLabel(x)&&!isReaderPredicateCode(x);
const fallbackLabel=cell=>r4NodeOk(cell?.label)?cell.label+(cell.englishFallback?' [EN]':''):null;
const originalLabel=n=>n?.label&&!isUnlabeledKnowledge(n)&&!isOpaqueReaderText(n.label)?n.label:null;
const r6T=k=>r6Text(activeUi,k);
const r6Record=id=>state.r6Proof?.get(id);
const r6RepresentedNode=n=>Boolean(n?.kind==='notion'&&!n.technical_identifier&&isRepresentation(r6Record(n.id))&&(r6Record(n.id).mode==='STRUCTURED'||(!fallbackLabel(state.localized?.get(n.id))&&!originalLabel(n))));
const r6IsNamed=(n,options)=>!r6RepresentedNode(n)&&isNamedForReader(n,options);
function r6Summary(nodes,edges,options={}){
 const base=readerKnowledgeSummary(nodes,edges,options);
 const eligible=nodes.filter(n=>!n.technical_identifier);
 const named=eligible.filter(n=>r6IsNamed(n,{localizedLabel:options.localized?.get(n.id)?.label,requireReviewed:options.requireReviewed}));
 const represented=eligible.filter(r6RepresentedNode);
 return {...base,named:named.length,unnamed:eligible.length-named.length-represented.length,represented:represented.length};
}
const displayNode = n => {
  if(state.bundle?.view_kind==='derived-hosting-navigation')return displayDocumentTitle(n);
  if(!isKnowledge())return publicReaderLabel(n,{localizedLabel:fallbackLabel(state.localized?.get(n.id)),viewKind:state.bundle?.view_kind});
  if(n.technical_identifier)return t('repairExternalRef');
  if(isReferenceOrMachineValue(n))return t('repairTechnicalValue');
  // Literal values are not a lexical translation. Preserve the declared value.
  if(n.kind==='valeur')return n.label;
  const typed=r6Record(n.id);
  if(typed?.mode==='STRUCTURED')return formatRepresentation(typed,activeUi,state.locale,state.nodeOrdinal?.get(n.id),originalLabel(n));
  const localized=fallbackLabel(state.localized?.get(n.id));
  if(localized)return localized;
  const original=originalLabel(n);
  if(original)return original+(state.locale?' · '+t('repairOriginalTag'):'');
  const representation=formatRepresentation(typed,activeUi,state.locale,state.nodeOrdinal?.get(n.id));
  if(representation)return representation;
  return r6T('noLabel')+' · #'+(state.nodeOrdinal?.get(n.id)||0);
};
const R3_DOCUMENTS={"fr":{"path":"data/c1-documents-f6f3eb72eda248a624b7ed6b60d9bfc89874c69f063d3e2be935aaf64bd4c161.json","sha256":"sha256:f6f3eb72eda248a624b7ed6b60d9bfc89874c69f063d3e2be935aaf64bd4c161","bytes":16101,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"},"en":{"path":"data/c1-documents-a5a45f885d5eb17b49614f26d08863b30e713101c714ca4917439c97b025de1c.json","sha256":"sha256:a5a45f885d5eb17b49614f26d08863b30e713101c714ca4917439c97b025de1c","bytes":15703,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"},"es":{"path":"data/c1-documents-e098febb2d13354b414464ad69616f37c12674abd8560f59c146685fc42d8ce4.json","sha256":"sha256:e098febb2d13354b414464ad69616f37c12674abd8560f59c146685fc42d8ce4","bytes":16127,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"},"it":{"path":"data/c1-documents-5bbef86c10131f434d7a1c6e2e2caf9fcd9bb2a2fb7b430cfd5818461dc9d139.json","sha256":"sha256:5bbef86c10131f434d7a1c6e2e2caf9fcd9bb2a2fb7b430cfd5818461dc9d139","bytes":16002,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"},"fi":{"path":"data/c1-documents-bdf005d410fa85474dd95b8c8ac848ae6080907e8075092889a8a71704a20a02.json","sha256":"sha256:bdf005d410fa85474dd95b8c8ac848ae6080907e8075092889a8a71704a20a02","bytes":16048,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"},"de":{"path":"data/c1-documents-083ebe0ba99946123ddd6eb9626c7643facfa2098dbd9967b9654b9e08e13f7d.json","sha256":"sha256:083ebe0ba99946123ddd6eb9626c7643facfa2098dbd9967b9654b9e08e13f7d","bytes":16108,"pack_sha256":"sha256:a4d841f0b744aac48236023e203806cf153f93f267e45f7120dfbab6ba47f099"}};
const r3DocumentScope=(slug)=>slug==='accounting'&&privateMode();
async function r3DocumentReading(row,bundle,locale){
 if(!r3DocumentScope(bundle.slug)||!locale)return null;
 const d=R3_DOCUMENTS[locale];
 if(!d||d.pack_sha256!==row.sha256||!/^data\/c1-documents-[a-f0-9]{64}\.json$/.test(d.path)||d.path!=='data/c1-documents-'+d.sha256.slice(7)+'.json')return null;
 const res=await fetch('./'+d.path,{cache:'no-store'});
 if(!res.ok)throw Error('Document variant unavailable');
 const bytes=await res.arrayBuffer();
 if(bytes.byteLength!==d.bytes||'sha256:'+await sha256(bytes)!==d.sha256)throw Error('Document variant integrity');
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const projected=projectCandidateReading(bundle.reading,locale,doc,row.sha256,bundle.slug);
 if(!projected||projected.c1TranslatedDocuments!==16)throw Error('Document variant refused');
 return projected;
}
const activeReading = () => !state.documentOriginal && state.documentTranslation ? state.documentTranslation : state.bundle?.reading;
const documentReading = n => activeReading()?.documents?.find(d=>n?.kind==='hosted_file' && d.path===n.label) || null;
const docCategoryLabel=key=>t(({presentation:'docPresentation',documentation:'docDocumentation',tests:'docTests',data:'docData',other:'docOther'})[key]||'docOther');
// Presentation only: suppress the current Kristal's redundant terminal name.
// Never change a document, path, heading anchor or identity in the bundle.
const compactDocumentTitle = (title,slug) => {
  const raw=String(title??'');
  const match=/^(.+?)\s+[—–-]\s+Kristal[- ]([A-Za-z0-9_ -]+)\s*$/iu.exec(raw);
  const key=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return match && key(slug) && key(match[2])===key(slug) && match[1].trim() ? match[1].trim() : raw;
};
const documentTitleKey = s => String(s).normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const documentDisplayTitles = (reading,slug,original=false) => {
  const rows=(reading?.documents||[]).map(d=>({path:d.path,title:original?d.title:compactDocumentTitle(d.title,slug)}));
  const counts=new Map();
  for(const row of rows){const key=documentTitleKey(row.title);counts.set(key,(counts.get(key)||0)+1);}
  return new Map(rows.map(row=>[row.path,counts.get(documentTitleKey(row.title))>1?`${row.title} · ${row.path}`:row.title]));
};
const presentDocumentTitle = d => documentDisplayTitles(activeReading(),state.bundle?.slug,Boolean(state.documentOriginal)).get(d.path)??d.title;
const displayDocumentTitle = n => {
  if(n?.kind==='hosted_state')return t('collectionDocs');
  const found=documentReading(n);if(found?.title)return presentDocumentTitle(found);
  // File paths and declared artifact identifiers are factual source names, not translations.
  // Never replace a known name with an ordinal or infer a title from its contents.
  if((n?.kind==='hosted_file'||n?.kind==='logical_artifact') && typeof n.label==='string' && n.label.trim())return n.label;
  return `${docCategoryLabel(readerDocumentCategory(n))} · ${t('docSingular')} ${state.nodeOrdinal?.get(n.id)||1}`;
};
const displayDescription = n => {
  const localized=state.localized?.get(n.id);
  // Never pivot a definition or phrase; an English fallback carries only a label.
  if(localized?.definition&&!localized.englishFallback)return publicReaderDescription(localized.definition);
  if(isKnowledge())return ''; // canonical projection boilerplate is not a definition
  return state.locale?'':publicReaderDescription(n.description);
};
const isUnnamedForVisitor=n=>Boolean(n&&n.kind==='notion'&&!n.technical_identifier&&!r6RepresentedNode(n)&&!fallbackLabel(state.localized?.get(n.id))&&!originalLabel(n));
const displayRelation = relation => {
  if(state.bundle?.view_kind==='derived-hosting-navigation')return t(({has_member:'docIncludes',lists_file:'docContains'})[relation]||'docCollectionLink');
  const localized=state.localizedRelations?.get(relation);
  if(r4RelationOk(localized?.label)||localized?.r6Exception===true)return fallbackLabel(localized);
  // The canonical projection lost language metadata; never claim its original string is a translation.
  const raw=isKnowledge()?state.bundle.relation_labels?.[relation]:null;
  if(r4RelationOk(raw))return raw+(state.locale?' · '+t('repairOriginalTag'):'');
  const representation=formatRepresentation(r6Record(relation),activeUi,state.locale,null);
  return representation||t('declaredLink');
};
const state = { catalog: null, bundle: null, selection: null, query: '', lens: 'constellation', slug: null, revision: null, embed: false, page: 0, satellites:8, history: [], portraitId: null, showUnnamed:false, autoFocus:false, autoLens:true, docCategory:null, neighborPage:0, overviewOpen:true, readingId:null, locale:null, localized:null, localizedRelations:null, localeCache:new Map(), nodeOrdinal:new Map() };
// Search preferences are independent of the display localization.
const ML_PREF_KEY='konstellation-light-search-locales-v1';
const UI_PREF_KEY='konstellation-light-ui-language-v1';
let savedUi=null;try{savedUi=localStorage.getItem(UI_PREF_KEY);}catch{}
// Browser language is a presentation preference, not a knowledge locale admission.
function supportedUiLocale(value, allowed) {
  if (typeof value !== 'string') return null;
  const tag=value.trim().toLowerCase();
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/.test(tag)) return null;
  return allowed.includes(tag) ? tag : allowed.includes(tag.split('-')[0]) ? tag.split('-')[0] : null;
}
function resolveBrowserUi(requested, saved, browserLanguages, browserLanguage, allowed) {
  const preferences=[requested,saved,...(Array.isArray(browserLanguages)?browserLanguages:[]),browserLanguage];
  for(const value of preferences) { const locale=supportedUiLocale(value,allowed); if(locale) return locale; }
  return 'en';
}
const activeUi=resolveBrowserUi(new URLSearchParams(location.search).get('ui'),savedUi,navigator.languages,navigator.language,PRIORITY_LANGUAGES);
document.documentElement.lang=activeUi;
const uiLocale=()=>activeUi;
const t=key=>uiText(activeUi,key);
const fmt=(key,values)=>uiFormat(activeUi,key,values);
const displayKristalTitle=(slug,original)=>localizedTitle(activeUi,slug,original,publicKristalTitle(slug,original));
translateShell(document,activeUi);
$('ui-language-note').hidden=false;
$('ui-language').setAttribute('aria-label',t('ui'));
document.querySelector('.brand-logo').alt=t('logoAlt');
fillSelect($('ui-language'),PRIORITY_LANGUAGES.map(tag=>[tag,new Intl.DisplayNames([tag],{type:'language'}).of(tag)]),activeUi);
for(const option of $('ui-language').options)option.lang=option.value;
let searchExtras=[];
try{const saved=JSON.parse(localStorage.getItem(ML_PREF_KEY)||'[]');if(Array.isArray(saved))searchExtras=searchProfile(uiLocale(),saved).filter(x=>![uiLocale(),'en'].includes(x));}catch{}
let originalSearchOverride=null, searchGeneration=0, searchController=null, choiceGeneration=0, displayGeneration=0;
let searchState={pending:false,results:[],failures:[]};
const localeName=tag=>{try{return new Intl.DisplayNames([tag],{type:'language'}).of(tag)||tag;}catch{return tag;}};
const searchTags=()=>searchProfile(uiLocale(),searchExtras);
const saveSearchExtras=()=>{try{localStorage.setItem(ML_PREF_KEY,JSON.stringify(searchExtras));}catch{}};
function cancelSearch(){searchGeneration++;searchController?.abort();searchController=null;searchState={pending:false,results:[],failures:[]};}
function currentDescriptors(){return state.bundle?eligibleDescriptors(lookup(state.slug,state.revision)?.localizations||{}):{};}
function sourceSearchEnabled(){return originalSearchOverride===null ? (privateMode()||!searchTags().some(tag=>Object.hasOwn(currentDescriptors(),tag))) : originalSearchOverride===true;}
function renderSearchControls(){
  const desc=currentDescriptors(),active=searchTags(),available=Object.keys(desc).map(normalizeLocale).filter(Boolean);
  const missing=active.filter(tag=>!available.includes(tag));
  $('search-language-summary').textContent=`${t('searchLang')} · ${active.map(localeName).join(' + ')}${sourceSearchEnabled()?' + '+t('originalShort'):''}`;
  $('search-language-defaults').textContent=`${t('defaults')} : ${searchProfile(uiLocale()).map(localeName).join(' + ')}.`;
  const add=$('search-language-add');
  fillSelect(add,[['','—'],...[...new Set(available)].filter(tag=>!active.includes(tag)).sort().map(tag=>[tag,`${localeName(tag)} (${tag})`])],'');
  add.disabled=active.length>=PRIORITY_LANGUAGES.length||add.options.length===1;
  const chips=$('search-language-extras');chips.replaceChildren();
  for(const tag of searchExtras){const button=element('button','button ghost',`${localeName(tag)} (${tag}) ×`);button.type='button';button.setAttribute('aria-label',`${t('remove')} ${localeName(tag)}`);button.addEventListener('click',()=>{searchExtras=searchExtras.filter(x=>x!==tag);saveSearchExtras();state.page=0;refreshSearch();});chips.append(button);}
  $('search-original').checked=sourceSearchEnabled();
  const failures=searchState.failures.map(x=>x.locale);
  $('search-language-status').textContent=[Object.keys(desc).length===0?(sourceSearchEnabled()?t('noReviewed'):t('noResource')):t('selectedOnly'),missing.length?`${t('missing')} : ${missing.join(', ')}.`:'',failures.length?`${t('refused')} : ${failures.join(', ')}.`:''].filter(Boolean).join(' ');
}
function originalRows(bundle){
  return bundle.nodes.filter(n=>!n.technical_identifier&&!(isKnowledge()&&isReferenceOrMachineValue(n))&&n.kind!=='hosted_state').map(n=>{
    const doc=bundle.reading?.documents?.find(d=>n?.kind==='hosted_file'&&d.path===n.label);
    const label=bundle.view_kind==='derived-hosting-navigation'?(doc?.title||n.label):r6IsNamed(n)?n.label:'';
    return {node_id:n.id,locale:null,label,definition:[bundle.view_kind==='derived-hosting-navigation'?n.label:publicReaderDescription(n.description),doc?.excerpt,doc?.sections?.map(s=>s.title).join(' '),bundle.view_kind==='derived-hosting-navigation'?readerDocumentCategory(n):'',bundle.view_kind==='derived-semantic-preview'?(n.aliases||[]).join(' '):''].filter(Boolean).join(' ')};
  });
}
async function refreshSearch(){
  cancelSearch();
  if(!state.bundle)return;
  const generation=searchGeneration,bundle=state.bundle,query=state.query.trim();
  renderSearchControls();
  if(!query){render();urlState();return;}
  const controller=new AbortController();searchController=controller;
  searchState.pending=true;render();urlState();
  const rows=sourceSearchEnabled()?originalRows(bundle):[];
  const allowed=new Set(bundle.nodes.filter(n=>!n.technical_identifier&&n.kind!=='hosted_state'&&!(isKnowledge()&&isReferenceOrMachineValue(n))).map(n=>n.id));
  let loaded;
  try{loaded=await loadSearchResources(searchTags(),currentDescriptors(),r=>fetchLocalization(r.tag,r.descriptor,bundle,controller.signal),{signal:controller.signal});}
  catch(e){if(generation!==searchGeneration||bundle!==state.bundle)return;searchState={pending:false,results:[],failures:[{locale:'catalogue',error:e.message}]};renderSearchControls();render();return;}
  if(generation!==searchGeneration||bundle!==state.bundle||loaded.aborted)return;
  for(const resource of loaded.resources)for(const entry of resource.doc.entries){
    if(allowed.has(entry.node_id)&&(entry.provenance.review_status==='reviewed'||(privateMode()&&entry.provenance.review_status==='candidate')||(publicSourceMode()&&entry.provenance.review_status==='public_source')))rows.push({node_id:entry.node_id,locale:resource.locale,label:entry.label&&!isOpaqueReaderText(entry.label)?entry.label:'',definition:publicReaderDescription(entry.definition),aliases:entry.aliases||[]});
  }
  searchState={pending:false,results:searchMatches(query,rows,{uiLocale:uiLocale()}),failures:loaded.failures};
  renderSearchControls();render();urlState();
}
function drawMultilingualResults(target){
  if(searchState.pending){target.append(element('p','loading',t('searching')));return;}
  const results=searchState.results;
  if(!results.length){target.append(element('p','empty',t('noResults')));return;}
  const byId=new Map(state.bundle.nodes.map(n=>[n.id,n]));
  const list=element('div','ml-search-results');
  for(const item of results.slice(0,(state.page+1)*60)){
    const node=byId.get(item.node_id);if(!node)continue;
    const best=item.matches[0],display=fallbackLabel(state.localized?.get(node.id));
    const title=state.bundle.view_kind==='derived-hosting-navigation'?displayDocumentTitle(node):display||displayNode(node);
    const btn=element('button','record',undefined);btn.type='button';btn.dataset.sourceNodeId=node.id;
    const body=element('main');body.append(element('strong','',title));
    for(const m of item.matches){body.append(element('small','ml-result-match',`${m.locale?localeName(m.locale)+' ('+m.locale+')':t('originalShort')} · ${m.label||short(m.definition,140)}`));}
    btn.append(body);btn.addEventListener('click',()=>{state.query='';$('search').value='';cancelSearch();state.lens='constellation';state.autoLens=false;focusOn(node.id);});list.append(btn);
  }
  target.append(list);
  if(results.length>(state.page+1)*60){const more=element('button','button ghost',t('more'));more.type='button';more.addEventListener('click',()=>{state.page++;render();});target.append(more);}
}
let toastTimeout;
let portraitOpener = null;
function notify(message) { const t = $('toast'); t.textContent = message; t.hidden = false; clearTimeout(toastTimeout); toastTimeout = setTimeout(() => t.hidden = true, 3300); }
function urlState() {
  const p = new URLSearchParams(location.search);
  p.set('ui',activeUi);
  p.set('k', state.slug || ''); p.set('r', state.revision || ''); p.set('lens', state.lens); p.set('n', String(state.satellites));
  if (state.selection) p.set('focus', state.selection); else p.delete('focus');
  if (state.query) p.set('q', state.query); else p.delete('q');
  if (state.readingId) p.set('lecture',state.readingId); else p.delete('lecture');
  if (state.showUnnamed) p.set('ids','1'); else p.delete('ids');
  if (state.neighborPage) p.set('pg',String(state.neighborPage)); else p.delete('pg');
  if(state.bundle?.view_kind==='derived-hosting-navigation' && state.docCategory)p.set('cat',state.docCategory);
  else p.delete('cat');
  if(state.requestedLocale==='auto')p.delete('lang');else p.set('lang',state.requestedLocale||'original');
  if (state.embed) p.set('embed', '1'); else p.delete('embed');
  history.replaceState(null, '', `${location.pathname}?${p.toString()}${location.hash}`);
  const full = new URL(location.href); full.searchParams.delete('embed');
  $('open-full').href = full.toString();
}
function existingRevisions(slug) { return state.catalog.entries.filter(x => x.slug === slug); }
function lookup(slug, rev) { return state.catalog.entries.find(x => x.slug === slug && x.revision === rev); }
async function sha256(bytes) {
  if (!globalThis.crypto?.subtle) throw Error('WebCrypto requis (HTTPS ou localhost).');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function loadPack(entry) {
  if (!/^data\/pack-[a-f0-9]{64}\.json$/.test(entry.path) || !/^sha256:[a-f0-9]{64}$/.test(entry.sha256)) throw Error('Chemin ou empreinte de bundle invalide.');
  let response;
  // Read on localhost without relying on previous offline service-worker caches.
  // Retry only transport failures, never integrity/format failures.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetch(`./${entry.path}${attempt ? '?retry=1' : ''}`, { cache: 'no-store' });
      break;
    } catch (error) {
      if (attempt === 1) throw Error('Connexion au serveur local interrompue. Relancer Konstellation Light et actualiser la page (Ctrl + Maj + R).');
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  if (!response.ok) throw Error(`Bundle indisponible : HTTP ${response.status}. Relancer « Explorer mes Kristals publics » pour reconstruire le site local.`);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 8 * 1024 * 1024 || bytes.byteLength !== entry.bytes) throw Error('Taille du bundle incorrecte.');
  if (`sha256:${await sha256(bytes)}` !== entry.sha256) throw Error('Échec de contrôle SHA-256 du bundle.');
  const obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (obj.format !== 'konstellation.light-navigation/1.0' || obj.semantic_authority !== false ||
      !['derived-hosting-navigation','derived-semantic-preview','derived-public-knowledge'].includes(obj.view_kind) || obj.slug !== entry.slug || obj.revision !== entry.revision ||
      obj.surface_digest !== entry.surface_digest || !Array.isArray(obj.nodes) || !Array.isArray(obj.edges) ||
      obj.nodes.length > 12000 || obj.edges.length > 12000) throw Error('Format ou identité du bundle non conforme.');
  const semantic = obj.view_kind === 'derived-semantic-preview';
  const knowledge = obj.view_kind === 'derived-public-knowledge';
  if (semantic && (entry.mode !== 'semantic_preview' || obj.revision !== 'candidate-local' || obj.state_ref !== 'local-curated-not-a-v10-publication')) throw Error('Prévisualisation non autorisée.');
  if (!semantic && entry.mode === 'semantic_preview') throw Error('Mode du catalogue incohérent.');
  const semanticKinds = new Set(['notion','societe','role','tache','ressource','territoire','periode','evenement','source','cours','competence','pratique','institution','person','personne','human','place','location','lieu','city','country','region']);
  const ids = new Set();
  for (const n of obj.nodes) {
    if (typeof n.id !== 'string' || n.id.length > 300 || ids.has(n.id) || typeof n.label !== 'string' ||
        n.label.length > 600 || !(semantic ? semanticKinds.has(n.kind) : knowledge ? ['notion','valeur'].includes(n.kind) : ['hosted_state','logical_artifact','hosted_file'].includes(n.kind))) throw Error('Nœud du bundle invalide.');
    if (semantic && n.portrait !== undefined && !/^\.\/images\/[a-f0-9]{64}\.(?:png|jpe?g|webp|gif)$/.test(n.portrait)) throw Error('Image de fiche non conforme.');
    if (knowledge && (n.technical_identifier !== undefined && n.technical_identifier !== true ||
        n.property_code !== undefined && (!n.technical_identifier || !/^P[1-9]\d{0,8}$/.test(n.property_code))))
      throw Error('Marquage d’identifiant externe invalide.');
    ids.add(n.id);
  }
  for (const e of obj.edges) {
    if (!ids.has(e.from) || !ids.has(e.to) || !(semantic || knowledge ? /^[a-z0-9][a-z0-9._:-]{0,179}$/i.test(e.relation) : ['lists_file','has_member'].includes(e.relation))) throw Error('Relation dérivée invalide.');
  }
  if (knowledge) {
    const k=obj.knowledge, labels=obj.relation_labels;
    if (!k || typeof k!=='object' || !/^canon\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.json$/.test(k.graph_path) ||
        !Number.isSafeInteger(k.declared_assertions) || k.declared_assertions<obj.edges.length ||
        k.displayed_assertions!==obj.edges.length || !Number.isSafeInteger(k.omitted_assertions) ||
        k.omitted_assertions+k.displayed_assertions!==k.declared_assertions ||
        !Array.isArray(k.dictionaries) || k.dictionaries.length>250 ||
        !k.dictionaries.every(x=>/^canon\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:json|jsonl)$/.test(x)) ||
        !labels || typeof labels!=='object' || Array.isArray(labels) ||
        Object.entries(labels).length>5000 || !Object.entries(labels).every(([id,label])=>/^[a-z0-9][a-z0-9._:-]{0,179}$/i.test(id)&&typeof label==='string'&&label.length<=600))
      throw Error('Projection canonique v11 invalide.');
    for (const e of obj.edges) if (typeof e.assertion_id!=='string'||e.assertion_id.length>180||
        !Array.isArray(e.source_refs)||e.source_refs.length>80||
        !e.source_refs.every(x=>typeof x==='string'&&x.length>0&&x.length<=180))
      throw Error('Provenance de la relation invalide.');
  }
  if (obj.reading !== undefined) {
    const r=obj.reading;
    const safePath=p=>typeof p==='string' && p.length<=240 &&
      /^(?:README\.md|AI_START_HERE\.md|docs\/(?:[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+\.md|ai\/(?:CONTEXT|QUESTIONS|GLOSSARY)\.md)$/.test(p);
    const safeString=(value,max)=>typeof value==='string'&&value.length<=max;
    const sourceDigest=s=>typeof s==='string'&&/^sha256:[a-f0-9]{64}$/.test(s);
    if (!r || r.format!=='konstellation.light-reading/1.0' ||
        r.status!=='source-public-documents-unqualified'||r.semantic_assertions_created!==0||
        !safeString(r.intro,420)||!Array.isArray(r.topics)||r.topics.length>10||
        !Array.isArray(r.documents)||r.documents.length>48||
        !Number.isSafeInteger(r.scanned_files)||r.scanned_files!==r.documents.length||
        !(r.overview_path===null||safePath(r.overview_path)) ||
        !r.documents.every(d=>safePath(d.path)&&sourceDigest(d.sha256)&&safeString(d.title,150)&&
          safeString(d.excerpt,320)&&Array.isArray(d.sections)&&d.sections.length<=8&&
          d.sections.every(s=>safeString(s.title,110)&&Number.isInteger(s.line)&&s.line>0)&&
          Array.isArray(d.topics)&&d.topics.length<=10&&
          d.topics.every(t=>safeString(t.title,95)&&safeString(t.detail,210)&&safeString(t.section,90)&&Number.isInteger(t.line)&&t.line>0))||
        !r.topics.every(t=>safeString(t.title,95)&&safeString(t.detail,210)&&safeString(t.section,90)&&Number.isInteger(t.line)&&t.line>0) ||
        (r.overview_path!==null&&!r.documents.some(d=>d.path===r.overview_path)))
      throw Error('Projection documentaire non conforme.');
  }
  if (obj.guided_reading !== undefined) {
    const g=obj.guided_reading;
    const docs=obj.reading?.documents||[];
    const sourceDoc=docs.find(d=>d.path==='README.md');
    if(!g || g.format!=='konstellation.light-guided-reading/1.0' ||
       g.status!=='verbatim-source-unqualified' || g.semantic_assertions_created!==0 ||
       g.source_commit!==obj.source?.commit || !Array.isArray(g.passages) ||
       g.passages.length<1 || g.passages.length>8 || !sourceDoc ||
       !g.passages.every(x=>/^lecture-scene-(?:0[1-9]|1[0-9]|20)$/.test(x.id) &&
         x.id===`lecture-scene-${String(x.scene).padStart(2,'0')}` &&
         Number.isInteger(x.scene) && x.scene>0 && x.scene<=20 &&
         typeof x.title==='string' && x.title.length>0 && x.title.length<=130 &&
         typeof x.text==='string' && x.text.length>0 && x.text.length<=500 &&
         (x.explanation===undefined || typeof x.explanation==='string' && x.explanation.length<=240) &&
         (x.related===undefined || Array.isArray(x.related) && x.related.length<=5 &&
           x.related.every(part=>Number.isInteger(part.line) && part.line>0 && part.line<2000 &&
             typeof part.text==='string' && part.text.length>0 && part.text.length<=240)) &&
         x.source_path==='README.md' && Number.isInteger(x.line) && x.line>0 && x.line<2000 &&
         x.sha256===sourceDoc.sha256) ||
       new Set(g.passages.map(x=>x.id)).size!==g.passages.length)
      throw Error('Citations guidées non conformes ou sources incohérentes.');
  }
  if (obj.discovery !== undefined) {
    const d=obj.discovery;
    const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
    const allowed=new Set(['format','authority','provenance','freshness','classification','organization','native_kind','reader_profile','access_pattern','size_class','tracked_local_bytes','measurement_completeness']);
    const text=x=>typeof x==='string'&&x.length>0&&x.length<=120&&!/[\x00-\x1f\x7f]/.test(x);
    if (!d || typeof d!=='object' || Array.isArray(d) || !Object.keys(d).every(k=>allowed.has(k)) ||
        d.format!=='konstellation.light-discovery-projection/1.0'||d.authority!=='noncanonical_advisory_only'||
        d.provenance!=='verified_v10_transport'||d.freshness!=='not_independently_verified'||
        !d.classification||typeof d.classification!=='object'||Array.isArray(d.classification)||
        !text(d.organization)||!(d.native_kind===null||text(d.native_kind))||!text(d.reader_profile)||!text(d.access_pattern)||
        !['tiny','small','medium','large','massive'].includes(d.size_class)||
        !Number.isSafeInteger(d.tracked_local_bytes)||d.tracked_local_bytes<0||
        !['partial','measured_referenced_local_files'].includes(d.measurement_completeness)||
        !Object.entries(d.classification).every(([k,v])=>['arketype_version','primary_archetype','supporting_archetypes','primary_usage','usage_slug','usage_family','domain'].includes(k)&&
          (k==='supporting_archetypes'?Array.isArray(v)&&v.length<=20&&v.every(x=>text(x)&&/^ARK-[0-9]{2,}$/.test(x)):
           text(v) && (k==='primary_archetype'?/^ARK-[0-9]{2,}$/.test(v):k==='primary_usage'?/^PRF-[0-9]{2,}$/.test(v):true))))
      throw Error('Métadonnées Discovery invalides.');
    if (!/^kristal\.reader\/[a-z0-9][a-z0-9-]{0,100}$/.test(d.reader_profile)||!own(d,'classification')) throw Error('Profil Discovery invalide.');
  }
  return obj;
}
function fillSelect(select, options, selected) {
  select.replaceChildren();
  for (const [value, label] of options) { const opt = element('option', '', label); opt.value = value; select.append(opt); }
  select.value = selected;
}
async function fetchLocalization(tag,desc,bundle,signal){
  if(!desc)throw Error('Traduction non disponible dans cette version.');
  validateLocaleDescriptor(tag,desc);
  const key=desc.sha256;
  let doc=state.localeCache.get(key);
  if(!doc){
    const res=await fetch(`./${desc.path}`,{cache:'no-store',signal});
    if(!res.ok)throw Error('Fichier de langue indisponible.');
    const bytes=await res.arrayBuffer();
    if(bytes.byteLength!==desc.bytes||`sha256:${await sha256(bytes)}`!==desc.sha256)throw Error('Intégrité du fichier de langue invalide.');
    doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }
  if(privateMode())validateLocalization(doc,bundle,{reviewed:false});else if(publicSourceMode())validateLocalization(doc,bundle,{publicSource:true});else validateLocalization(doc,bundle);
  if(doc.locale!==tag)throw Error('Langue du fichier incompatible.');
  if(signal?.aborted)throw Error('Recherche annulée.');
  state.localeCache.delete(key);state.localeCache.set(key,doc);
  // Bound memory independently of the total number of catalog languages.
  while(state.localeCache.size>20)state.localeCache.delete(state.localeCache.keys().next().value);
  return doc;
}
async function fetchR6Proof(tag,bundle){
 if(bundle?.view_kind!=='derived-public-knowledge')return emptyProof();
 const d=lookup(bundle.slug,bundle.revision)?.r6_proofs?.[tag];
 if(!d||!/^sha256:[a-f0-9]{64}$/.test(d.sha256)||d.path!=='data/r6-proof-'+d.sha256.slice(7)+'.json'||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>32*1024*1024)throw Error('R6 proof descriptor refused');
 const res=await fetch('./'+d.path,{cache:'no-store'});
 if(!res.ok)throw Error('R6 proof unavailable');
 const bytes=await res.arrayBuffer();
 if(bytes.byteLength!==d.bytes||'sha256:'+await sha256(bytes)!==d.sha256)throw Error('R6 proof integrity');
 return validateProof(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),bundle,tag,d);
}
async function loadLocalization(tag) {
  const generation=++displayGeneration,bundle=state.bundle;
  if(!tag){state.locale=null;state.localized=null;state.localizedRelations=null;state.r6Proof=null;state.r6EffectiveRelations=null;state.r6EffectiveNodes=null;return true;}
  if(!priorityLocale(tag))throw Error('Locale outside operational profile');
  const desc=currentDescriptors()[tag];
  const [doc,proof]=await Promise.all([desc?fetchLocalization(tag,desc,bundle):null,fetchR6Proof(tag,bundle)]);
  let english=null,englishProof=emptyProof();
  if(tag!=='en'&&currentDescriptors().en){
    [english,englishProof]=await Promise.all([fetchLocalization('en',currentDescriptors().en,bundle),fetchR6Proof('en',bundle)]);
  }
  if(generation!==displayGeneration||bundle!==state.bundle)return false;
  const resolved=composeLocale({requested:tag,nodes:doc?localizationMap(doc):new Map(),relations:doc?relationLocalizationMap(doc):new Map(),proof,englishNodes:english?localizationMap(english):new Map(),englishRelations:english?relationLocalizationMap(english):new Map(),englishProof});
  state.locale=tag;state.localized=resolved.nodes;state.localizedRelations=resolved.relations;state.r6Proof=resolved.proof;state.r6EffectiveRelations=resolved.effectiveRelations;state.r6EffectiveNodes=resolved.effectiveNodes;return true;
}
function renderLocalizationSelector(preferred){
  const row=lookup(state.slug,state.revision),tags=r3DocumentScope(state.slug)?Object.keys(R3_DOCUMENTS).sort():Object.keys(eligibleDescriptors(row?.localizations||{})).sort();
  $('localization-row').hidden=false;
  const options=[['auto',t('autoMode')],['',t('originalWords')],...tags.map(x=>[x,`${localeName(x)} (${x})`])];
  fillSelect($('localization'),options,preferred==='auto'?'auto':tags.includes(preferred)?preferred:'');
  if(r3DocumentScope(state.slug)){
    $('localization-status').textContent=state.documentTranslation?t('candidateReadingNotice'):t('repairPrivateDocOriginal');
    return null;
  }
  $('localization-status').textContent=tags.length
    ? (privateMode()?r6T('private'):publicSourceMode()?t('publicSourceOnly'):t('reviewedOnly'))
    : (state.documentTranslation?t('candidateReadingNotice'):(privateMode()&&!isKnowledge()?t('repairPrivateDocOriginal'):t('noReviewed')));
  return preferred==='auto'?(isKnowledge()||tags.includes(activeUi)?activeUi:null):tags.includes(preferred)?preferred:null;
}
async function setChoice(slug, revision, { keepFocus = false } = {}) {
  const row = lookup(slug, revision);
  if (!row) return;
  const generation=++choiceGeneration; ++displayGeneration; cancelSearch(); originalSearchOverride=null; state.r6Proof=null;state.r6EffectiveRelations=null;state.r6EffectiveNodes=null;
  // An opt-in anonymous exploration of one Kristal must not silently leak
  // into a different collection selected through the sidebar.
  if(state.slug && state.slug!==slug){
    state.showUnnamed=false;
    $('show-unnamed').checked=false;
    state.docCategory=null;
  }
  $('visual').replaceChildren(element('div', 'loading', t('checkingBundle')));
  try {
    const data = await loadPack(row);
    if(generation!==choiceGeneration)return;
    cancelSearch();
    state.slug = slug; state.revision = revision; state.bundle = data; state.portraitId = null;
    state.documentTranslation=null;state.documentOriginal=state.requestedLocale===null;
    if(r3DocumentScope(slug)){
      try{const next=await r3DocumentReading(row,data,state.requestedLocale==='auto'?activeUi:state.requestedLocale);if(generation!==choiceGeneration)return;state.documentTranslation=next;}
      catch(e){if(generation!==choiceGeneration)return;state.documentTranslation=null;console.warn('Document variant refused',e);}
    }
    if (!keepFocus){state.neighborPage=0;state.overviewOpen=true;}
    state.nodeOrdinal = new Map(data.nodes.map((node,i)=>[node.id,i+1]));
    const validFocus = keepFocus && data.nodes.some(n => n.id === state.selection);
    const hosting=data.view_kind==='derived-hosting-navigation';
    const byId=new Map(data.nodes.map(n=>[n.id,n]));
    const activeEdges = data.view_kind === 'derived-public-knowledge'
      ? readableKnowledgeEdges(data.nodes, data.edges, '').filter(e=>
        !isReferenceOrMachineValue(byId.get(e.from)) && !isReferenceOrMachineValue(byId.get(e.to))) : data.edges;
    const eligible=data.nodes.filter(n=>!n.technical_identifier&&!isReferenceOrMachineValue(n));
    const namedFocus=data.view_kind==='derived-public-knowledge'
      ? readerConnectedNamedFocus(eligible,activeEdges) : null;
    const connected=data.view_kind==='derived-public-knowledge'
      ? connectedEntry(eligible,activeEdges) : null;
    const namedOnly=data.view_kind==='derived-public-knowledge'
      ? new Set(eligible.filter(n=>r6IsNamed(n)).map(n=>n.id)) : new Set();
    const namedEdges=activeEdges.filter(e=>namedOnly.has(e.from)&&namedOnly.has(e.to)).length;
    // The 51 real-but-unnamed knowledge registries open as maps automatically.
    // This is a visual choice, not a translation of unknown identifiers.
    if(state.autoLens&&!validFocus&&data.view_kind==='derived-public-knowledge'){
      state.showUnnamed=namedEdges<2 && Boolean(connected);
      $('show-unnamed').checked=state.showUnnamed;
    }
    state.docCategory=hosting && keepFocus && readerDocumentGroups(data.nodes).some(g=>g.key===state.requestedCategory)
      ? state.requestedCategory : null;
    state.autoFocus = !validFocus && Boolean(connected) && !namedFocus;
    if (!validFocus) state.selection = hosting
      ? (state.docCategory ? readerDocumentGroups(data.nodes).find(g=>g.key===state.docCategory)?.nodes[0]?.id : null) ||
        (data.nodes.find(n=>n.kind==='hosted_state')||data.nodes[0])?.id||null
      : (state.showUnnamed ? (namedFocus||connected) : (namedFocus||readerPreferredFocus(eligible,activeEdges)||connected)) ||
        (eligible[0]||data.nodes[0])?.id || null;
    state.history = state.selection ? [state.selection] : [];
    state.localized=null;state.localizedRelations=null;state.locale=null;state.r6Proof=null;state.r6EffectiveRelations=null;state.r6EffectiveNodes=null;
    const desiredLanguage=renderLocalizationSelector(state.requestedLocale);
    if(desiredLanguage){
      try{await loadLocalization(desiredLanguage);}
      catch(e){if(generation!==choiceGeneration)return;$('localization').value='';$('localization-status').textContent=t('c1UiTranslationUnavailable');console.warn('Language resource refused',e);}
      if(generation!==choiceGeneration)return;
      if(state.locale)$('localization-status').textContent=(privateMode()?r6T('private'):t('repairLocalePolicy'));
      if(!validFocus&&state.locale){
        const translatedFocus=readerPreferredFocus(data.nodes,activeEdges,{localized:state.localized,requireReviewed:true});
        if(translatedFocus){state.selection=translatedFocus;state.history=[translatedFocus];state.autoFocus=false;}
      }
    }
    if(state.autoLens)state.lens=(data.reading?.documents?.length && (hosting || namedEdges<2)) ? 'discover' : defaultReaderLens(data,{localized:state.localized,requireReviewed:false});
    fillSelect($('collection'), [...new Set(state.catalog.entries.map(e => e.slug))].map(s => [s, displayKristalTitle(s,state.catalog.entries.find(e=>e.slug===s).title)]).sort((a,b)=>a[1].localeCompare(b[1],uiLocale())), slug);
    const versions=existingRevisions(slug);
    fillSelect($('revision'), versions.map((x,i) => [x.revision, `${t('version')} ${i+1}`]), revision);
    $('revision-row').hidden=versions.length<2;
    $('compare-tab').hidden=versions.length<2;
    if (versions.length<2 && state.lens==='compare') state.lens='constellation';
    const existsInGuide=Boolean(data.guided_reading?.passages?.some(x=>x.id===state.readingId));
    if(state.readingId && !existsInGuide && !(state.readingId==='lecture-scene-02' && data.slug==='biology'))
      state.readingId=null;
    if(state.readingId)state.lens='discover';
    renderSearchControls(); await refreshSearch();
    if(generation!==choiceGeneration)return;
    if(state.readingId)markGuidedReading(state.readingId,{scroll:true});
  } catch (e) { if(generation===choiceGeneration)showFailure(e); }
}
function showFailure(err) {
  state.bundle = null;
  const failure=element('div', 'empty', `${t('readerInterrupted')} : ${err.message}`);
  failure.dataset.readerFailure='true';
  $('visual').replaceChildren(failure);
  // The visitor layout does not confuse byte integrity with factual accuracy.
  notify(/(?:SHA-256|intégrité|invalide|non conforme|incorrect)/i.test(err.message) ? t('readerIntegrityError') : t('readerInterruptedNotice'));
}
function filteredNodes() {
  const q = state.query.trim();
  if (!q) return isKnowledge() ? state.bundle.nodes.filter(n=>
    !n.technical_identifier && !isReferenceOrMachineValue(n) && (state.showUnnamed || r6IsNamed(n,{
      localizedLabel:state.localized?.get(n.id)?.label,requireReviewed:false
    }))) : state.bundle.nodes.filter(n=>n.kind!=='hosted_state');
  const ids=new Set(searchState.results.map(r=>r.node_id));
  return state.bundle.nodes.filter(n=>ids.has(n.id));
}
function focusOn(id) {
  if (!state.bundle.nodes.some(n => n.id === id)) return;
  state.neighborPage=0; state.overviewOpen=false;
  state.portraitId = null; state.autoFocus = false;
  if(state.bundle.view_kind==='derived-hosting-navigation'){
    const node=state.bundle.nodes.find(n=>n.id===id);
    state.docCategory=node?.kind==='hosted_state'?null:readerDocumentCategory(node);
  }
  state.selection = id; state.history = navigationPath(state.history, id); render(); urlState();
}
// The explorer is opt-in: anonymous endpoints are numbered for navigation only.
// This never assigns identities or modifies source relations.
function activateRealConnections() {
  if(!isKnowledge())return;
  const data=state.bundle;
  const edges=readableKnowledgeEdges(data.nodes,data.edges,'');
  const eligible=data.nodes.filter(n=>!n.technical_identifier && !isReferenceOrMachineValue(n));
  const visibleIds=new Set(eligible.map(n=>n.id));
  const visibleEdges=edges.filter(e=>visibleIds.has(e.from)&&visibleIds.has(e.to));
  // When a registry has no named, connected node, permit exploration of a
  // genuinely connected anonymous node; displayNode assigns a neutral number.
  const preferred=readerConnectedNamedFocus(eligible,visibleEdges,{
    localized:state.localized,requireReviewed:false})||connectedEntry(eligible,visibleEdges);
  if(!preferred){notify(t('c1UiNoDisplayConnections'));return;}
  state.showUnnamed=true;
  $('show-unnamed').checked=true;
  state.autoFocus=false;state.autoLens=false;state.lens='constellation';state.page=0;
  if(preferred && preferred!==state.selection){state.selection=preferred;state.history=[preferred];}
  render();urlState();
}
function returnToReadableWords() {
  if(!isKnowledge())return;
  state.showUnnamed=false;$('show-unnamed').checked=false;
  state.autoLens=false;state.lens='registry';state.page=0;
  const focus=readerPreferredFocus(state.bundle.nodes,
    readableKnowledgeEdges(state.bundle.nodes,state.bundle.edges,''),{
      localized:state.localized,requireReviewed:false});
  if(focus){state.selection=focus;state.history=[focus];}
  render();urlState();
}
function actionButton(label,handler,style='button ghost'){
  const btn=element('button',style,label);btn.type='button';btn.addEventListener('click',handler);
  return btn;
}
function lensMeta() {
  return {
    discover: [t('discover'), t('discoverHint')],
    constellation: [isKnowledge() ? t('mapKnowledge') : t('mapDocs'),
      isKnowledge() ? t('mapHint') :
      t('mapDocHint')],
    registry: [isKnowledge()?t('registry'):t('collectionDocs'), isKnowledge() ? t('registryHint') : t('registryDocHint')],
    trace: [t('trace'), t('traceHint')],
    compare: [t('compare'), t('compareHint')],
  }[state.lens];
}

function render() {
  const data = state.bundle; if (!data) return;
  c1DrawReferences();
  $('ui-language-note').textContent=t('sourceLangNotice')+(state.documentTranslation&&!state.documentOriginal?' '+t('candidateReadingNotice'):'');
  $('title').textContent = displayKristalTitle(data.slug,data.title);
  const semantic = data.view_kind === 'derived-semantic-preview';
  $('subtitle').textContent = isKnowledge() ? t('subtitleGraph') : semantic ? t('c1UiLocalPreview') : t('subtitleDocs');
  $('metric-members').textContent = Number(isKnowledge() ? r6Summary(data.nodes,data.edges,{localized:state.localized,requireReviewed:false}).named : data.nodes.filter(n=>n.kind==='hosted_file').length).toLocaleString(uiLocale());
  $('metric-relations').textContent = Number(data.edges.length).toLocaleString(uiLocale());
  $('metric-members-label').textContent = t(isKnowledge()?'named':'documents');
  $('metric-relations-label').textContent = t(isKnowledge()?'links':'inventory');
  $('graph-controls').hidden = state.lens !== 'constellation';
  document.querySelector('[data-lens="discover"]').hidden = !Boolean(data.reading?.documents?.length);
  document.querySelector('[data-lens="constellation"]').hidden=false;
  document.querySelector('[data-lens="constellation"]').lastChild.textContent=' '+t(isKnowledge()?'mapKnowledge':'mapDocs');
  document.querySelector('.advanced-toggle').hidden=data.view_kind==='derived-hosting-navigation';
  document.querySelector('[data-lens="registry"]').lastChild.textContent=' '+t(isKnowledge()?'registry':'registryDocs');
  document.querySelector('label[for="satellites"]').firstChild.textContent=t(isKnowledge()?'neighbors':'visibleDocs')+' ';
  $('satellites').setAttribute('aria-label',t(isKnowledge()?'neighbors':'visibleDocs'));
  $('satellites').value = String(state.satellites); $('satellites-count').textContent = String(state.satellites);
  $('graph-back').disabled = state.history.length < 2 && !(data.view_kind==='derived-hosting-navigation' && state.docCategory);
  const [heading, hint] = lensMeta(); $('panel-title').textContent = heading; $('panel-hint').textContent = hint;
  $('view-tag').textContent = ({discover:t('sourced'),constellation:isKnowledge()?t('mapKnowledge').toLocaleUpperCase(uiLocale()):t('mapDocs').toLocaleUpperCase(uiLocale()),registry:isKnowledge()?t('conceptKind').toLocaleUpperCase(uiLocale()):t('documents'),trace:t('trace').toLocaleUpperCase(uiLocale()),compare:t('version').toLocaleUpperCase(uiLocale())})[state.lens];
  if (state.lens==='trace' || state.lens==='compare') $('advanced-tools').open=true;
  document.querySelectorAll('[data-lens]').forEach(btn => { btn.classList.toggle('active', btn.dataset.lens === state.lens); btn.setAttribute('aria-pressed', String(btn.dataset.lens === state.lens)); });
  const visible = filteredNodes(); $('count').textContent = state.lens==='discover' ? `${data.reading?.documents?.length||0} ${t('listedCount')}` : state.query.trim() ? `${visible.length.toLocaleString(uiLocale())} ${t('results')}` : isKnowledge() ? fmt('countGraph',{a:visible.length}) : fmt('countDocs',{a:visible.filter(n=>n.kind==='hosted_file').length});
  const view = $('visual'); view.replaceChildren();
  updateReaderTrail();
  if(state.query.trim()){
    $('count').textContent=searchState.pending?t('searching'):`${searchState.results.length.toLocaleString(uiLocale())} ${t('results')}`;
    $('graph-controls').hidden=true;$('panel-title').textContent=t('searchResults');
    $('panel-hint').textContent=t('searchHint');
    $('view-tag').textContent=t('searchTag');$('truncation').textContent=t('searchScope');
    drawMultilingualResults(view);drawInspection();return;
  }
  if (state.lens === 'discover') drawDiscover(view);
  if (state.lens === 'constellation') drawGraph(view, visible);
  if (state.lens === 'registry') drawRegistry(view, visible);
  if (state.lens === 'trace') drawTrace(view);
  if (state.lens === 'compare') drawCompare(view);
  drawInspection();
}
function profileCard(target, node, opener = null) {
  target.querySelector('.node-portrait-card')?.remove();
  const profile=portraitFor(node,displayNode(node));
  if (!profile) return;
  const card=element('section','node-portrait-card');
  card.setAttribute('role','dialog');card.setAttribute('aria-label',t('c1UiPortraitTitle').replace('{title}',()=>profile.title));
  card.setAttribute('aria-modal','false');
  const close=element('button','portrait-close','×');close.type='button';close.setAttribute('aria-label',t('c1UiPortraitClose'));
  close.addEventListener('click',()=>{state.portraitId=null;card.remove();const toFocus=opener || portraitOpener;if(toFocus?.isConnected)toFocus.focus();portraitOpener=null;});
  const kind=element('div','portrait-kind',t('c1UiPortraitKind').replace('{type}',()=>profile.typeLabel));
  const visual=element('div','portrait-visual');
  if(profile.image){const img=element('img');img.loading='lazy';img.decoding='async';img.src=profile.image;img.alt=`Illustration de ${profile.title}`;img.addEventListener('error',()=>visual.replaceChildren(element('span','',profile.symbol)));visual.append(img);}
  else visual.append(element('span','',profile.symbol));
  card.append(close,kind,visual,element('h3','',profile.title));
  if(profile.description)card.append(element('p','',profile.description));
  for(const field of profile.fields){const row=element('div','portrait-field');row.append(element('strong','',field.name),element('span','',field.value));card.append(row);}
  card.append(element('p','portrait-note',t('c1UiPortraitNote')));target.append(card);
  if(opener){portraitOpener=opener;close.focus();}
}
// VISUAL-V17: a map of document *categories*. Categories are derived from
// actual public filenames; drawn connectors are graphic grouping guides, never
// graph assertions. Individual document selection opens the existing inspector.

// V21 — reading is deliberately selected from the pinned source, never guessed
// from the viewport text. Only the visible quoted span carries the stable ID.
function markGuidedReading(id,{scroll=false}={}){
  const quotes=[...document.querySelectorAll('[data-reading-id]')];
  for(const quote of quotes){
    const selected=quote.dataset.readingId===id;
    quote.classList.toggle('v21-reading-selected',selected);
    quote.setAttribute('aria-current',selected?'true':'false');
  }
  const target=quotes.find(node=>node.dataset.readingId===id);
  if(scroll && target)target.scrollIntoView({block:'center',behavior:'instant'});
  return Boolean(target);
}
function drawGuidedReading(target){
  const guides=state.bundle.guided_reading?.passages || [];
  if(!guides.length)return;
  const section=element('section','v21-guided');section.id='source-readings';
  section.append(element('p','v21-eyebrow','LECTURE SOURCÉE · VISITE LA FÊTE DES IDÉES'),
    element('h3','','Passages concrets à lire et à comprendre'),
    element('p','v21-guided-note','Chaque extrait provient du README épinglé. Son intégrité a été vérifiée pendant la construction; cela ne qualifie pas la vérité de l’affirmation. Les exemples de la vidéo restent fictifs.'));
  const cards=element('div','v21-reading-cards');
  for(const reading of guides){
    const card=element('article','v21-reading-card');
    const header=element('div','v21-reading-heading');
    header.append(element('span','v21-reading-scene',`SCÈNE ${String(reading.scene).padStart(2,'0')}`),
      element('h4','',reading.title));
    card.append(header);
    const quote=element('blockquote','v21-reading-quote',[reading.text,...(reading.related||[]).map(x=>x.text)].join('\n'));
    quote.id=reading.id;
    quote.dataset.readingId=reading.id;
    quote.dataset.sourceLine=String(reading.line);
    quote.tabIndex=0;
    quote.setAttribute('aria-label',`Passage source pour la scène ${reading.scene} : ${reading.text}`);
    card.append(quote);
    if(reading.explanation)card.append(element('p','v21-commentary',reading.explanation));
    const lineMark=reading.related?.length ? `lignes ${reading.line}–${reading.related.at(-1).line}` : `ligne ${reading.line}`;
    const meta=element('p','v21-reading-provenance',`Source épinglée : kristals/${state.bundle.slug}/README.md · ${lineMark} · SHA-256 ${reading.sha256.slice(7,19)}…`);
    card.append(meta);
    const actions=element('div','v21-reading-actions');
    const btn=element('button','button ghost',`Mettre en évidence la scène ${reading.scene}`);
    btn.type='button';
    btn.addEventListener('click',()=>{
      state.readingId=reading.id;
      urlState();
      markGuidedReading(reading.id,{scroll:true});
    });
    actions.append(btn,sourceAnchor(t('sourceLink'),reading.source_path,reading.line));
    card.append(actions);cards.append(card);
  }
  section.append(cards);target.append(section);
  if(state.readingId)markGuidedReading(state.readingId);
}

// V20 — actual documented reading surface. Everything here is sourced from
// SHA-verified public Markdown; it is NOT a canonical graph transformation.
function publicDocLink(relative, line = null) {
  const source=state.bundle?.source;
  if(!source || !/^https:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(source.repository) ||
     !/^[a-f0-9]{40}$/.test(source.commit) ||
     !/^(?:README\.md|AI_START_HERE\.md|docs\/(?:[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+\.md|ai\/(?:CONTEXT|QUESTIONS|GLOSSARY)\.md)$/.test(relative))return null;
  const parts=[...('kristals/'+state.bundle.slug+'/'+relative).split('/')];
  if(parts.some(p=>p==='.'||p==='..'||!p))return null;
  const base=source.repository+'/blob/'+source.commit+'/'+parts.map(encodeURIComponent).join('/');
  return base+(Number.isInteger(line)&&line>0?'#L'+line:'');
}
function sourceAnchor(text,path,line=null,{heading=false}={}){
  const url=publicDocLink(path,line);
  if(!url)return heading?element('span','',text):element('span','v20-source-local',t('sourceOriginal')+' : '+path+' · '+t('sourceLocal'));
  const a=element('a','v20-source',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
const declaredDocumentLocale=d=>{
  const a=normalizeLocale(d?.source_language),b=normalizeLocale(d?.language);
  return a&&b&&a!==b?null:a||b||null;
};
const originalDocumentLabel=d=>{const lang=declaredDocumentLocale(d);return lang?t('sourceOriginal')+' · '+localeName(lang)+' ('+lang+')':t('originalDocument');};
function drawDiscover(target){
  const reading=(!state.documentOriginal&&state.documentTranslation)||state.bundle.reading;
  if(!reading || !reading.documents?.length){
    target.append(element('p','reader-muted',t('discoverUnavailable')));
    $('truncation').textContent=t('discoverUnavailable');
    return;
  }
  const intro=element('section','v20-intro');
  intro.append(element('span','v20-eyebrow',t('publicIntro')),
    element('h3','',displayKristalTitle(state.bundle.slug,state.bundle.title)));
  if(state.documentTranslation)intro.append(actionButton(t(state.documentOriginal?'viewTranslatedDocs':'viewOriginalDocs'),()=>{state.documentOriginal=!state.documentOriginal;render();},'button ghost'));
  if(reading.intro)intro.append(element('small','c1-original-document',reading.c1OverviewCandidate?t('candidateDocument'):originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))));
  intro.append(element('p','v20-intro-copy',reading.intro || t('overviewEmpty')));
  if(reading.overview_path)intro.append(sourceAnchor(t('sourceLink'),reading.overview_path));
  const notice=element('p','v20-disclaimer',t(reading.c1Candidate?'candidateReadingNotice':'sourceTextNote'));
  if(state.bundle.slug==='biology'){
    notice.id='lecture-scene-02';notice.dataset.readingId='lecture-scene-02';notice.tabIndex=0;
  }
  intro.append(notice);
  target.append(intro);
  drawGuidedReading(target);
  if(state.readingId)markGuidedReading(state.readingId);
  if(reading.topics.length){
    const topics=element('section','v20-section');
    topics.append(element('h3','',t('overviewTopics')),
      element('p','v20-subtle',t('overviewTopicsHint')));
    const grid=element('div','v20-topic-grid');
    const q=state.query.trim().toLocaleLowerCase(uiLocale());
    for(const topic of reading.topics.filter(topic=>!q||`${topic.title} ${topic.detail} ${topic.section}`.toLocaleLowerCase(uiLocale()).includes(q))){
      const card=element('article','v20-topic');
      card.append(element('small','c1-original-document',topic.c1Candidate?t('candidateDocument'):originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))),element('strong','',topic.title));
      if(topic.detail && topic.detail!==topic.title)card.append(element('p','',topic.detail));
      card.append(sourceAnchor(t('sourceLink'),reading.overview_path,topic.line));
      grid.append(card);
    }
    topics.append(grid);target.append(topics);
  }
  const section=element('section','v20-section');
  section.append(element('h3','',t('moreDocs')),
    element('p','v20-subtle',t('overviewDocsHint')));
  const q=state.query.trim().toLocaleLowerCase(uiLocale());
  const docs=reading.documents.filter(d=>!q||`${d.title} ${d.excerpt} ${d.sections.map(s=>s.title).join(' ')}`.toLocaleLowerCase(uiLocale()).includes(q));
  const list=element('div','v20-doc-grid');
  for(const d of docs){
    const card=element('article','v20-document');
    const title=element('h4','',presentDocumentTitle(d));title.title=d.title;
    card.append(element('small','c1-original-document',d.c1Candidate?t('candidateDocument'):originalDocumentLabel(d)),title);
    if(d.excerpt)card.append(element('p','',d.excerpt));
    if(d.sections.length){
      const details=element('details','v20-outline');details.append(element('summary','',`${t('sections')} (${d.sections.length})`));
      const ul=element('ul');for(const s of d.sections){const li=element('li');li.append(sourceAnchor(s.title,d.path,s.line,{heading:true}));ul.append(li);}details.append(ul);card.append(details);
    }
    const footer=element('div','v20-doc-footer');
    footer.append(sourceAnchor(t('sourceLink'),d.path,d.heading_line));
    const fileNode=state.bundle.nodes.find(n=>n.kind==='hosted_file'&&n.label===d.path);
    if(fileNode)footer.append(actionButton(t('openMap'),()=>{state.lens='constellation';state.autoLens=false;focusOn(fileNode.id);},'button ghost'));
    card.append(footer);list.append(card);
  }
  section.append(list);
  if(!docs.length)section.append(element('p','reader-muted',t('noViewMatch')));
  target.append(section);
  const actions=element('section','v20-next');
  actions.append(element('strong','',isKnowledge()?t('overviewGraph'):t('overviewFiles')),
    element('p','',isKnowledge()?t('overviewGraphHint'):t('overviewFilesHint')));
  actions.append(actionButton(t('openMap'),()=>{state.lens='constellation';state.autoLens=false;render();urlState();},'button accent'));
  target.append(actions);
  $('truncation').textContent=`${docs.length}/${reading.documents.length} ${t('listedCount')} · ${t('noticeBody')}`;
}

function drawDocumentConstellation(target,visible){
  const data=state.bundle;
  const allowed=new Set(visible.map(n=>n.id));
  const plan=readerDocumentMap(data.nodes,{category:state.docCategory,allowedIds:allowed,limit:25});
  const selected=plan.selected?{...plan.selected,label:docCategoryLabel(plan.selected.key)}:null;
  if(!selected)state.neighborPage=0;
  const groups=plan.groups.map(g=>({...g,label:docCategoryLabel(g.key)}));
  const pool=selected ? selected.nodes : groups;
  const size=Math.max(3,Math.min(8,state.satellites));
  const pages=Math.max(1,Math.ceil(pool.length/size));
  const page=Math.min(state.neighborPage,pages-1);state.neighborPage=page;
  const shown=pool.slice(page*size,(page+1)*size);
  const items=shown.map(entry=>{
    const isFile=Boolean(selected);
    const label=isFile?displayDocumentTitle(entry):entry.label;
    return {id:isFile?entry.id:entry.key,label,
      meta:isFile?(documentReading(entry)?.excerpt||t('docListedFile')):fmt('docCount',{a:entry.nodes.length}),
      cssClass:isFile?'graph-doc-file':'graph-doc-category',
      open:()=>{
        if(isFile)focusOn(entry.id);
        else {state.docCategory=entry.key;state.selection=entry.nodes[0]?.id||null;state.neighborPage=0;
          state.history=state.selection?[state.selection]:[];render();urlState();}
      }};
  });
  drawReadableMap(target,selected?selected.label:displayKristalTitle(data.slug,data.title),items,{documentary:true});
  const focus=element('div','v19-mobile-focus');
  focus.append(element('small','',t('docClass')),
    element('strong','',selected?selected.label:displayKristalTitle(data.slug,data.title)));
  target.append(focus);
  appendNeighborPager(target,page,pool.length,pages);
  const navigation=element('section','reader-doc-navigation');
  navigation.append(element('h3','',selected?`${t('collectionDocs')} : ${selected.label}`:t('docChooseCategory')));
  navigation.append(element('p','reader-muted',t('docGrouping')));
  if(selected)navigation.append(actionButton(t('docAllCategories'),()=>{
    state.docCategory=null;state.neighborPage=0;
    state.selection=data.nodes.find(n=>n.kind==='hosted_state')?.id||null;
    state.history=state.selection?[state.selection]:[];render();urlState();},'button ghost'));
  const buttons=element('div','reader-doc-choices');
  for(const item of shown){
    const button=element('button','reader-doc-choice',selected?
      displayDocumentTitle(item):
      `${item.label} · ${fmt('docCount',{a:item.nodes.length})}`);
    button.type='button';if(selected){button.setAttribute('aria-pressed',String(state.selection===item.id));if(state.selection===item.id)button.classList.add('selected');}
    button.addEventListener('click',selected?()=>focusOn(item.id):()=>{
      state.docCategory=item.key;state.neighborPage=0;state.selection=item.nodes[0]?.id||null;
      state.history=state.selection?[state.selection]:[];render();urlState();});
    buttons.append(button);
  }
  navigation.append(buttons);target.append(navigation);
  $('truncation').textContent=fmt('mapDocSummary',{a:pool.length,b:shown.length});
}
function updateReaderTrail() {
  const container=$('reader-trail');
  if(!container || !state.bundle || state.lens!=='constellation'){if(container)container.hidden=true;return;}
  container.replaceChildren();container.hidden=false;
  const home=actionButton(t('home'),()=>{state.overviewOpen=true;state.neighborPage=0;render();urlState();},'v19-overview-toggle');
  container.append(home);
  if(!isKnowledge() && state.docCategory){container.append(element('span','v19-path-separator','›'),element('span','',docCategoryLabel(state.docCategory)));return;}
  const previous=state.history.slice(-4);
  const byId=new Map(state.bundle.nodes.map(n=>[n.id,n]));
  for(const id of previous){const n=byId.get(id);if(!n)continue;
    container.append(element('span','v19-path-separator','›'));
    const b=actionButton(displayNode(n),()=>focusOn(n.id),'v19-trail-button');
    if(id===state.selection)b.setAttribute('aria-current','step');
    container.append(b);
  }
}

function makeCaption(svg,x,y,caption,max=3) {
  const t=svgElement('text',{x,y,class:'v19-caption graph-visible-caption'});
  const lines=graphCaptionLines(caption,22,max);
  for (let i=0;i<lines.length;i++) {
    const line=svgElement('tspan',{x,dy:i?19:0});line.textContent=lines[i];t.append(line);
  }
  svg.append(t);return t;
}

// V19.1 — On touch devices, keep a *real visual connection map* instead of
// hiding the diagram behind a plain relation list. Its branches come solely
// from the items already present in the V19 graph/document plan.
function drawMobileConnectionMap(target,centerLabel,items,{documentary=false}={}){
  const diagram=element('section','v191-mobile-diagram');
  diagram.setAttribute('aria-label',t(documentary?'ariaTouchDocs':'ariaTouchGraph'));
  const intro=element('p','v191-mobile-map-caption',documentary?
    t('docClass'):
    t('mapConnections'));
  const hub=element('div','v191-mobile-hub');
  hub.append(element('span','v191-mobile-hub-mark',documentary?'▤':'✳'),element('strong','',centerLabel));
  diagram.append(intro,hub);
  const branches=element('div','v191-mobile-branches');
  if(!items.length)branches.append(element('p','v191-mobile-empty',t('mapEmpty')));
  for(const [index,item] of items.entries()){
    const button=element('button','v191-mobile-branch');button.type='button';
    button.setAttribute('data-v191-node-id',String(item.id||item.label));
    button.setAttribute('aria-label',`${t('ariaExplore')} ${item.label}. ${item.meta||item.relationLabel||''}`);
    const title=element('strong','',item.label);
    const metadata=element('small','',item.meta||item.relationLabel||
      (documentary?t('docListedFile'):t('declaredLink')));
    button.append(element('span','v191-mobile-index',String(index+1).padStart(2,'0')),title,metadata);
    button.addEventListener('click',item.open);
    branches.append(button);
  }
  diagram.append(branches);target.append(diagram);
  return diagram;
}

// Accessible, collision-free 2-column constellation, shared with documentary maps.
function drawReadableMap(target,centerLabel,items,{documentary=false}={}){
  if(items.length>8)throw Error('Carte V19 : trop de nœuds simultanément.');
  const positions=readableMapPositions(items.length);
  if(!mapGeometrySafe(positions))throw Error('Carte V19 : géométrie non lisible.');
  const stage=element('div','v19-map-stage');
  const svg=svgElement('svg',{viewBox:'0 0 1000 720',class:'reader-graph-svg v19-map-svg',role:'group',
    'data-map-mode':documentary?'documents':'knowledge',
    'aria-label':t(documentary?'ariaDocMap':'ariaGraphMap')});
  // Render declared lines first, then cards so labels remain legible and on top.
  for (let i=0;i<items.length;i++) {
    const p=positions[i];
    const line=svgElement('path',{d:`M 500 335 Q ${p.side==='left'?420:580} ${p.y} ${p.x} ${p.y}`,class:documentary?'document-cluster-link':'graph-link v19-card-link'});
    const tip=svgElement('title');tip.textContent=documentary?t('docMapLink'):items[i].relationLabel||t('declaredLink');line.append(tip);svg.append(line);
  }
  const center=svgElement('g',{class:'v19-focus graph-node','data-selected':'true',role:'img','aria-label':`${t('ariaCenter')} : ${centerLabel}`});
  center.append(svgElement('circle',{cx:500,cy:335,r:61}));
  const sym=svgElement('text',{x:500,y:342});sym.textContent=documentary?'▤':'✳';center.append(sym);
  const centralTitle=svgElement('rect',{x:360,y:415,width:280,height:58,rx:13,class:'v19-center-title'});center.append(centralTitle);
  const title=svgElement('text',{x:500,y:439,class:'v19-title-text',...(centerLabel.includes(' [EN]')?{'font-style':'italic'}:{})});
  const lines=graphCaptionLines(centerLabel,28,2);
  for(let i=0;i<lines.length;i++){const tspan=svgElement('tspan',{x:500,dy:i?21:0});tspan.textContent=lines[i];title.append(tspan);}
  center.append(title);svg.append(center);
  for(let i=0;i<items.length;i++) {
    const item=items[i],p=positions[i];
    const g=svgElement('g',{class:`graph-node v19-node-card ${item.cssClass||''}`, 'data-selected':'false',
      'data-node-id':item.id || item.label,'data-v19-label':item.label,role:'button',tabindex:'0',
      'aria-label':`${t('ariaExplore')} : ${item.label}. ${item.meta||item.relationLabel||''}`});
    g.append(svgElement('rect',{x:p.boxX,y:p.boxY,width:p.boxW,height:p.boxH,rx:13,class:'card-bg'}));
    g.append(svgElement('circle',{cx:p.x,cy:p.y,r:20}));
    const mark=svgElement('text',{x:p.x,y:p.y+6,class:'type-mark'});mark.textContent=documentary?'▤':'◇';g.append(mark);
    const cap=svgElement('g',{class:'v19-title-group',...(item.label.includes(' [EN]')?{'font-style':'italic'}:{})});
    makeCaption(cap,p.boxX+13,p.boxY+28,item.label,3);g.append(cap);
    const description=svgElement('text',{x:p.boxX+13,y:p.boxY+93,class:'v19-relation-caption'});
    description.textContent=String(item.meta||item.relationLabel||'').slice(0,34);if(String(item.meta||item.relationLabel||'').includes(' [EN]'))description.setAttribute('font-style','italic');g.append(description);
    const tip=svgElement('title');tip.textContent=`${item.label} — ${item.meta||item.relationLabel||''}`;g.append(tip);
    g.addEventListener('click',item.open);
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();item.open();}});
    svg.append(g);
  }
  stage.append(svg);target.append(stage);
  const mobileDiagram=drawMobileConnectionMap(target,centerLabel,items,{documentary});
  return {stage,svg,mobileDiagram};
}

function appendNeighborPager(target,current,total,pages){
  const controls=element('div','v19-graph-toolbar');
  controls.append(element('span','v19-page-state',fmt(isKnowledge()?'mapPage':'docMapPage',{a:total,b:current+1,c:pages})));
  if(pages>1){
    const prev=actionButton(t('previousConnections'),()=>{state.neighborPage=Math.max(0,state.neighborPage-1);render();urlState();});prev.disabled=current===0;
    const next=actionButton(t('nextConnections'),()=>{state.neighborPage=Math.min(pages-1,state.neighborPage+1);render();urlState();});next.disabled=current>=pages-1;
    controls.append(prev,next);
  }
  controls.append(actionButton(t('enlargeMap'),()=>{
    const map=target.querySelector('.v19-map-stage');if(!map)return;
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    else map.requestFullscreen?.().catch(()=>notify(t('fullscreenUnavailable')));
  }));
  target.append(controls);
}

function makeOverview(target,nodes,edges) {
  if(!isKnowledge())return;
  const eligible=n=>!n.technical_identifier && !isReferenceOrMachineValue(n) &&
    (!isUnnamedForVisitor(n) || state.showUnnamed);
  const entries=connectedEntryPoints(nodes,edges,eligible,displayNode,6);
  const section=element('section','v19-discovery');
  const header=element('div','v19-discovery-head');
  const title=element('div');title.append(element('h3','',t('repairExploreKristal')),element('p','',
    t('repairEntryHint')));
  const toggle=actionButton(state.overviewOpen?t('repairHideRoutes'):t('repairShowEntries'),()=>{state.overviewOpen=!state.overviewOpen;render();urlState();},'v19-overview-toggle');
  toggle.setAttribute('aria-expanded',String(state.overviewOpen));header.append(title,toggle);section.append(header);
  if(state.overviewOpen){
    const grid=element('div','v19-discovery-list');
    if(!entries.length)grid.append(element('p','v19-empty',t('c1UiNoEntry')));
    for(const {node,degree} of entries){
      const button=element('button','v19-entry');button.type='button';
      button.append(element('strong','',displayNode(node)),element('small','',t('c1UiDeclaredCount').replace('{count}',()=>degree.toLocaleString(activeUi))));
      button.addEventListener('click',()=>focusOn(node.id));grid.append(button);
    }
    section.append(grid);
  }
  target.append(section);
}

function drawGraph(target, visible) {
  if(state.bundle.view_kind==='derived-hosting-navigation')return drawDocumentConstellation(target,visible);
  const data=state.bundle,all=data.nodes;
  const selected=all.find(n=>n.id===state.selection&&!isReferenceOrMachineValue(n)) ||
    all.find(n=>!isReferenceOrMachineValue(n)) || all[0];
  if(!selected){target.append(element('p','v19-empty',t('c1UiNoConcept')));return;}
  const visibleIds=state.query.trim()?new Set(visible.map(n=>n.id)):null;
  const unnamedIds=!state.showUnnamed&&!state.query.trim()?new Set(all.filter(n=>isUnnamedForVisitor(n)&&n.id!==selected.id).map(n=>n.id)):null;
  const resourceIds=new Set(all.filter(isReferenceOrMachineValue).map(n=>n.id));
  const links=readableKnowledgeEdges(all,data.edges,selected.id).filter(e=>
    !resourceIds.has(e.from)&&!resourceIds.has(e.to)&&
    (!unnamedIds||(!unnamedIds.has(e.from)&&!unnamedIds.has(e.to))));
  makeOverview(target,all,links);
  const eligible=n=>!n.technical_identifier && !isReferenceOrMachineValue(n) &&
    (!unnamedIds||!unnamedIds.has(n.id));
  const paged=directNeighborPages(all,links,selected.id,eligible,displayNode,
    state.neighborPage,state.satellites,visibleIds);
  state.neighborPage=paged.page;
  const index=buildNeighborIndex(all,links);
  const entries=paged.items.map(({node,relation,direction})=>({id:node.id,label:displayNode(node),
    relationLabel:displayRelation(relation),cssClass:isUnnamedForVisitor(node)?'graph-node-unlabeled':'',
    meta:`${direction==='sortant'?'↗':direction==='entrant'?'↙':'↔'} ${displayRelation(relation)} · ${fmt('repairNeighborCount',{a:index.adjacent.get(node.id)?.size||0})}`,
    open:()=>focusOn(node.id)}));
  drawReadableMap(target,displayNode(selected),entries);
  const focus=element('div','v19-mobile-focus');focus.append(element('small','',t('repairCurrent')),element('strong','',displayNode(selected)));
  target.append(focus);
  appendNeighborPager(target,paged.page,paged.total,paged.pages);
  target.append(element('p','v19-label-note',
    t('repairCardHint')));
  const browser=element('section','reader-mobile-map reader-relations-browser');
  browser.append(element('h3','',t('repairAround')),
    element('p','reader-muted',t('repairAroundHint')));
  if(paged.total===0)browser.append(element('p','reader-muted',state.query?t('c1UiNoMatchingNeighbor'):t('c1UiNoDirect')));
  for(const {node,relation,direction} of paged.items){
    const button=element('button','reader-mobile-link');button.type='button';
    button.append(element('strong','',displayNode(node)),element('small','',`${direction==='sortant'?'↗ '+t('outgoing'):direction==='entrant'?'↙ '+t('incoming'):('↔ '+t('repairMultiple'))} · ${displayRelation(relation)}`));
    button.setAttribute('aria-label',`${t('ariaExplore')} ${displayNode(node)} · ${displayRelation(relation)}`);
    button.addEventListener('click',()=>focusOn(node.id));browser.append(button);
  }
  if(isKnowledge()&&state.showUnnamed)browser.append(actionButton(t('repairNamedReturn'),returnToReadableWords,'button ghost'));
  else if(isKnowledge()){
    const id=new Set([selected.id]);
    const hidden=data.edges.filter(e=>(id.has(e.from)||id.has(e.to)) &&
      isUnnamedForVisitor(all.find(n=>n.id===(e.from===selected.id?e.to:e.from)))).length;
    if(hidden)browser.append(element('p','reader-muted',fmt('repairHidden',{a:hidden})),
      actionButton(t('repairExploreMissing'),activateRealConnections,'button ghost'));
  }
  target.append(browser);
  if(state.portraitId){const n=all.find(node=>node.id===state.portraitId);if(n)profileCard(target,n);}
  if(paged.total===0){
    const fallback=connectedEntry(all,links);
    if(fallback&&fallback!==selected.id)target.append(actionButton(t('repairOtherConcept'),()=>focusOn(fallback),'button accent'));
  }
  $('truncation').textContent=fmt('mapGraphSummary',{a:paged.items.length,b:paged.total,c:data.edges.length});
}
function drawDocumentRegistry(target,nodes){
  const intro=element('section','reader-overview');
  intro.append(element('h3','',t('docInventory')),
    element('p','',t('docInventoryNote')));
  target.append(intro);
  const groups=readerDocumentGroups(nodes);
  if(!groups.length)target.append(element('p','reader-muted',t('noViewMatch')));
  for(const group of groups){
    const section=element('details','reader-doc-group');
    section.open=group.key==='presentation'||groups.length===1;
    section.append(element('summary','',`${docCategoryLabel(group.key)} · ${fmt('docCount',{a:group.nodes.length})}`));
    const list=element('div','reader-doc-list');
    for(const [i,n] of group.nodes.entries()){
      const row=element('div','reader-doc-row');
      const readable=displayDocumentTitle(n);
      const select=element('button','reader-doc-title',readable);select.type='button';
      select.setAttribute('aria-pressed',String(state.selection===n.id));
      if(state.selection===n.id)row.classList.add('selected');
      select.addEventListener('click',()=>{
        state.selection=n.id;state.history=navigationPath(state.history,n.id);
        for(const other of target.querySelectorAll('.reader-doc-title')){
          other.setAttribute('aria-pressed',String(other===select));
          other.closest('.reader-doc-row')?.classList.toggle('selected',other===select);
        }
        drawInspection();urlState();
        if(window.matchMedia('(max-width:720px)').matches)
          $('inspection').scrollIntoView({block:'start',behavior:'instant'});
      });
      row.append(select);
      const link=gitFileLink(state.bundle,n);
      if(link){const a=element('a','reader-doc-source',t('sourceLink'));
        a.href=link;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}
      list.append(row);
    }
    section.append(list);target.append(section);
  }
  $('truncation').textContent=t('registryDocSummary');
}
function drawRegistry(target, nodes) {
  if(state.bundle.view_kind==='derived-hosting-navigation'){
    drawDocumentRegistry(target,nodes);return;
  }
  const info=isKnowledge()?r6Summary(state.bundle.nodes,state.bundle.edges,{
    localized:state.localized,requireReviewed:false}):null;
  if(info){
    const summary=element('section','reader-overview');
    summary.append(element('h3','',t('repairReadableConcepts')),
      element('p','',fmt('registryGraphSummary',{a:info.named,b:info.unnamed,c:readerMediaGroups(state.bundle.nodes).reduce((sum,g)=>sum+g.count,0)})));
    if(info.unnamed)summary.append(element('p','reader-muted',t('c1UiUnnamedExplanation')));
    if(info.represented)summary.append(element('p','reader-muted',r6T('represented')+' · '+info.represented.toLocaleString(activeUi)+'. '+r6T('excluded')));
    if(info.navigable){
      summary.append(element('p','reader-muted',fmt('repairNavigable',{a:info.navigable,b:info.declared})));
      summary.append(actionButton(t('overviewGraph'),activateRealConnections,'button accent'));
    }
    target.append(summary);
  }
  const container=element('div','record-list reader-named-list');
  const sorted=[...nodes].sort((a,b)=>{
    const namedA=r6IsNamed(a,{localizedLabel:state.localized?.get(a.id)?.label,requireReviewed:false});
    const namedB=r6IsNamed(b,{localizedLabel:state.localized?.get(b.id)?.label,requireReviewed:false});
    return Number(namedB)-Number(namedA)||displayNode(a).localeCompare(displayNode(b),uiLocale())||a.id.localeCompare(b.id);
  });
  const named=sorted.filter(n=>r6IsNamed(n,{localizedLabel:state.localized?.get(n.id)?.label,requireReviewed:false}));
  const represented=sorted.filter(r6RepresentedNode);
  const anonymous=sorted.filter(n=>!named.includes(n) && !represented.includes(n) && !isReferenceOrMachineValue(n));
  const mediaGroups=isKnowledge()?readerMediaGroups(state.bundle.nodes):[];
  const mediaCount=mediaGroups.reduce((sum,group)=>sum+group.count,0);
  const pageItems=named.slice(0,(state.page+1)*60);
  if(!pageItems.length)target.append(element('div','empty',t('c1UiNoNamed')));
  for(const n of pageItems){
    const btn=element('button',`record ${state.selection===n.id?'selected':''}`);btn.type='button';
    const content=element('main');content.append(element('strong','',displayNode(n)));
    const description=displayDescription(n);if(description)content.append(element('small','',short(description,140)));
    btn.append(content,element('em','',t(({notion:'conceptKind',valeur:'valueKind',hosted_state:'collectionKind',hosted_file:'fileKind'})[n.kind]||'repairTechnicalValue')));btn.addEventListener('click',()=>focusOn(n.id));container.append(btn);
  }
  target.append(container);
  if((state.page+1)*60<named.length){
    const more=element('button','button ghost',t('more'));more.type='button';
    more.addEventListener('click',()=>{state.page++;render();});target.append(more);
  }
  if(represented.length){
    const details=element('details','reader-unnamed-group');
    details.append(element('summary','',r6T('represented')+' · '+represented.length.toLocaleString(activeUi)));
    const list=element('div','reader-unnamed-list');
    const draw=()=>{list.replaceChildren();for(const n of represented.slice(0,(state.page+1)*60)){
       const b=element('button','reader-unnamed-link',displayNode(n));b.type='button';b.addEventListener('click',()=>focusOn(n.id));list.append(b);
    }};
    draw();details.append(list);
    if((state.page+1)*60<represented.length)details.append(actionButton(t('more'),()=>{state.page++;draw();}));
    target.append(details);
  }
  if(anonymous.length){
    const details=element('details','reader-unnamed-group');
    details.append(element('summary','',fmt('repairGroupMissing',{a:anonymous.length})));
    const p=element('p','reader-muted',t('c1UiUnnamedNumbers'));details.append(p);
    const list=element('div','reader-unnamed-list');
    for(const [index,n] of anonymous.slice(0,30).entries()){
      const btn=element('button','reader-unnamed-link',displayNode(n));btn.type='button';
      btn.addEventListener('click',()=>focusOn(n.id));list.append(btn);
    }
    details.append(list);
    if(anonymous.length>30)details.append(element('p','reader-muted',fmt('repairOtherMissing',{a:anonymous.length-30})));
    target.append(details);
  }
  if(mediaCount){
    const section=element('section','reader-media-summary');
    section.append(element('h3','',t('repairResources')),
      element('p','reader-muted',t('repairResourcesHint')));
    const list=element('ul','reader-media-groups');
    for(const group of mediaGroups)list.append(element('li','',`${t(({images:'repairImages',audio:'repairAudio',video:'repairVideo',documents:'repairAttachments'})[group.key]||'repairResources')} : ${group.count.toLocaleString(uiLocale())}`));
    section.append(list);target.append(section);
  }
  $('truncation').textContent=fmt('registryGraphSummary',{a:Math.min((state.page+1)*60,named.length),b:anonymous.length,c:mediaCount});
}
function evidence(label,value,good=false) {
  const div=element('div','evidence-item');div.append(element('small','',label),element('strong',good?'ok':'',value));return div;
}
function drawTrace(target){
  const d=state.bundle,holder=element('div','evidence');
  holder.append(evidence(t('integrityLabel'),d.verification.byteDigestsVerified?
      t('integrityGood'):t('integrityUnknown'),d.verification.byteDigestsVerified),
    evidence(t('accuracyLabel'),t('accuracyUnknown')),
    evidence(t('publicationLabel'),t('publicationUnknown')));
  holder.append(element('p','subtle-hint',t('integritySummary')));
  target.append(holder);
  $('truncation').textContent=t('integritySummary');
}

async function drawCompare(target){
  const versions=existingRevisions(state.slug).filter(x=>x.revision!==state.revision);
  if(!versions.length){target.append(element('div','empty',t('c1UiCompareNeedRevision')));$('truncation').textContent=t('c1UiCompareNone');return;}
  const old=versions[versions.length-1];const heading=element('p','',`Comparaison entre deux versions de ce Kristal`);target.append(heading);
  try {const other=await loadPack(old); if(state.lens!=='compare')return;
    const identity=(n)=>n.kind+'\u0000'+n.label;
    const a=new Map(state.bundle.nodes.map(n=>[identity(n),n]));const b=new Map(other.nodes.map(n=>[identity(n),n]));
    const added=[...a.keys()].filter(k=>!b.has(k));const removed=[...b.keys()].filter(k=>!a.has(k));
    const changes=[...a.keys()].filter(k=>b.has(k)&&a.get(k).description!==b.get(k).description);
    const diff=element('div','diff-list');
    for(const [label,list,source] of [['Ajoutés',added,a],['Retirés',removed,b],['Métadonnées modifiées',changes,a]]){
      const card=evidence(`${label} (${list.length})`,list.length ? 'Différences visibles dans la projection' : 'Aucune différence détectée');
      for(const k of list.slice(0,24))card.append(element('span','diff-item',short(publicReaderLabel(source.get(k),{viewKind:state.bundle.view_kind}),150)));
      if(list.length>24)card.append(element('span','diff-item',`… ${list.length-24} autres`));
      diff.append(card);
    }target.append(diff);$('truncation').textContent='Comparaison de projections techniques, pas de sens ni de vérité';
  }catch(e){target.append(element('div','empty',`Ancienne version inaccessible : ${e.message}`));}
}
function addDefinition(dl,label,value){ dl.append(element('dt','',label),element('dd','',value)); }
function gitFileLink(bundle,n) {
  const source=bundle.source;
  if(!source||!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(source.repository)||!/^[a-f\d]{40}$/.test(source.commit)||n.kind!=='hosted_file')return null;
  const relative=`kristals/${bundle.slug}/${n.label}`;
  if(!relative.split('/').every(p=>p!=='.'&&p!=='..'&&p.length))return null;
  return `${source.repository}/blob/${source.commit}/${relative.split('/').map(encodeURIComponent).join('/')}`;
}
// C1: static shared-reference navigation, exclusively in a private local preview.
const c1ReferenceWords={
 fr:['Autres Kristals','Référence externe commune déclarée ; les identités locales restent distinctes.','Aucune destination dans cet index.','Index indisponible ou non conforme.','Chargement…'],
 en:['Other Kristals','Shared declared external reference; local identities remain distinct.','No destination in this index.','Index unavailable or invalid.','Loading…'],
 es:['Otros Kristals','Referencia externa común declarada; las identidades locales siguen siendo distintas.','No hay destino en este índice.','Índice no disponible o no válido.','Cargando…'],
 it:['Altri Kristal','Riferimento esterno comune dichiarato; le identità locali rimangono distinte.','Nessuna destinazione in questo indice.','Indice non disponibile o non valido.','Caricamento…'],
 fi:['Muut Kristalit','Yhteinen ilmoitettu ulkoinen viite; paikalliset identiteetit pysyvät erillisinä.','Ei kohdetta tässä hakemistossa.','Hakemisto ei ole saatavilla tai kelvollinen.','Ladataan…'],
 de:['Andere Kristals','Gemeinsame deklarierte externe Referenz; lokale Identitäten bleiben getrennt.','Kein Ziel in diesem Index.','Index nicht verfügbar oder ungültig.','Wird geladen…']
};
let c1ReferenceCache=null;
async function c1LoadReferences(desc){
 if(c1ReferenceCache?.digest===desc.sha256)return c1ReferenceCache.groups;
 if(!/^data\/c1-references-[a-f0-9]{64}\.json$/.test(desc.path)||desc.sha256!==`sha256:${desc.path.slice(19,-5)}`||!Number.isSafeInteger(desc.bytes)||desc.bytes<1||desc.bytes>16*1024*1024)throw Error('Invalid descriptor');
 const res=await fetch('./'+desc.path,{cache:'no-store'});if(!res.ok)throw Error('Unavailable');
 const bytes=await res.arrayBuffer();if(bytes.byteLength!==desc.bytes||`sha256:${await sha256(bytes)}`!==desc.sha256)throw Error('Index integrity');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(data.format!=='light.private-shared-references/1'||data.publication_authorized!==false||data.semantic_authority!==false||!Array.isArray(data.groups)||data.groups.length>50000)throw Error('Index contract');
 const lookupMap=new Map(),seen=new Set();
 for(const group of data.groups){if(!/^Q[1-9]\d*$/.test(group.reference)||seen.has(group.reference)||!Array.isArray(group.targets)||group.targets.length<2||group.targets.length>state.catalog.entries.length)throw Error('Index group');seen.add(group.reference);const slugs=new Set();
  for(const x of group.targets){const row=lookup(x.slug,x.revision);if(!row||row.sha256!==x.pack_sha256||!/^KQ[1-9]\d*$/.test(x.id)||slugs.has(x.slug)||!/^sha256:[a-f0-9]{64}$/.test(x.graph_sha256)||!/^sha256:[a-f0-9]{64}$/.test(x.crosswalk_sha256)||typeof x.namespace!=='string'||!x.namespace)throw Error('Index target');slugs.add(x.slug);const k=JSON.stringify([x.slug,x.revision,x.id]);if(lookupMap.has(k))throw Error('Ambiguous index target');lookupMap.set(k,group);}
 }
 c1ReferenceCache={digest:desc.sha256,groups:lookupMap};return lookupMap;
}
function c1DrawReferences(){
 const old=$('c1-shared-references');if(old)old.remove();
 const desc=state.catalog?.c1_shared_references;
 if(state.catalog?.lexical_source!=='dik-private-local-candidates-v1'||!['127.0.0.1','localhost'].includes(location.hostname)||!desc||!isKnowledge()||state.lens!=='constellation')return;
 const n=state.bundle.nodes.find(x=>x.id===state.selection&&x.kind==='notion'&&!x.technical_identifier);if(!n||!/^KQ[1-9]\d*$/.test(n.id))return;
 const source=JSON.stringify([state.slug,state.revision,n.id]);const words=c1ReferenceWords[activeUi]||c1ReferenceWords.en;
 const section=element('section','search-languages');section.id='c1-shared-references';
 const detail=element('details','');const summary=element('summary','',words[0]);const body=element('div','search-language-content');body.setAttribute('aria-live','polite');detail.append(summary,body);section.append(detail);$('graph-controls').after(section);
 detail.addEventListener('toggle',async()=>{if(!detail.open||body.dataset.loaded)return;body.dataset.loaded='yes';body.textContent=words[4];try{
  const index=await c1LoadReferences(desc);if(!section.isConnected)return;const g=index.get(source);body.replaceChildren(element('p','',words[1]));
  if(!g){body.append(element('p','',words[2]));return;}
  const list=element('ul','');for(const target of g.targets.filter(x=>x.slug!==state.slug)){
   const row=lookup(target.slug,target.revision),link=element('a','',displayKristalTitle(row.slug,row.title));const url=new URL(location.href);url.search='';url.hash='';
   for(const [k,v] of Object.entries({ui:activeUi,k:target.slug,r:target.revision,focus:target.id,lens:'constellation',ids:'1',n:String(state.satellites)}))url.searchParams.set(k,v);
   if(state.requestedLocale===null)url.searchParams.set('lang','original');else if(state.requestedLocale!=='auto')url.searchParams.set('lang',state.requestedLocale);
   link.href=url.toString();const li=element('li','');li.append(link);list.append(li);
  }body.append(list,element('small','',`Wikidata ${g.reference} · exactMatch / accepted`));
 }catch{if(section.isConnected)body.textContent=words[3];}});
}

function drawInspection(){
  const target=$('inspection');target.replaceChildren();const d=state.bundle;
  const n=d.nodes.find(x=>x.id===state.selection);
  if (!n){target.append(element('p','',t('chooseNode')));return;}
  const inspectorTitle=d.view_kind==='derived-hosting-navigation'
    ? displayDocumentTitle(n)
    : displayNode(n);
  const titleNode=element('h3','',inspectorTitle);titleNode.tabIndex=-1;
  if(documentReading(n)?.title)titleNode.title=documentReading(n).title;
  target.append(element('span','kind',r6RepresentedNode(n)?r6T(r6Record(n.id).mode==='STRUCTURED'?'structured':r6Record(n.id).mode==='DISPLAY_ONLY'?'representation':'fallback'):(['notion','valeur','hosted_state','hosted_file'].includes(n.kind)?t({notion:'conceptKind',valeur:'valueKind',hosted_state:'collectionKind',hosted_file:'fileKind'}[n.kind]):publicNodeKind(n.kind))),titleNode);
  const typed=r6Record(n.id);
  if(isKnowledge()&&typed){
    const used=state.r6EffectiveNodes?.get(n.id)||typed;
    const friendlySource=({DIK_OPERATIONAL_V5:'diK V5',DIK_R7_INTERNAL_ATTESTED:'diK R7',WIKIDATA_V6_MIRROR:'Wikidata V6',KRISTAL_CATALOG:'Kristal'})[used.source_kind]||'diK';
    const evidence=element('p','subtle-hint',r6T('source')+' : '+friendlySource+(used.effective_locale?' · '+used.effective_locale:''));

    target.append(evidence);
    if(typed.mode==='STRUCTURED'){
      const detail=[typed.value_type?r6T('type')+' : '+typed.value_type:null,typed.shape_kind?r6T('shape')+' : '+typed.shape_kind:null,r6T('unavailable')].filter(Boolean).join(' · ');
      target.append(element('p','subtle-hint',detail));
    }else if(typed.mode==='DISPLAY_ONLY'||typed.mode==='AUTHORIZED_FALLBACK')target.append(element('p','subtle-hint',formatRepresentation(typed,activeUi,state.locale,null)));
  }
  const localizedDefinition=state.localized?.get(n.id)?.definition;
  const documentary=d.view_kind==='derived-hosting-navigation';
  if(documentary && n.kind==='hosted_file' && n.label!==inspectorTitle)target.append(element('p','subtle-hint',n.label));
  const description=documentReading(n)?.excerpt || (documentary?'':displayDescription(n));
  if(description){if(documentReading(n)?.excerpt)target.append(element('small','c1-original-document',documentReading(n).c1Candidate?t('candidateDocument'):t('originalDocument')));target.append(element('p',localizedDefinition?'node-definition':'node-description',description));}
  const sourceLexical=state.localized?.get(n.id)?.provenance;
  if(publicSourceMode()&&sourceLexical?.review_status==='public_source'){
    const m=/^wikidata:([QP][1-9]\d*)@(\d+)$/.exec(sourceLexical.source_refs[0]);
    if(m){const p=element('p','subtle-hint',t('publicSourceOnly')+' ');const a=element('a','',`Wikidata ${m[1]}`);a.href=`https://www.wikidata.org/wiki/Special:EntityData/${m[1]}.json?revision=${m[2]}`;a.target='_blank';a.rel='noopener noreferrer';a.dataset.lexicalSource='wikidata';p.append(a);target.append(p);}
  }
  const documented=documentReading(n);
  if(documented?.sections?.length){const p=element('p','v20-inspector-outline',t('sections')+' : '+documented.sections.slice(0,4).map(x=>x.title).join(' · '));target.append(p);}
  if(d.view_kind==='derived-hosting-navigation')target.append(element('p','subtle-hint',
    t('listedDocNote')));

  if(isKnowledge() && isUnnamedForVisitor(n))target.append(element('p','subtle-hint',t('unnamedNote')));
  if(state.locale && n.kind==='notion' && originalLabel(n) && !state.localized?.has(n.id)) target.append(element('p','subtle-hint',t('readingFallback')));
  if(n.period||n.source){const info=element('dl','public-node-facts');
    if(n.period&&!isOpaqueReaderText(n.period))addDefinition(info,/^\d{4}$/.test(String(n.period))?t('repairYear'):t('repairPeriod'),n.period);
    if(n.source&&!isOpaqueReaderText(n.source))addDefinition(info,t('sourceHeading'),n.source);
    target.append(info);
  }
  const nodeById=new Map(d.nodes.map(x=>[x.id,x]));
  const sourceRelations=(d.view_kind==='derived-semantic-preview'||isKnowledge() ? d.edges : [])
    .filter(e=>e.from===n.id||e.to===n.id);
  const related=sourceRelations.filter(e=>{
    const other=nodeById.get(e.from===n.id?e.to:e.from);
    return other && !other.technical_identifier && !isReferenceOrMachineValue(other) &&
      (state.showUnnamed || !isKnowledge() || r6IsNamed(other,{
        localizedLabel:state.localized?.get(other.id)?.label,requireReviewed:false
      }));
  });
  const grouped=sourceRelations.filter(e=>{
    const other=nodeById.get(e.from===n.id?e.to:e.from);
    return other && !other.technical_identifier && !related.includes(e);
  });
  if(isKnowledge()){
    const outbound=sourceRelations.filter(e=>e.from===n.id).length;
    const inbound=sourceRelations.filter(e=>e.to===n.id).length;
    const stats=element('section','v19-inspector-facts');
    stats.append(element('h4','',t('connections')),
      element('p','',`${t('outgoing')} : ${outbound} · ${t('incoming')} : ${inbound}`));
    if(!description && !localizedDefinition)stats.append(element('p','reader-muted',
      t('repairNoDefinition')));
    target.append(stats);
  }
  if(related.length){
    target.append(element('h4','relation-heading',`${t('related')} (${related.length.toLocaleString(uiLocale())})`));
    const list=element('div','relation-list');
    const addRelation=(edge)=>{
      const other=nodeById.get(edge.from===n.id?edge.to:edge.from);
      if(!other)return;
      const button=element('button','relation-entry');button.type='button';
      button.append(element('strong','',displayNode(other)),
        element('small','',`${edge.from===n.id?'↗ '+t('outgoing'):'↙ '+t('incoming')} · ${displayRelation(edge.relation)}`));
      button.addEventListener('click',()=>focusOn(other.id));list.append(button);
    };
    for(const edge of related.slice(0,8))addRelation(edge);
    target.append(list);
    if(related.length>8){
      const more=element('details','more-relations');more.append(element('summary','',fmt('repairMoreLinks',{a:related.length-8})));
      const holder=element('div','relation-list');const load=element('button','link-button',fmt('repairMoreLinks',{a:40}));load.type='button';
      let offset=8;
      const append=()=>{
        const limit=Math.min(related.length,offset+40);
        // The same relation entries, built only when the visitor requests them.
        for(const edge of related.slice(offset,limit)){
          const other=nodeById.get(edge.from===n.id?edge.to:edge.from);
          if(!other)continue;
          const button=element('button','relation-entry');button.type='button';
          button.append(element('strong','',displayNode(other)),element('small','',`${edge.from===n.id?'↗ '+t('outgoing'):'↙ '+t('incoming')} · ${displayRelation(edge.relation)}`));
          button.addEventListener('click',()=>focusOn(other.id));holder.append(button);
        }
        offset=limit;load.hidden=offset>=related.length;
      };
      more.addEventListener('toggle',()=>{if(more.open&&!more.dataset.loaded){more.dataset.loaded='1';append();}});
      load.addEventListener('click',append);more.append(holder,load);target.append(more);
    }
  } else if(isKnowledge()) target.append(element('p','subtle-hint',t('c1UiNoNamedDirect')));
  if(isKnowledge() && grouped.length){
    const mediaLinks=grouped.filter(e=>isReferenceOrMachineValue(nodeById.get(e.from===n.id?e.to:e.from))).length;
    if(grouped.length>mediaLinks)target.append(element('p','reader-grouped-hint',
      fmt('repairGroupedLinks',{a:grouped.length-mediaLinks})));
    if(mediaLinks)target.append(element('p','reader-grouped-hint',
      fmt('repairMediaLinks',{a:mediaLinks})));
  }
  if(d.view_kind==='derived-hosting-navigation'){
    const link=gitFileLink(d,n);
    if(link){const a=element('a','inspector-action',t('sourceLink'));
      a.href=link;a.target='_blank';a.rel='noopener noreferrer';target.append(a);}
  }
  if(d.source?.repository){const issue=element('a','inspector-action',t('reportProblem'));
    const title=`Konstellation Light · ${displayKristalTitle(d.slug,d.title)} · ${short(displayNode(n),70)}`;
    const here=new URL(location.pathname,location.origin);
    here.searchParams.set('k',d.slug);here.searchParams.set('r',d.revision);here.searchParams.set('lens',state.lens);here.searchParams.set('n',String(state.satellites));here.searchParams.set('focus',n.id);
    if(state.showUnnamed)here.searchParams.set('ids','1');
    const body=`Révision: ${d.revision}\nState ref: ${d.state_ref}\nSurface digest: ${d.surface_digest}\nEntité: ${n.id}\nLien: ${here.href}\n\nObservation (à compléter) :`;
    issue.href=`${d.source.repository}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    issue.target='_blank';issue.rel='noopener noreferrer';target.append(issue);
  }
}

function selectionDescriptor() {
 const d=state.bundle;
 return { format:'konstellation.light-selection/1.0', note:'Sélection de navigation dérivée, sans engagement sémantique',slug:d.slug,revision:d.revision,
  state_ref:d.state_ref,surface_digest:d.surface_digest,lens:state.lens,focus:state.selection,query:state.query,satellites:state.satellites };
}
async function main(){
  if(!['127.0.0.1','localhost'].includes(location.hostname)){document.body.textContent=t('repairPrivateNotice');return;}
  $('share').hidden=true;
  // Local preview is a live view of a rebuilt folder, not a PWA deployment.
  // A service worker registered by an older Light version can answer a missing
  // bundle with a network error. Unregister only for the loopback preview.
  if (['127.0.0.1', 'localhost'].includes(location.hostname) && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration('./');
      if (registration) await registration.unregister();
      if (navigator.serviceWorker.controller && sessionStorage.getItem('konstellation-light-sw-reset') !== '1') {
        sessionStorage.setItem('konstellation-light-sw-reset', '1');
        location.reload();
        return;
      }
      if (!navigator.serviceWorker.controller) sessionStorage.removeItem('konstellation-light-sw-reset');
    } catch { /* The local reader must still work if service workers are unavailable. */ }
  }
  const params=new URLSearchParams(location.search);
  state.requestedCategory=(params.get('cat')||'').slice(0,40);
  state.embed=params.get('embed')==='1';document.documentElement.classList.toggle('embed',state.embed);
  const back=params.get('retour');
  if(back && /^\/eleve\/(?:[a-z0-9._~!$&'()*+,;=:@%\/?-]*)$/i.test(back) && !back.includes('//')){ $('back-ekole').href=back; $('back-ekole').hidden=false; }
  else if(location.pathname.includes('/eleve/konstellation/')){ $('back-ekole').href='../'; $('back-ekole').hidden=false; }
  state.query=(params.get('q')||'').slice(0,250);$('search').value=state.query;
  const requestedReading=params.get('lecture')||'';
  state.readingId=/^lecture-scene-(?:0[1-9]|1[0-9]|20)$/.test(requestedReading)?requestedReading:null;
  state.autoLens=!params.has('lens');
  state.lens=['discover','constellation','registry','trace','compare'].includes(params.get('lens'))?params.get('lens'):'constellation';
  state.selection=params.get('focus'); state.satellites=Math.min(8,clampSatellites(params.get('n')||6));
  state.neighborPage=Math.max(0,Math.min(999,Number.parseInt(params.get('pg')||'0',10)||0));
  state.overviewOpen=!params.has('focus');
  state.showUnnamed=params.get('ids')==='1';$('show-unnamed').checked=state.showUnnamed;
  state.requestedLocale=params.get('lang')==='original'?null:priorityLocale(params.get('lang'))||'auto';
  try {
    const res=await fetch('./data/catalog.json',{cache:'no-cache'});if(!res.ok)throw Error('Catalogue indisponible');
    const catalog=await res.json();
    if(catalog.format!=='konstellation.light-catalog/1.0'||!Array.isArray(catalog.entries)||catalog.entries.length===0||catalog.entries.length>1000)throw Error('Catalogue invalide');
    if(catalog.lexical_source!=='dik-private-local-candidates-v1'||catalog.federated_private!==true||catalog.publication_authorized!==false||catalog.r4_lexical_candidate!==true||catalog.r6_typed_candidate!==true)throw Error('Private federated candidate required');
    state.catalog=catalog;
    $('share').hidden=true; if($('export'))$('export').hidden=true; $('offline').hidden=true;
    const first=catalog.entries[0];const slug=catalog.entries.some(x=>x.slug===params.get('k'))?params.get('k'):first.slug;
    const revision=lookup(slug,params.get('r'))?params.get('r'):existingRevisions(slug).at(-1).revision;
    await setChoice(slug,revision,{keepFocus:true});
  }catch(e){showFailure(e);}
}
$('ui-language').addEventListener('change',()=>{const next=priorityLocale($('ui-language').value);if(!next||next===activeUi)return;try{localStorage.setItem(UI_PREF_KEY,next);}catch{}const url=new URL(location.href);url.searchParams.set('ui',next);location.assign(url.toString());});
$('collection').addEventListener('change',()=>{const s=$('collection').value;state.readingId=null;state.page=0;state.docCategory=null;state.requestedCategory=null;state.autoLens=true;state.lens='constellation';state.query='';$('search').value='';setChoice(s,existingRevisions(s).at(-1).revision);});
$('revision').addEventListener('change',()=>{state.page=0;setChoice(state.slug,$('revision').value);});
$('localization').addEventListener('change',async()=>{
  const selected=$('localization').value;
  if(r3DocumentScope(state.slug)){
    const bundle=state.bundle, row=lookup(state.slug,state.revision),generation=++displayGeneration;
    state.documentTranslation=null;state.documentOriginal=true;render();
    try{
      const desired=selected==='auto'?activeUi:selected||null;
      const next=await r3DocumentReading(row,bundle,desired);
      if(generation!==displayGeneration||bundle!==state.bundle)return;
      state.documentTranslation=next;state.documentOriginal=!next;state.requestedLocale=selected==='auto'?'auto':selected||null;
      $('localization-status').textContent=next?t('candidateReadingNotice'):t('repairPrivateDocOriginal');
      state.page=0;state.neighborPage=0;render();urlState();
    }catch(e){if(generation!==displayGeneration||bundle!==state.bundle)return;state.requestedLocale=null;$('localization').value='';$('localization-status').textContent=t('c1UiLanguageRefused');notify(t('c1UiLanguageRefused'));render();urlState();}
    return;
  }
  try{const desired=selected==='auto'?(isKnowledge()||currentDescriptors()[activeUi]?activeUi:null):selected||null;if(!await loadLocalization(desired))return;state.requestedLocale=selected==='auto'?'auto':state.locale;state.documentOriginal=selected==='';
    $('localization-status').textContent=state.locale?(privateMode()?r6T('private'):t('repairLocalePolicy')):(selected==='auto'&&privateMode()&&!isKnowledge()?t('repairPrivateDocOriginal'):t('originalWords'));
    state.page=0;state.neighborPage=0;render();urlState();
  }catch(e){$('localization-status').textContent=t('c1UiLanguageRefused');notify(t('c1UiLanguageRefused'));console.warn('Language resource refused',e);
    $('localization').value=state.requestedLocale==='auto'?'auto':state.locale||'';}
});
$('show-unnamed').addEventListener('change',()=>{
  state.showUnnamed=$('show-unnamed').checked;
  if(!state.showUnnamed && isKnowledge() && isUnnamedForVisitor(state.bundle?.nodes.find(n=>n.id===state.selection))){
    const named=state.bundle.nodes.find(n=>!n.technical_identifier&&!isUnnamedForVisitor(n));
    if(named){state.selection=named.id;state.history=[named.id];state.autoFocus=false;}
  }
  state.page=0;state.neighborPage=0;render();urlState();
});
for(const btn of document.querySelectorAll('[data-lens]'))btn.addEventListener('click',()=>{state.autoLens=false;state.lens=btn.dataset.lens;state.page=0;state.neighborPage=0;render();urlState();});
$('search').addEventListener('input',()=>{state.query=$('search').value.slice(0,250);state.page=0;state.neighborPage=0;refreshSearch();});
$('search-language-add').addEventListener('change',()=>{const tag=priorityLocale($('search-language-add').value);if(tag&&Object.keys(currentDescriptors()).some(x=>priorityLocale(x)===tag)&&searchTags().length<PRIORITY_LANGUAGES.length&&!searchTags().includes(tag)){searchExtras.push(tag);saveSearchExtras();state.page=0;refreshSearch();}});
$('search-language-reset').addEventListener('click',()=>{searchExtras=[];originalSearchOverride=null;saveSearchExtras();state.page=0;refreshSearch();});
$('search-original').addEventListener('change',()=>{originalSearchOverride=$('search-original').checked;state.page=0;refreshSearch();});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && state.portraitId){e.preventDefault();document.querySelector('.node-portrait-card .portrait-close')?.click();}});
$('satellites').addEventListener('input',()=>{state.satellites=Math.min(8,clampSatellites($('satellites').value));state.neighborPage=0;render();urlState();});
$('map-fullscreen')?.addEventListener('click',async()=>{
  const map=document.querySelector('#visual .v19-map-stage');if(!map)return;
  try{if(document.fullscreenElement)await document.exitFullscreen();else await map.requestFullscreen();}
  catch{notify(t('fullscreenUnavailable'));}
});
$('graph-back').addEventListener('click',()=>{
  if(state.bundle?.view_kind==='derived-hosting-navigation' && state.docCategory){
    state.docCategory=null;state.selection=state.bundle.nodes.find(n=>n.kind==='hosted_state')?.id||null;
    state.history=state.selection?[state.selection]:[];state.neighborPage=0;render();urlState();return;
  }
  if(state.history.length<2)return;state.history.pop();state.selection=state.history.at(-1);state.neighborPage=0;render();urlState();
});
$('graph-home').addEventListener('click',()=>{
  state.overviewOpen=true;state.neighborPage=0;
  if(!state.bundle)return;
  if(state.bundle.view_kind==='derived-hosting-navigation'){
    state.docCategory=null;state.selection=state.bundle.nodes.find(n=>n.kind==='hosted_state')?.id||state.bundle.nodes[0]?.id;
    state.history=state.selection?[state.selection]:[];state.neighborPage=0;render();urlState();return;
  }
  const nodes=state.bundle.nodes;const edges=readableKnowledgeEdges(nodes,state.bundle.edges,'');
  const eligible=nodes.filter(n=>!n.technical_identifier&&!isReferenceOrMachineValue(n));
  const id=readerConnectedNamedFocus(eligible,edges,{localized:state.localized,requireReviewed:false}) || connectedEntry(eligible,edges);
  const home=nodes.find(n=>n.id===id)||eligible[0]||nodes[0];if(home)focusOn(home.id);
});
$('reset').addEventListener('click',()=>{state.neighborPage=0;state.page=0;state.query='';$('search').value='';refreshSearch();});
$('share').addEventListener('click',async()=>{urlState();try{await navigator.clipboard.writeText(location.href);notify('Lien de navigation copié.');}catch{notify(`Copiez l’URL du navigateur pour partager la vue.`);}});
$('export')?.addEventListener('click',()=>{if(!state.bundle)return;const text=JSON.stringify(selectionDescriptor(),null,2)+'\n';
 const href=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=element('a');a.href=href;a.download='konstellation-light-selection.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),3000);notify(t('repairExported'));});
$('offline').addEventListener('click',async()=>{
 if(['127.0.0.1','localhost'].includes(location.hostname)){notify(t('repairOfflineLocal'));return;}
 if(!('serviceWorker' in navigator)){notify(t('c1UiOfflineUnavailable'));return;}
 try{const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;
 const row=lookup(state.slug,state.revision);const worker=reg.active||reg.waiting||reg.installing;
 worker?.postMessage({type:'KEEP',urls:['./data/catalog.json',`./${row.path}`,...new Set([...(state.locale&&row.localizations?.[state.locale]?[`./${row.localizations[state.locale].path}`]:[]),...(state.locale&&row.localizations?.en?[`./${row.localizations.en.path}`]:[]),...selectedDescriptors(searchTags(),row.localizations||{}).map(x=>`./${x.descriptor.path}`)])]});notify(t('repairOfflineReady'));}
 catch(e){notify(t('c1UiOfflineUnavailable'));}
});
const networkStatus = () => { $('mode-label').textContent = navigator.onLine ? t('readOnly') : t('repairOffline'); };
window.addEventListener('online',networkStatus);window.addEventListener('offline',networkStatus);networkStatus();
window.addEventListener('popstate',()=>location.reload());
main();
