// R6 is a private read projection, not a dictionary or an identity resolver.
export const LANGS=['fr','en','es','it','fi','de'];
export const DIG=/^sha256:[0-9a-f]{64}$/;
export const SOURCES=new Set(['KRISTAL_CATALOG','DIK_OPERATIONAL_V5','WIKIDATA_V6_MIRROR','DIK_R7_INTERNAL_ATTESTED']);
export const textOk=(s,max=600)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
export const validId=(x,kind)=>typeof x==='string'&&(kind==='node'?/^KQ[1-9]\d*$/:/^KP[1-9]\d*$/).test(x);
export const localeOk=x=>typeof x==='string'&&/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(x);
export const nodeOk=(x,native)=>textOk(x)&&!native.isOpaqueReaderText(x);
export const relationOk=(x,native)=>nodeOk(x,native)&&!native.isMachineRelationLabel(x)&&!native.isReaderPredicateCode(x);
// Keep strong code rejection. This narrower exception is only reachable through
// independent exact-identity lexical evidence; never use it on arbitrary source strings.
export function relationExceptionShape(x,native){
 if(!nodeOk(x,native))return 'OPAQUE_OR_INVALID';
 const s=x.trim();
 if(/_|[\\]|:\/\/|\b(?:K[QPAS]\d+|[QP]\d+)\b/i.test(s)||
    /^[A-Z]{2,}[._:-]\d+/i.test(s)||
    /^(?:xsd|rdf|owl|urn|sha256|file|state|artifact):/i.test(s)||
    /^(?:coordinate|property|predicate|schema|datatype|type|wikidata\s+(?:statement|property|precision|timezone|before|after))\s*[: —-]/i.test(s)||
    /^(?:string|boolean|integer|object|array|null|undefined)$/i.test(s))return 'CODE_SHAPE_RETAINED';
 // Require word/phrase shape with letters; no naked camelCase, dotted keys,
 // compact namespaces, no long opaque alphanumeric identifiers.
 if(/\s/u.test(s)&&/\p{L}/u.test(s))return 'CORROBORATED_PHRASE';
 if(/^[\p{L}\p{M}]+(?:[-‐‑][\p{L}\p{M}]+)+$/u.test(s))return 'CORROBORATED_HYPHENATED_WORD';
 return 'COMPACT_OR_UNCERTAIN_SHAPE_RETAINED';
}
export function chooseRelationException(item,row,event,native){
 if(!item?.label||relationOk(item.label,native))return {allow:false,reason:'NOT_FILTERED'};
 if(!event)return {allow:false,reason:'NO_R3_EXACT_CANDIDATE'};
 if(event.action!=='filtered_candidate'||event.publication_authorized!==false||!['DIRECT','ATTESTED'].includes(event.source_class)||event.context?.locale!==row.requested_locale||event.context?.id!==row.semantic_id||event.namespace_id!==row.namespace_id||!/^P[1-9]\d*$/.test(event.context?.wikidata||''))return {allow:false,reason:'CANDIDATE_SCOPE_REFUSED'};
 // An old historical cell and the separately checked R3 external observation must agree.
 if(event.same_baseline_label!==true||event.observed_label!==item.label||row.term!==item.label)return {allow:false,reason:'TERM_DISAGREEMENT_RETAINED'};
 if(row.external_id!==event.context.wikidata||!row.mapping_id||!DIG.test(event.observation_row_sha256||''))return {allow:false,reason:'CROSSWALK_PROOF_REFUSED'};
 if(!['resolved','OBSERVED_LABEL'].includes(row.status)||row.effective_locale!==row.requested_locale||row.fallback===true||row.display_only===true)return {allow:false,reason:'NOT_EXACT_LEXICAL'};
 if(event.reason!=='MACHINE_RELATION_LABEL')return {allow:false,reason:'NON_LEGACY_SHAPE_REFUSAL_RETAINED'};
 const kind=relationExceptionShape(item.label,native);
 return {allow:kind==='CORROBORATED_PHRASE'||kind==='CORROBORATED_HYPHENATED_WORD',reason:kind};
}
export function representationFromRow(row,kind,native){
 if(row.status==='STRUCTURED_VALUE'){
  // V5 has a type/shape contract, NOT the underlying literal in this report.
  return {mode:'STRUCTURED',value_type:textOk(row.structured_value?.value_type,120)?row.structured_value.value_type:null,shape_kind:textOk(row.structured_value?.shape_kind,120)?row.structured_value.shape_kind:null};
 }
 const label=row.term,eff=row.effective_locale;
 const readable=localeOk(eff)&&eff.toLowerCase()!=='mul'&&(kind==='node'?nodeOk(label,native):relationOk(label,native));
 if(row.status==='DISPLAY_ONLY_LABEL'||row.display_only===true){
  return {mode:'DISPLAY_ONLY',label:readable?label:null};
 }
 if(['resolved','OBSERVED_LABEL'].includes(row.status)&&row.fallback===true&&eff!==row.requested_locale&&readable&&['ENGLISH_FALLBACK','AUTHORIZED_VARIANT'].includes(row.mode)){
  return {mode:'AUTHORIZED_FALLBACK',label};
 }
 return {mode:'REPORT_ONLY'};
}
export function isRepresentation(row){return !!row&&['STRUCTURED','DISPLAY_ONLY','AUTHORIZED_FALLBACK'].includes(row.mode);}
