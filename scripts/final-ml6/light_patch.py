"""Targeted graph-first navigation patch for the supplied Light source and R3 UI."""
from __future__ import annotations

def replace(text,old,new):
    if text.count(old)!=1:raise RuntimeError('Light navigation anchor not unique: '+old[:110])
    return text.replace(old,new,1)

HELPERS=r'''
// Navigation only. A title match is an entry suggestion, never an identity assertion.
const navTerm=value=>String(value??'').normalize('NFC').trim().toLocaleLowerCase();
export function centralConcept(nodes,edges,{eligible,named,terms,titles}){
  const usable=new Map(nodes.filter(eligible).map(n=>[n.id,n]));
  const adjacent=new Map([...usable.keys()].map(id=>[id,new Set()]));
  for(const e of edges){if(e.from===e.to||!usable.has(e.from)||!usable.has(e.to))continue;
    adjacent.get(e.from).add(e.to);adjacent.get(e.to).add(e.from);}
  const titleSet=new Set(titles.map(navTerm).filter(Boolean));
  const candidates=[...usable.values()].filter(n=>adjacent.get(n.id).size&&named(n));
  const exact=candidates.filter(n=>terms(n).some(x=>titleSet.has(navTerm(x))));
  if(exact.length===1)return exact[0].id;
  const rank=(a,b)=>adjacent.get(b.id).size-adjacent.get(a.id).size||a.id.localeCompare(b.id);
  return candidates.sort(rank)[0]?.id||[...usable.values()].filter(n=>adjacent.get(n.id).size).sort(rank)[0]?.id
    ||[...usable.values()].filter(named).sort(rank)[0]?.id||null;
}
export function neighborFilter(edges,focus,{relation='',direction='all'}={}){
  return edges.filter(e=>e.from!==e.to&&(e.from===focus||e.to===focus)
    &&(!relation||e.relation===relation)
    &&(direction==='all'||(direction==='outgoing'&&e.from===focus)||(direction==='incoming'&&e.to===focus)));
}
'''
def patch_helpers(text):
    text=replace(text,'  const counts = new Map(), relations = new Map(), directions = new Map();','  const counts = new Map(), relations = new Map(), directions = new Map(), relationships = new Map();')
    text=replace(text,"    const direction=edge.from===focus?'sortant':'entrant';","""    const direction=edge.from===focus?'sortant':'entrant';
    const group=relationships.get(id)||new Map(), key=JSON.stringify([edge.relation,direction]);
    const prior=group.get(key)||{relation:edge.relation,direction,count:0};
    prior.count++;group.set(key,prior);relationships.set(id,group);""")
    text=replace(text,'direction:directions.get(id),count:counts.get(id)}))','direction:directions.get(id),count:counts.get(id),relationships:[...relationships.get(id).values()]}))')
    return text+HELPERS

