// Additive integration into the audited R9 reader. Original packs and sidecars remain immutable.
var finalIndexPromise;
function finalIndex(){
  if(!finalIndexPromise)finalIndexPromise=finalRead(__FINAL_INDEX__,'final-index').then(d=>{
    if(d.format!=='light.final-additive/1'||d.publication_authorized!==false||!d.members)throw Error('Invalid private additive index');
    return d;
  });
  return finalIndexPromise;
}
async function finalRead(d,kind){
  if(!d||!new RegExp('^data/'+kind+'-[a-f0-9]{64}\\.json$').test(d.path)||d.path!==('data/'+kind+'-'+d.sha256.slice(7)+'.json')||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>16*1024*1024)throw Error('Invalid additive descriptor');
  const response=await fetch('./'+d.path,{cache:'no-store'});
  if(!response.ok)throw Error('Additive resource unavailable');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==d.bytes||'sha256:'+await sha256(bytes)!==d.sha256)throw Error('Additive resource seal mismatch');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
function finalBound(doc,bundle){
  const row=lookup(bundle.slug,bundle.revision);
  if(!row||doc.publication_authorized!==false||doc.slug!==bundle.slug||doc.revision!==bundle.revision||doc.state_ref!==bundle.state_ref||doc.surface_digest!==bundle.surface_digest||doc.pack_sha256!==row.sha256)throw Error('Additive scope mismatch');
}
async function fetchLocalization(tag,desc,bundle,signal){
  const base=await finalR9FetchLocalization(tag,desc,bundle,signal);
  const member=(await finalIndex()).members[bundle.slug],d=member?.lexical?.[tag];
  if(!d)return base;
  const addon=await finalRead(d,'final-lexical');finalBound(addon,bundle);
  if(addon.format!=='light.final-lexical/1'||addon.locale!==tag||addon.base_sidecar_sha256!==desc.sha256)throw Error('Additive language binding mismatch');
  const merge=(before,after,key)=>{
    if(!Array.isArray(after))throw Error('Invalid additive rows');
    const seen=new Set(before.map(r=>r[key]));
    for(const r of after){
      if(seen.has(r[key])||r.provenance?.provider!=='dik'||r.provenance?.review_status!=='candidate')throw Error('Additive row overrides an R9 observation');
      seen.add(r[key]);
    }
    return [...before,...after];
  };
  const combined={...base,entries:merge(base.entries,addon.entries,'node_id'),relations:merge(base.relations||[],addon.relations,'relation_id')};
  validateLocalization(combined,bundle,{reviewed:false});
  if(signal?.aborted)throw Error('Search cancelled');
  return combined;
}
function finalCopy(){
  return ({
    fr:['Connaissances natives','Contrats lus par Manager à la révision exacte. Ceci ne crée pas un graphe V11 ni une réalisation linguistique.','Artefacts canoniques','Ouvrir la source','Valeurs natives originales','Assertions du lecteur propriétaire (échantillon)','Non raccordé : contrat non reconnu','Aucune projection native disponible','Contrat','Couverture','Nombre déclaré','Afficher les champs structurés','Erreur de lecture native'],
    en:['Native knowledge','Contracts read by Manager at the exact revision. This creates neither a V11 graph nor a linguistic realization.','Canonical artifacts','Open source','Original native values','Owner-reader assertions (sample)','Not connected: unrecognized contract','No native projection available','Contract','Coverage','Declared count','Show structured fields','Native reading error'],
    es:['Conocimiento nativo','Contratos leídos por Manager en la revisión exacta. No se crea un grafo V11 ni una realización lingüística.','Artefactos canónicos','Abrir fuente','Valores nativos originales','Aserciones del lector propietario (muestra)','Sin conexión: contrato no reconocido','No hay proyección nativa disponible','Contrato','Cobertura','Cantidad declarada','Mostrar campos estructurados','Error de lectura nativa'],
    it:['Conoscenza nativa','Contratti letti da Manager nella revisione esatta. Non viene creato un grafo V11 né una realizzazione linguistica.','Artefatti canonici','Apri fonte','Valori nativi originali','Asserzioni del lettore proprietario (campione)','Non collegato: contratto non riconosciuto','Nessuna proiezione nativa disponibile','Contratto','Copertura','Numero dichiarato','Mostra campi strutturati','Errore di lettura nativa'],
    fi:['Natiivi tieto','Manager lukee sopimukset tarkasta versiosta. V11-graafia tai kielellistä toteutusta ei luoda.','Kanoniset artefaktit','Avaa lähde','Alkuperäiset natiivit arvot','Omistajan lukijan väitteet (otos)','Ei kytketty: tunnistamaton sopimus','Natiiviprojektiota ei ole saatavilla','Sopimus','Kattavuus','Ilmoitettu määrä','Näytä rakenteiset kentät','Natiivin lukemisen virhe'],
    de:['Natives Wissen','Manager liest Verträge aus der exakten Revision. Es wird weder ein V11-Graph noch eine sprachliche Realisierung erzeugt.','Kanonische Artefakte','Quelle öffnen','Ursprüngliche native Werte','Aussagen des Eigentümer-Readers (Auszug)','Nicht verbunden: unbekannter Vertrag','Keine native Projektion verfügbar','Vertrag','Abdeckung','Angegebene Anzahl','Strukturierte Felder anzeigen','Fehler beim nativen Lesen']
  })[activeUi]||[]; 
}
function finalEl(tag,text,klass){const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(klass)el.className=klass;return el;}
function finalCode(value){const pre=finalEl('pre',JSON.stringify(value,null,2));pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';return pre;}
async function finalNative(bundle,view){
  const words=finalCopy();
  const section=finalEl('section',undefined,'v21-reading-card');section.id='final-native-reading';
  section.append(finalEl('h3',words[0]),finalEl('p',words[1],'subtle-hint'));
  view.prepend(section);
  try{
    const d=(await finalIndex()).members[bundle.slug]?.native;
    if(!d){section.append(finalEl('p',words[7]));return;}
    const doc=await finalRead(d,'final-native');finalBound(doc,bundle);
    if(doc.format!=='light.final-native/1'||!Array.isArray(doc.items)||!Array.isArray(doc.assertions))throw Error('Invalid native reader response');
    if(!section.isConnected||state.bundle!==bundle)return;
    section.append(finalEl('h4',words[2]+' · '+doc.items.length));
    for(const item of doc.items){
      const card=finalEl('article',undefined,'v21-reading-card');
      card.append(finalEl('h4',item.path),finalEl('p',words[8]+': '+String(item.contract_id||item.kind)),finalEl('p',words[9]+': '+String(item.content_coverage),'subtle-hint'));
      if(item.kind==='unrecognized')card.append(finalEl('p',words[6]));
      for(const k of ['resource_count','embedded_assertion_rows','reported_assertion_rows','reported_assertion_count','embedded_file_count']){
        if(Number.isInteger(item[k]))card.append(finalEl('p',words[10]+' · '+k+': '+item[k].toLocaleString(activeUi)));
      }
      if(item.structured_sample){
        const details=finalEl('details');details.append(finalEl('summary',words[11]),finalEl('p',words[4]+' · '+item.sha256),finalCode(item.structured_sample));card.append(details);
      }
      if(/^https:\/\/github\.com\/Rejean-McCormick\/[a-z0-9-]+$/.test(bundle.source?.repository)&&/^[a-f0-9]{40}$/.test(bundle.revision)&&typeof item.path==='string'&&item.path.startsWith('canon/')&&item.path.split('/').every(p=>p&&p!=='.'&&p!=='..')){
        const link=finalEl('a',words[3]);link.href=bundle.source.repository+'/blob/'+bundle.revision+'/kristals/'+encodeURIComponent(bundle.slug)+'/'+item.path.split('/').map(encodeURIComponent).join('/');link.target='_blank';link.rel='noopener noreferrer';card.append(link);
      }
      section.append(card);
    }
    if(!doc.items.length)section.append(finalEl('p',words[7]));
    if(doc.assertions.length){
      const details=finalEl('details');details.append(finalEl('summary',words[5]+' · '+doc.assertions.length+'/'+doc.assertions_total),finalEl('p',words[4]),finalCode(doc.assertions));section.append(details);
    }
  }catch(e){if(section.isConnected)section.append(finalEl('p',words[12]));console.error(e);}
}
function render(){
  finalR9Render();
  if(state.bundle?.view_kind==='derived-hosting-navigation'&&state.lens==='discover'&&!state.query.trim()){
    const view=document.getElementById('visual');
    if(view&&!view.querySelector('#final-native-reading'))void finalNative(state.bundle,view);
  }
}
