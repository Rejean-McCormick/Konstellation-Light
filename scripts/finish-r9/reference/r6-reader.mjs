import * as native from './semantic-display.mjs';
import {LANGS,DIG,SOURCES,textOk,validId,localeOk,nodeOk,relationOk,relationExceptionShape,isRepresentation} from './r6-policy.mjs';
const must=(x,m)=>{if(!x)throw Error(m);};
export const emptyProof=()=>({rows:new Map(),report_sha256:null,graph_sha256:null,catalog_sha256:null});
export function validateProof(doc,bundle,locale,desc){
 must(doc?.format==='light.r6-private-typed-read/1'&&doc.publication_authorized===false&&doc.semantic_authority===false&&doc.slug===bundle.slug&&doc.state_ref===bundle.state_ref&&doc.surface_digest===bundle.surface_digest&&doc.locale===locale&&LANGS.includes(locale)&&DIG.test(doc.report_sha256)&&DIG.test(doc.catalog_sha256)&&DIG.test(doc.graph_sha256)&&textOk(doc.namespace_id,300),'Invalid R6 proof scope');
 must(Array.isArray(doc.records)&&doc.records.length<=30000&&desc?.path==='data/r6-proof-'+desc.sha256.slice(7)+'.json','Invalid R6 proof envelope');
 const nodes=new Set(bundle.nodes.filter(n=>n.kind==='notion'&&!n.technical_identifier).map(n=>n.id)),preds=new Set(bundle.edges.map(e=>e.relation)),rows=new Map();
 for(const r of doc.records){
  must(r&&validId(r.id,r.kind)&&((r.kind==='node'&&nodes.has(r.id))||(r.kind==='relation'&&preds.has(r.id)))&&!rows.has(r.id)&&Number.isSafeInteger(r.report_index)&&r.report_index>=0&&['EXACT_SIDECAR','REPORT_ONLY'].includes(r.proof)&&['LEXICAL','STRUCTURED','DISPLAY_ONLY','AUTHORIZED_FALLBACK','REPORT_ONLY'].includes(r.mode)&&textOk(r.status,120)&&(!r.source_kind||SOURCES.has(r.source_kind))&&(r.effective_locale===null||localeOk(r.effective_locale)),'Invalid typed record');
  if(r.proof==='EXACT_SIDECAR')must(r.mode==='LEXICAL'&&r.effective_locale===locale&&['resolved','OBSERVED_LABEL'].includes(r.status)&&SOURCES.has(r.source_kind),'Invalid lexical proof');
  else must(r.mode!=='LEXICAL'&&!r.relation_exception,'Cannot promote report-only record');
  if(r.relation_exception){
   must(r.kind==='relation'&&r.proof==='EXACT_SIDECAR'&&['DIRECT','ATTESTED'].includes(r.relation_exception.source_class)&&DIG.test(r.relation_exception.observation_row_sha256)&&['CORROBORATED_PHRASE','CORROBORATED_HYPHENATED_WORD'].includes(r.relation_exception.reason)&&relationExceptionShape(r.relation_exception.label,native)===r.relation_exception.reason,'Invalid relation exception');
  }
  if(r.mode==='STRUCTURED')must(r.status==='STRUCTURED_VALUE'&&r.kind==='node'&&r.source_kind==='DIK_OPERATIONAL_V5'&&(r.value_type===null||textOk(r.value_type,120))&&(r.shape_kind===null||textOk(r.shape_kind,120)),'Invalid structured value proof');
  if(r.mode==='DISPLAY_ONLY')must(r.status==='DISPLAY_ONLY_LABEL'&&(r.label===null||(r.kind==='node'?nodeOk(r.label,native):relationOk(r.label,native)))&&(r.label===null||localeOk(r.effective_locale)),'Invalid display-only proof');
  if(r.mode==='AUTHORIZED_FALLBACK')must(['resolved','OBSERVED_LABEL'].includes(r.status)&&r.effective_locale!==locale&&localeOk(r.effective_locale)&&r.effective_locale.toLowerCase()!=='mul'&&(r.kind==='node'?nodeOk(r.label,native):relationOk(r.label,native)),'Invalid authorized fallback');
  rows.set(r.id,r);
 }
 return {rows,report_sha256:doc.report_sha256,catalog_sha256:doc.catalog_sha256,graph_sha256:doc.graph_sha256};
}
export function relationCellAllowed(id,cell,proof){
 if(relationOk(cell?.label,native))return true;
 const r=proof?.rows.get(id),e=r?.relation_exception,refs=cell?.provenance?.source_refs;
 return Boolean(e&&r.proof==='EXACT_SIDECAR'&&e.label===cell.label&&Array.isArray(refs)&&[proof.report_sha256,proof.graph_sha256,proof.catalog_sha256].every(x=>refs.includes(x))&&relationExceptionShape(e.label,native)===e.reason);
}
// Validate proof separately from ML6 sidecars, never change the sidecar schema.
export function composeLocale({requested,nodes,relations,proof,englishNodes=new Map(),englishRelations=new Map(),englishProof=emptyProof()}){
 const ns=new Map(),rs=new Map(),effective=new Map(),effectiveNodes=new Map();
 for(const [id,cell] of nodes){
  if(nodeOk(cell?.label,native)){ns.set(id,cell);effectiveNodes.set(id,proof.rows.get(id));}
  else if(cell.definition){const {label,...remainder}=cell;ns.set(id,remainder);}
 }
 for(const [id,cell] of relations)if(relationCellAllowed(id,cell,proof)){
  const candidate=relationOk(cell.label,native)?cell:{...cell,r6Exception:true};
  rs.set(id,candidate);effective.set(id,proof.rows.get(id));
 }
 if(requested!=='en'){
  for(const [id,cell] of englishNodes)if(!nodeOk(ns.get(id)?.label,native)&&nodeOk(cell?.label,native)&&proof.rows.get(id)?.mode!=='STRUCTURED'){
   ns.set(id,{node_id:id,label:cell.label,provenance:cell.provenance,englishFallback:true,effectiveLocale:'en'});effectiveNodes.set(id,englishProof.rows.get(id));
  }
  for(const [id,cell] of englishRelations)if(!rs.has(id)&&relationCellAllowed(id,cell,englishProof)){
   rs.set(id,{relation_id:id,label:cell.label,provenance:cell.provenance,englishFallback:true,effectiveLocale:'en',r6Exception:!relationOk(cell.label,native)});
   effective.set(id,englishProof.rows.get(id));
  }
 }
 // A structured typed record must not be recast as a name, including by fallback.
 for(const [id,r] of proof.rows)if(r.mode==='STRUCTURED'){ns.delete(id);effectiveNodes.delete(id);}
 return {nodes:ns,relations:rs,proof:proof.rows,effectiveRelations:effective,effectiveNodes};
}
const words={
 fr:{structured:'Valeur structurée',representation:'Représentation non lexicale',fallback:'Forme de repli attestée',represented:'Représentations et valeurs structurées',private:'Aperçu privé R6 · Observations lexicales non qualifiées. [EN] : repli anglais. Les représentations ne sont pas des noms sémantiques.',source:'Source lexicale',type:'Type déclaré',shape:'Forme déclarée',unavailable:'Valeur non fournie dans ce rapport',noLabel:'Libellé indisponible',excluded:'Les représentations et valeurs structurées sont distinguées des notions nommées.'},
 en:{structured:'Structured value',representation:'Display-only representation',fallback:'Attested fallback form',represented:'Representations and structured values',private:'Private R6 preview · Unqualified lexical observations. [EN]: English fallback. Representations are not semantic names.',source:'Lexical source',type:'Declared type',shape:'Declared shape',unavailable:'Value not provided in this report',noLabel:'Label unavailable',excluded:'Representations and structured values are distinguished from named concepts.'},
 es:{structured:'Valor estructurado',representation:'Representación no léxica',fallback:'Forma alternativa atestiguada',represented:'Representaciones y valores estructurados',private:'Vista privada R6 · Observaciones léxicas no cualificadas. [EN]: inglés alternativo. Las representaciones no son nombres semánticos.',source:'Fuente léxica',type:'Tipo declarado',shape:'Forma declarada',unavailable:'Valor no incluido en este informe',noLabel:'Etiqueta no disponible',excluded:'Las representaciones y los valores estructurados se distinguen de los conceptos con nombre.'},
 it:{structured:'Valore strutturato',representation:'Rappresentazione non lessicale',fallback:'Forma alternativa attestata',represented:'Rappresentazioni e valori strutturati',private:'Anteprima privata R6 · Osservazioni lessicali non qualificate. [EN]: inglese alternativo. Le rappresentazioni non sono nomi semantici.',source:'Fonte lessicale',type:'Tipo dichiarato',shape:'Forma dichiarata',unavailable:'Valore non presente nel rapporto',noLabel:'Etichetta non disponibile',excluded:'Le rappresentazioni e i valori strutturati sono distinti dai concetti con nome.'},
 fi:{structured:'Rakenteinen arvo',representation:'Ei-leksikaalinen esitysmuoto',fallback:'Todennettu varamuoto',represented:'Esitysmuodot ja rakenteiset arvot',private:'Yksityinen R6-esikatselu · Tarkistamattomat sanastohavainnot. [EN]: englanninkielinen varamuoto. Esitysmuodot eivät ole semanttisia nimiä.',source:'Sanastolähde',type:'Ilmoitettu tyyppi',shape:'Ilmoitettu muoto',unavailable:'Arvoa ei ole tässä raportissa',noLabel:'Nimike ei ole saatavilla',excluded:'Esitysmuodot ja rakenteiset arvot erotetaan nimetyistä käsitteistä.'},
 de:{structured:'Strukturierter Wert',representation:'Nichtlexikalische Darstellung',fallback:'Belegte Ausweichform',represented:'Darstellungen und strukturierte Werte',private:'Private R6-Vorschau · Nicht qualifizierte lexikalische Beobachtungen. [EN]: englische Ausweichform. Darstellungen sind keine semantischen Namen.',source:'Lexikalische Quelle',type:'Deklarierter Typ',shape:'Deklarierte Form',unavailable:'Wert in diesem Bericht nicht enthalten',noLabel:'Bezeichnung nicht verfügbar',excluded:'Darstellungen und strukturierte Werte werden von benannten Konzepten unterschieden.'}
};
export const r6Text=(ui,k)=>words[ui]?.[k]??words.en[k]??k;
export function formatRepresentation(row,ui,requested,ordinal,original=null){
 if(!isRepresentation(row))return null;
 const t=k=>r6Text(ui,k),number=ordinal?' · #'+ordinal:'';
 if(row.mode==='STRUCTURED')return (original?original+' · ':'')+t('structured')+(!original?number:'');
 const marker=row.effective_locale&&row.effective_locale!==requested?' ['+row.effective_locale.toUpperCase()+']':'';
 const title=row.mode==='DISPLAY_ONLY'?t('representation'):t('fallback');
 return row.label?row.label+marker+' · '+title:title+number;
}
