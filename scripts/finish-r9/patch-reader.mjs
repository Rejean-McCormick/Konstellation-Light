import fs from 'node:fs';
export function patchReader(s){
 const once=(a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+a.length)>=0)throw Error('Reader anchor differs: '+a.slice(0,80));s=s.slice(0,i)+b+s.slice(i+a.length)};
 const range=(a,b,replacement='')=>{const x=s.indexOf(a),y=s.indexOf(b,x+1);if(x<0||y<0)throw Error('Reader range differs: '+a);s=s.slice(0,x)+replacement+s.slice(y)};
 range('// A candidate translation is a presentation only.', 'const $ =');
 range('const R3_DOCUMENTS=', 'const documentReading =', 'const activeReading = () => state.bundle?.reading;\n');
 once("tags=r3DocumentScope(state.slug)?Object.keys(R3_DOCUMENTS).sort():Object.keys(eligibleDescriptors(row?.localizations||{})).sort()", "tags=isKnowledge()?PRIORITY_LANGUAGES.slice().sort():[]");
 range('  if(r3DocumentScope(state.slug)){','  $(\'localization-status\').textContent=tags.length');
 once("    : (state.documentTranslation?t('candidateReadingNotice'):(privateMode()&&!isKnowledge()?t('repairPrivateDocOriginal'):t('noReviewed')));","    : finishText('documentOnly');");
 range('    state.documentTranslation=null;state.documentOriginal=state.requestedLocale===null;', '    if (!keepFocus)');
 range("  if(r3DocumentScope(state.slug)){", "  try{const desired=selected==='auto'?");
 once("state.documentOriginal=selected==='';",""); 
 once("t('sourceLangNotice')+(state.documentTranslation&&!state.documentOriginal?' '+t('candidateReadingNotice'):'')","finishText('languageNote')");
 once("const reading=(!state.documentOriginal&&state.documentTranslation)||state.bundle.reading;","const reading=state.bundle.reading;");
 once("  if(state.documentTranslation)intro.append(actionButton(t(state.documentOriginal?'viewTranslatedDocs':'viewOriginalDocs'),()=>{state.documentOriginal=!state.documentOriginal;render();},'button ghost'));\n","");
 once("reading.c1OverviewCandidate?t('candidateDocument'):originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))","originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))");
 once("t(reading.c1Candidate?'candidateReadingNotice':'sourceTextNote')","t('sourceTextNote')");
 once("topic.c1Candidate?t('candidateDocument'):originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))","originalDocumentLabel(reading.documents.find(d=>d.path===reading.overview_path))");
 once("d.c1Candidate?t('candidateDocument'):originalDocumentLabel(d)","originalDocumentLabel(d)");
 once('function drawDiscover(target){',`const finishWords={
 fr:{languageNote:'Projection des connaissances existantes. Les documents sources restent accessibles séparément.',documentOnly:'Inventaire documentaire : aucune projection sémantique raccordée à cette vue.',projection:'Notions disponibles dans la projection',sources:'Consulter les documents sources (originaux)',openDocs:'Explorer les fichiers',empty:'Aucune notion libellée disponible dans cette langue.',private:'Fédération Kristal · consultation locale privée · publication non autorisée'},
 en:{languageNote:'Projection of existing knowledge. Source documents remain separately accessible.',documentOnly:'Document inventory: no semantic projection connected to this view.',projection:'Concepts available in the projection',sources:'Read source documents (originals)',openDocs:'Explore files',empty:'No labelled concept is available in this language.',private:'Kristal federation · private local reading · publication not authorized'},
 es:{languageNote:'Proyección del conocimiento existente. Los documentos fuente se consultan por separado.',documentOnly:'Inventario documental: ninguna proyección semántica conectada a esta vista.',projection:'Conceptos disponibles en la proyección',sources:'Consultar los documentos fuente (originales)',openDocs:'Explorar archivos',empty:'No hay conceptos con etiqueta disponibles en este idioma.',private:'Federación Kristal · consulta local privada · publicación no autorizada'},
 it:{languageNote:'Proiezione delle conoscenze esistenti. I documenti fonte sono consultabili separatamente.',documentOnly:'Inventario documentale: nessuna proiezione semantica connessa a questa vista.',projection:'Concetti disponibili nella proiezione',sources:'Consultare i documenti fonte (originali)',openDocs:'Esplorare i file',empty:'Nessun concetto con etichetta disponibile in questa lingua.',private:'Federazione Kristal · consultazione locale privata · pubblicazione non autorizzata'},
 fi:{languageNote:'Olemassa olevan tiedon projektio. Lähdeasiakirjat ovat luettavissa erikseen.',documentOnly:'Asiakirjaluettelo: tähän näkymään ei ole liitetty semanttista projektiota.',projection:'Projektiossa käytettävissä olevat käsitteet',sources:'Lue lähdeasiakirjat (alkuperäiset)',openDocs:'Selaa tiedostoja',empty:'Tällä kielellä ei ole saatavilla nimettyjä käsitteitä.',private:'Kristal-federaatio · yksityinen paikallinen luku · julkaisu ei ole sallittu'},
 de:{languageNote:'Projektion vorhandenen Wissens. Quelldokumente sind separat zugänglich.',documentOnly:'Dokumentenverzeichnis: Mit dieser Ansicht ist keine semantische Projektion verbunden.',projection:'In der Projektion verfügbare Begriffe',sources:'Quelldokumente lesen (Originale)',openDocs:'Dateien erkunden',empty:'Keine benannten Begriffe in dieser Sprache verfügbar.',private:'Kristal-Föderation · private lokale Ansicht · Veröffentlichung nicht gestattet'}
};
const finishText=k=>(finishWords[activeUi]||finishWords.en)[k];
function drawDiscover(target){
  const panel=element('section','v20-intro');
  if(isKnowledge()){
    panel.append(element('h3','',finishText('projection')));
    const nodes=state.bundle.nodes.filter(n=>n.kind==='notion'&&!n.technical_identifier&&!isReferenceOrMachineValue(n)&&!r6RepresentedNode(n)&&(state.locale?fallbackLabel(state.localized?.get(n.id)):originalLabel(n)));
    const grid=element('div','v20-topic-grid');
    for(const n of nodes.slice(0,12))grid.append(actionButton(displayNode(n),()=>{state.autoLens=false;state.lens='constellation';focusOn(n.id);}));
    if(nodes.length)panel.append(grid);else panel.append(element('p','',finishText('empty')));
    panel.append(actionButton(t('openMap'),()=>{state.autoLens=false;state.lens='constellation';render();urlState();},'button accent'));
  }else{
    panel.append(element('p','',finishText('documentOnly')),actionButton(finishText('openDocs'),()=>{state.autoLens=false;state.lens='registry';render();urlState();},'button accent'));
  }
  target.append(panel);
  if(state.bundle.reading?.documents?.length){
    const details=element('details','v20-section');
    details.append(element('summary','',finishText('sources')));
    const body=element('div','');details.append(body);
    if(state.readingId){details.open=true;drawSourceDocuments(body);}
    else details.addEventListener('toggle',()=>{if(details.open&&!body.childNodes.length)drawSourceDocuments(body);});
    target.append(details);
  }
  $('truncation').textContent=t('noticeBody');
}
function drawSourceDocuments(target){`);
 once("discover: [t('discover'), t('discoverHint')],","discover: [t('discover'), isKnowledge()?finishText('languageNote'):finishText('documentOnly')],");
 once("const parts=[...('kristals/'+state.bundle.slug+'/'+relative).split('/')];","const prefix=lookup(state.bundle.slug,state.bundle.revision)?.finish_source_prefix;if(typeof prefix!=='string')return null;const parts=(prefix+relative).split('/');");
 once("  const relative=`kristals/\${bundle.slug}/\${n.label}`;","  const prefix=lookup(bundle.slug,bundle.revision)?.finish_source_prefix;if(typeof prefix!=='string')return null;const relative=prefix+n.label;");
 once("catalog.r6_typed_candidate!==true)","catalog.r6_typed_candidate!==true||catalog.finish_r9!==true)");
 // Do not claim qualification or serve an offline private site.
 once("translateShell(document,activeUi);", "translateShell(document,activeUi);\nfor(const e of document.querySelectorAll('h2,h3,legend,label,span,strong'))if(!e.childElementCount&&e.textContent.trim()==='Language')e.textContent=({fr:'Langue',en:'Language',es:'Idioma',it:'Lingua',fi:'Kieli',de:'Sprache'})[activeUi];");
 once("if(d.source?.repository){const issue=", "if(!privateMode()&&d.source?.repository){const issue=");
 once("function sourceSearchEnabled(){return originalSearchOverride===null ? (privateMode()||!searchTags().some(tag=>Object.hasOwn(currentDescriptors(),tag))) : originalSearchOverride===true;}","function sourceSearchEnabled(){return originalSearchOverride===null ? !isKnowledge() : originalSearchOverride===true;}");
 once("Boolean(state.documentOriginal)","true");
 once("t('repairPrivateDocOriginal'):t('originalWords')","finishText('documentOnly'):t('originalWords')");
 once("if(state.autoLens)state.lens=(data.reading?.documents?.length && (hosting || namedEdges<2)) ? 'discover' : defaultReaderLens(data,{localized:state.localized,requireReviewed:false});","if(state.autoLens)state.lens='discover';");

 if(/R3_DOCUMENTS|r3DocumentReading|documentTranslation|projectCandidateReading|r7-doc/.test(s))throw Error('Translation residue in reader');
 return s;
}
if(process.argv[1]?.endsWith('patch-reader.mjs')&&process.argv.length===4)fs.writeFileSync(process.argv[3],patchReader(fs.readFileSync(process.argv[2],'utf8')));
