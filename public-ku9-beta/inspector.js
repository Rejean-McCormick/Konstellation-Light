// PUBLIC KU9 ADAPTATION A: static read-only summary. No gateway or new fetch.
const publicInspectorWords = {
  fr:['Comprendre','Explorer','Sources','Description Wikidata (pas une définition native)','Texte localisé revu (dérivé)','Alias déclarés','Aucune donnée admise pour cette section.','Relations projetées','Sections du document public','Identité contextuelle','Surface vérifiée','Source lexicale','Résumé de lecture publique'],
  en:['Understand','Explore','Sources','Wikidata description (not a native definition)','Reviewed localized text (derived)','Declared aliases','No admitted data for this section.','Projected relations','Public document sections','Contextual identity','Verified surface','Lexical source','Public reading summary'],
  es:['Comprender','Explorar','Fuentes','Descripción de Wikidata (no es una definición nativa)','Texto localizado revisado (derivado)','Alias declarados','No hay datos admitidos para esta sección.','Relaciones proyectadas','Secciones del documento público','Identidad contextual','Superficie verificada','Fuente léxica','Resumen de lectura pública'],
  it:['Comprendere','Esplorare','Fonti','Descrizione Wikidata (non una definizione nativa)','Testo localizzato revisionato (derivato)','Alias dichiarati','Nessun dato ammesso per questa sezione.','Relazioni proiettate','Sezioni del documento pubblico','Identità contestuale','Superficie verificata','Fonte lessicale','Riepilogo di lettura pubblica'],
  fi:['Ymmärrä','Tutki','Lähteet','Wikidata-kuvaus (ei natiivi määritelmä)','Tarkistettu lokalisoitu teksti (johdettu)','Ilmoitetut vaihtoehtoiset nimet','Ei hyväksyttyä aineistoa tähän osioon.','Projisoidut suhteet','Julkisen asiakirjan osiot','Kontekstuaalinen identiteetti','Tarkistettu pinta','Leksikaalinen lähde','Julkisen lukemisen yhteenveto'],
  de:['Verstehen','Erkunden','Quellen','Wikidata-Beschreibung (keine native Definition)','Geprüfter lokalisierter Text (abgeleitet)','Deklarierte Aliasnamen','Keine zugelassenen Daten für diesen Abschnitt.','Projizierte Beziehungen','Abschnitte des öffentlichen Dokuments','Kontextbezogene Identität','Geprüfte Oberfläche','Lexikalische Quelle','Öffentliche Leseübersicht']
};
function drawPublicKnowledgeSummary(target,d,n){
  const w=publicInspectorWords[activeUi]||publicInspectorWords.en;
  const root=element('section','ku9-public-summary');root.setAttribute('aria-label',w[12]);
  const tabs=element('div','ku9-public-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',w[12]);root.append(tabs);
  const buttons=[],panels=[];
  const field=(panel,label,value)=>{if(value===null||value===undefined||value==='')return;const h=element('h4','',label);const p=element('p','',value);panel.append(h,p);};
  for(let i=0;i<3;i++){
    const b=element('button','',w[i]);b.type='button';b.id=`ku9-public-tab-${i}`;b.setAttribute('role','tab');b.setAttribute('aria-controls',`ku9-public-panel-${i}`);tabs.append(b);buttons.push(b);
    const p=element('div','ku9-public-panel');p.id=`ku9-public-panel-${i}`;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);p.tabIndex=0;root.append(p);panels.push(p);
  }
  const select=(i,focus=false)=>{buttons.forEach((b,j)=>{b.tabIndex=i===j?0:-1;b.setAttribute('aria-selected',String(i===j));panels[j].hidden=i!==j;});if(focus)buttons[i].focus();};
  buttons.forEach((b,i)=>{b.addEventListener('click',()=>select(i,true));b.addEventListener('keydown',e=>{const j={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];if(j!==undefined){e.preventDefault();select(j,true);}});});
  const entry=state.localized?.get(n.id), prov=entry?.provenance;
  const lexical=publicSourceMode()&&prov?.review_status==='public_source'&&prov.provider==='wikidata';
  const reviewed=prov?.review_status==='reviewed';
  if(lexical||reviewed){
    field(panels[0],`${lexical?w[3]:w[4]} (${state.locale})`,publicReaderDescription(entry.definition));
    if(Array.isArray(entry.aliases)&&entry.aliases.length)field(panels[0],`${w[5]} (${state.locale})`,entry.aliases.join(' · '));
  }
  if(!panels[0].childElementCount)panels[0].append(element('p','',w[6]));
  if(n.kind==='notion'||n.kind==='valeur')field(panels[1],w[7],String(d.edges.filter(e=>e.from===n.id||e.to===n.id).length));
  // Only original public documents, never the private candidate translation.
  const doc=d.reading?.documents?.find(x=>n.kind==='hosted_file'&&x.path===n.label);
  if(doc?.sections?.length)field(panels[1],w[8],doc.sections.map(x=>x.title).join(' · '));
  if(!panels[1].childElementCount)panels[1].append(element('p','',w[6]));
  field(panels[2],w[9],`${d.slug} · ${d.revision} · ${n.id}`);
  field(panels[2],w[10],d.surface_digest);
  if(lexical||reviewed)field(panels[2],w[11],`${prov.provider} · ${(prov.source_refs||[]).join(' · ')}`);
  if(doc)field(panels[2],w[8],`${doc.path} · ${doc.sha256}`);
  select(0);target.append(root);
}