# six locales only; these are UI labels, never lexical translations
UI=r'''
const navWords={
 fr:['Relation','Toutes les relations','Direction','Toutes les directions','Entrantes','Sortantes','Effacer les filtres','Voisins accessibles'],
 en:['Relation','All relations','Direction','All directions','Incoming','Outgoing','Clear filters','Available neighbors'],
 es:['Relación','Todas las relaciones','Dirección','Todas las direcciones','Entrantes','Salientes','Borrar filtros','Vecinos accesibles'],
 it:['Relazione','Tutte le relazioni','Direzione','Tutte le direzioni','Entranti','Uscenti','Azzera filtri','Vicini disponibili'],
 fi:['Suhde','Kaikki suhteet','Suunta','Kaikki suunnat','Saapuvat','Lähtevät','Tyhjennä suodattimet','Saatavilla olevat naapurit'],
 de:['Beziehung','Alle Beziehungen','Richtung','Alle Richtungen','Eingehend','Ausgehend','Filter zurücksetzen','Verfügbare Nachbarn']
};
let navRelation='',navDirection='all',navHome=null;
function resetNeighborFilters(){navRelation='';navDirection='all';}
function pickHome(data,edges){
  return centralConcept(data.nodes,edges,{
    eligible:n=>n.kind==='notion'&&!n.technical_identifier&&!isReferenceOrMachineValue(n)NAV_REPRESENTATION,
    named:n=>NAV_NAMED(n,{localizedLabel:state.localized?.get(n.id)?.label,requireReviewed:false}),
    terms:n=>[state.localized?.get(n.id)?.label,n.label].filter(Boolean),
    titles:[data.title,displayKristalTitle(data.slug,data.title),data.slug.replace(/-/g,' ')]
  });
}
function navDirectionLabel(value){return value==='sortant'?'↗ '+t('outgoing'):'↙ '+t('incoming');}
function navRelationshipText(rows){
  return rows.map(r=>navDirectionLabel(r.direction)+' · '+displayRelation(r.relation)+(r.count>1?' ('+r.count+')':'')).join(' · ');
}
function neighborControls(target,links,focus){
  const w=navWords[activeUi]||navWords.en;
  const all=neighborFilter(links,focus),rels=[...new Set(all.map(e=>e.relation))].sort((a,b)=>displayRelation(a).localeCompare(displayRelation(b),activeUi)||String(a).localeCompare(String(b)));
  if(!rels.includes(navRelation))navRelation='';
  const toolbar=element('div','v19-graph-toolbar');
  function select(label,id,items,value,change){
    const wrap=element('label',''),ctrl=element('select');ctrl.id=id;wrap.append(element('span','',label),ctrl);
    for(const [v,name] of items){const opt=element('option','',name);opt.value=v;ctrl.append(opt);}
    ctrl.value=value;ctrl.addEventListener('change',()=>{change(ctrl.value);state.neighborPage=0;render();document.getElementById(id)?.focus();});toolbar.append(wrap);
  }
  const labels=rels.map(displayRelation);
  select(w[0],'nav-relation',[['',w[1]],...rels.map((r,i)=>[r,labels.filter(x=>x===labels[i]).length>1?labels[i]+' · '+r:labels[i]])],navRelation,v=>navRelation=v);
  select(w[2],'nav-direction',[['all',w[3]],['incoming',w[4]],['outgoing',w[5]]],navDirection,v=>navDirection=v);
  const total=new Set(all.map(e=>e.from===focus?e.to:e.from)).size;
  toolbar.append(element('span','v19-page-state',w[7]+' : '+total.toLocaleString(activeUi)));
  toolbar.append(actionButton(w[6],()=>{resetNeighborFilters();state.neighborPage=0;render();document.getElementById('nav-relation')?.focus();}));
  target.append(toolbar);
}
'''
def patch_app(text,runtime):
    text=replace(text,'{directNeighborPages, connectedEntryPoints,','{centralConcept, neighborFilter, directNeighborPages, connectedEntryPoints,')
    # Insert after isKnowledge definition (var functions are called only after initialization).
    anchor="const isKnowledge = () => state.bundle?.view_kind === 'derived-public-knowledge';"
    text=replace(text,anchor,anchor+'\n'+UI.replace('NAV_NAMED','r6IsNamed' if runtime else 'isNamedForReader').replace('NAV_REPRESENTATION','&&!r6RepresentedNode(n)' if runtime else ''))
    text=replace(text,"if (!keepFocus){state.neighborPage=0;state.overviewOpen=true;}","if (!keepFocus){state.neighborPage=0;state.overviewOpen=false;resetNeighborFilters();}")
    old="if(state.autoLens)state.lens='discover';" if runtime else "if(state.autoLens)state.lens=(data.reading?.documents?.length && (hosting || namedEdges<2)) ? 'discover' : defaultReaderLens(data,{localized:state.localized,requireReviewed:Boolean(state.locale)});"
    text=replace(text,old,"""// Select after loading lexical resources, never from a technical value.
    navHome=hosting?null:pickHome(data,activeEdges);
    if(!validFocus&&!hosting&&navHome){state.selection=navHome;state.history=[navHome];state.autoFocus=false;}
    if(state.autoLens){
      state.lens=hosting?'discover':'constellation';
      state.overviewOpen=false;
      if(!validFocus&&!hosting){state.showUnnamed=true;$('show-unnamed').checked=true;}
    }""")
    text=replace(text,'state.neighborPage=0; state.overviewOpen=false;','state.neighborPage=0; state.overviewOpen=false;resetNeighborFilters();')
    text=replace(text,'  makeOverview(target,all,links);\n  const eligible=', '  const eligible=')
    text=replace(text,'  const paged=directNeighborPages(all,links,selected.id,eligible,displayNode,','  neighborControls(target,links,selected.id);\n  const filteredLinks=neighborFilter(links,selected.id,{relation:navRelation,direction:navDirection});\n  const paged=directNeighborPages(all,filteredLinks,selected.id,eligible,displayNode,')
    text=replace(text,'  const entries=paged.items.map(({node,relation,direction})=>({','  const entries=paged.items.map(({node,relation,direction,relationships})=>({')
    text=replace(text,'relationLabel:displayRelation(relation),cssClass:isUnnamedForVisitor(node)',"relationLabel:navRelationshipText(relationships),cssClass:isUnnamedForVisitor(node)")
    text=replace(text,'for(const {node,relation,direction} of paged.items){','for(const {node,relation,direction,relationships} of paged.items){')
    # Replacing exact individual label line in each variant.
    lines=text.splitlines(keepends=True)
    positions=[i for i,l in enumerate(lines) if "button.append(element('strong','',displayNode(node)),element('small','',`${direction" in l]
    if len(positions)!=1:raise RuntimeError('Neighbor list anchor changed')
    i=positions[0];lines[i]="    button.append(element('strong','',displayNode(node)),element('small','',navRelationshipText(relationships)));\n"
    text=''.join(lines)
    text=replace(text,'  target.append(browser);\n  if(state.portraitId)','  target.append(browser);\n  makeOverview(target,all,links);\n  if(state.portraitId)')
    text=replace(text,'state.overviewOpen=true;state.neighborPage=0;\n  if(!state.bundle)return;','state.overviewOpen=false;state.neighborPage=0;resetNeighborFilters();\n  if(!state.bundle)return;')
    # Home is the same verified identity chosen at initial opening.
    text=replace(text,'const id=readerConnectedNamedFocus(eligible,edges,{localized:state.localized,requireReviewed:false}) || connectedEntry(eligible,edges);','const id=navHome||pickHome(state.bundle,edges)||connectedEntry(eligible,edges);') if runtime else replace(text,'const id=readerConnectedNamedFocus(eligible,edges,{localized:state.localized,requireReviewed:Boolean(state.locale)}) || connectedEntry(eligible,edges);','const id=navHome||pickHome(state.bundle,edges)||connectedEntry(eligible,edges);')
    text=replace(text,"state.neighborPage=0;state.page=0;state.query='';$('search').value='';refreshSearch();","state.neighborPage=0;state.page=0;resetNeighborFilters();state.query='';$('search').value='';refreshSearch();")
    text=replace(text,"meta:`${direction==='sortant'?'↗':direction==='entrant'?'↙':'↔'} ${displayRelation(relation)} · ${fmt('repairNeighborCount',{a:index.adjacent.get(node.id)?.size||0})}`,","meta:navRelationshipText(relationships),")
    text=replace(text,"button.setAttribute('aria-label',`${t('ariaExplore')} ${displayNode(node)} · ${displayRelation(relation)}`);","button.setAttribute('aria-label',`${t('ariaExplore')} ${displayNode(node)} · ${navRelationshipText(relationships)}`);")
    # Hiding unnamed neighbors is a graph filter, not a switch to another lens.
    text=replace(text,"state.autoLens=false;state.lens='registry';state.page=0;\n  const focus=readerPreferredFocus", "state.autoLens=false;state.lens='constellation';state.page=0;state.neighborPage=0;resetNeighborFilters();\n  const focus=readerPreferredFocus")
    text=replace(text,"if(focus){state.selection=focus;state.history=[focus];}\n  render();urlState();","if(focus&&isUnnamedForVisitor(state.bundle.nodes.find(n=>n.id===state.selection))){state.selection=focus;state.history=[focus];}\n  render();urlState();")
    # A different concept restored by Back must never inherit a stale filter.
    text=replace(text,'state.history.pop();state.selection=state.history.at(-1);state.neighborPage=0;render();','state.history.pop();state.selection=state.history.at(-1);state.neighborPage=0;resetNeighborFilters();render();')
    text=replace(text,'const first=catalog.entries[0];const slug=',"const first=catalog.entries.find(e=>Object.keys(e.localizations||{}).length>0)||catalog.entries[0];const slug=")
    return text
