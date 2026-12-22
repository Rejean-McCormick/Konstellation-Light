// UI chrome only, editorial candidate. Do not alter generated Kristal-Interface tables or knowledge.
export const languages=['fr','en','es','it','fi','de'];
const rows={
 exploreCurrent:['Explorer ce Kristal','Explore this Kristal','Explorar este Kristal','Esplora questo Kristal','Tutki tätä Kristalia','Diesen Kristal erkunden'],
 connectedEntry:['Choisissez un point d’entrée réellement connecté. Le nombre de liens n’indique pas une importance scientifique.','Choose a connected entry point. Link counts do not indicate scientific importance.','Elija un punto de entrada conectado. El número de enlaces no indica importancia científica.','Scegli un punto di accesso connesso. Il numero di collegamenti non indica importanza scientifica.','Valitse yhdistetty aloituskohta. Linkkien määrä ei osoita tieteellistä merkitystä.','Wählen Sie einen verbundenen Einstiegspunkt. Die Anzahl der Verbindungen zeigt keine wissenschaftliche Bedeutung an.'],
 hidePaths:['Masquer les parcours','Hide paths','Ocultar recorridos','Nascondi percorsi','Piilota reitit','Pfade ausblenden'],
 showEntries:['Voir les points d’entrée','Show entry points','Ver puntos de entrada','Mostra punti di accesso','Näytä aloituskohdat','Einstiegspunkte anzeigen'],
 focusConcept:['Notion actuelle','Current concept','Concepto actual','Concetto attuale','Nykyinen käsite','Aktueller Begriff'],
 mapCards:['Sélectionnez un voisin pour avancer. Les intitulés complets sont dans la liste et la fiche.','Select a neighbor to continue. Full labels are in the list and detail panel.','Seleccione un vecino para avanzar. Las etiquetas completas están en la lista y la ficha.','Seleziona un vicino per proseguire. Le etichette complete sono nella lista e nella scheda.','Valitse naapuri jatkaaksesi. Täydet nimikkeet ovat luettelossa ja tietokortissa.','Wählen Sie einen Nachbarn. Vollständige Bezeichnungen stehen in Liste und Detailansicht.'],
 aroundConcept:['Connexions autour de cette notion','Connections around this concept','Conexiones de este concepto','Connessioni di questo concetto','Käsitteen yhteydet','Verbindungen dieses Begriffs'],
 selectRelation:['Sélectionnez une relation déclarée pour approfondir.','Select a declared relation to continue.','Seleccione una relación declarada para profundizar.','Seleziona una relazione dichiarata per proseguire.','Valitse ilmoitettu suhde jatkaaksesi.','Wählen Sie eine deklarierte Beziehung, um fortzufahren.'],
 returnNamed:['Revenir aux notions avec libellé','Return to concepts with labels','Volver a los conceptos con etiqueta','Torna ai concetti con etichetta','Palaa nimikkeellisiin käsitteisiin','Zurück zu bezeichneten Begriffen'],
 advancedLinks:['Explorer les liens sans libellé','Explore links without labels','Explorar enlaces sin etiqueta','Esplora collegamenti senza etichetta','Tutki linkkejä ilman nimikettä','Verbindungen ohne Bezeichnung erkunden'],
 otherConcept:['Explorer une autre notion connectée','Explore another connected concept','Explorar otro concepto conectado','Esplora un altro concetto connesso','Tutki toista yhdistettyä käsitettä','Einen anderen verbundenen Begriff erkunden'],
 missingProjection:['libellé indisponible dans cette langue','label unavailable in this language','etiqueta no disponible en este idioma','etichetta non disponibile in questa lingua','nimike ei saatavilla tällä kielellä','Bezeichnung in dieser Sprache nicht verfügbar'],
 missingLabel:['libellé non attesté','label not attested','etiqueta no acreditada','etichetta non attestata','nimikettä ei ole todennettu','Bezeichnung nicht belegt'],
 originalSource:['forme source','source form','forma fuente','forma della fonte','lähdemuoto','Quellform'],
 neighbor:['voisins','neighbors','vecinos','vicini','naapurit','Nachbarn'],
 multiple:['Multiple','Multiple','Múltiple','Multiplo','Useita','Mehrfach'],
 hiddenLinks:['Des liens supplémentaires sont disponibles en mode avancé.','Additional links are available in advanced mode.','Hay enlaces adicionales en modo avanzado.','Altri collegamenti sono disponibili in modalità avanzata.','Lisälinkkejä on saatavilla edistyneessä tilassa.','Weitere Verbindungen sind im erweiterten Modus verfügbar.'],
 nativeNotice:['Lecture privée fédérée · projections disponibles uniquement · publication interdite','Private federated reading · available projections only · publication prohibited','Lectura federada privada · solo proyecciones disponibles · publicación prohibida','Lettura federata privata · solo proiezioni disponibili · pubblicazione vietata','Yksityinen federatiivinen luku · vain saatavilla olevat projektiot · julkaisu kielletty','Private föderierte Ansicht · nur verfügbare Projektionen · Veröffentlichung untersagt'],
 noProjection:['Aucune projection linguistique attestée pour ce périmètre.','No attested language projection for this scope.','No hay proyección lingüística acreditada para este ámbito.','Nessuna proiezione linguistica attestata per questo ambito.','Tälle alueelle ei ole todennettua kieliprojektiota.','Für diesen Bereich ist keine Sprachprojektion belegt.'],
 noDefinition:['Aucune définition admise dans cette langue.','No admitted definition in this language.','No hay definición admitida en este idioma.','Nessuna definizione ammessa in questa lingua.','Tällä kielellä ei ole hyväksyttyä määritelmää.','Keine zugelassene Definition in dieser Sprache.'],
 moreLinks:['Autres liens','More links','Más enlaces','Altri collegamenti','Lisää linkkejä','Weitere Verbindungen'],
 moreConcepts:['Afficher plus de notions','Show more concepts','Mostrar más conceptos','Mostra altri concetti','Näytä lisää käsitteitä','Weitere Begriffe anzeigen'],
 namedConcepts:['Notions avec libellé','Concepts with labels','Conceptos con etiqueta','Concetti con etichetta','Nimikkeelliset käsitteet','Bezeichnete Begriffe'],
 existingLinks:['Explorer les relations déclarées','Explore declared relations','Explorar relaciones declaradas','Esplora relazioni dichiarate','Tutki ilmoitettuja suhteita','Deklarierte Beziehungen erkunden'],
 citedResources:['Ressources citées','Referenced resources','Recursos citados','Risorse citate','Viitatut resurssit','Referenzierte Ressourcen'],
 resourceNotice:['Inventaire des références déclarées, sans garantie de disponibilité.','Inventory of declared references; availability is not verified.','Inventario de referencias declaradas; disponibilidad no verificada.','Inventario dei riferimenti dichiarati; disponibilità non verificata.','Ilmoitettujen viitteiden luettelo; saatavuutta ei ole vahvistettu.','Inventar deklarierter Referenzen; Verfügbarkeit nicht geprüft.'],
 groupedConcepts:['notions sans libellé disponible','concepts without available labels','conceptos sin etiqueta disponible','concetti senza etichette disponibili','käsitteet ilman saatavilla olevia nimikkeitä','Begriffe ohne verfügbare Bezeichnung'],
 mediaRefs:['références de médias','media references','referencias multimedia','riferimenti multimediali','mediaviitteet','Medienreferenzen'],
 readableLinks:['liens consultables','browsable links','enlaces consultables','collegamenti consultabili','selattavat linkit','aufrufbare Verbindungen'],
 originalDocs:['Documents sources — non projetés','Source documents — not projected','Documentos fuente — sin proyección','Documenti fonte — non proiettati','Lähdeasiakirjat — ei projisoitu','Quelldokumente — nicht projiziert']
};
export function r9Text(locale,key){return rows[key]?.[languages.indexOf(locale)]}
export function reviseReader(source, patchReader){
 let s=patchReader(source);
 function once(a,b){if(s.split(a).length!==2)throw Error('Reader patch anchor changed: '+a.slice(0,100));s=s.replace(a,b);}
 once("const t=key=>uiText(activeUi,key);","const t=key=>r9Text(activeUi,key)??uiText(activeUi,key);");
 s="import {r9Text} from './current-ui.mjs';\n"+s;
 const a=s.indexOf('// A candidate translation is a presentation only.'),b=s.indexOf('const $ =',a);
 if(a<0||b<a)throw Error('Document candidate anchor changed');
 s=s.slice(0,a)+s.slice(b);
 const p=s.indexOf("    if(data.reading?.documents?.length && state.catalog?.lexical_source==="),q=s.indexOf('    if (!keepFocus)',p);
 if(p<0||q<p)throw Error('Document fetch anchor changed');
 s=s.slice(0,p)+s.slice(q);
 once("t(state.locale?'untranslatedLabel':'unnamedLabel')","t(state.locale?'missingProjection':'missingLabel')");
 once("if(state.locale)return t('noTranslation');","if(state.locale||(isKnowledge()&&state.requestedLocale!==null))return t('declaredLink');");
 once("return isReaderPredicateCode(readable)?t('declaredLink'):readable;","return isReaderPredicateCode(readable)||readable==='Lien déclaré'?t('declaredLink'):activeUi==='fr'?readable:readable+' · '+t('originalSource');");
 // In explicit original mode do not apply the old French convenience label dictionary.
 once("return publicReaderLabel(n, {localizedLabel,viewKind:state.bundle?.view_kind,\n    ordinal,requireReviewed:Boolean(state.locale)});","if(isKnowledge()&&!state.locale&&!localizedLabel&&typeof n.label==='string'&&!isOpaqueReaderText(n.label)&&!isUnlabeledKnowledge(n))return n.label+(state.requestedLocale!==null?' · '+t('originalSource'):'');\n  return publicReaderLabel(n, {localizedLabel,viewKind:state.bundle?.view_kind,ordinal,requireReviewed:Boolean(state.locale)});");
 once("'Explorer ce Kristal'","t('exploreCurrent')");
 once("'Choisissez un point d’entrée réellement connecté. Le nombre de liens n’indique pas une importance scientifique.'","t('connectedEntry')");
 once("state.overviewOpen?'Masquer les parcours':'Voir les points d’entrée'","state.overviewOpen?t('hidePaths'):t('showEntries')");
 once("'Notion actuelle'","t('focusConcept')");
 once("'Chaque carte porte un intitulé. Les noms longs sont également accessibles entièrement dans la liste et la fiche. Sélectionnez un voisin pour avancer.'","t('mapCards')");
 once("'Connexions autour de cette notion'","t('aroundConcept')");
 once("'Sélectionnez une relation réelle pour approfondir. Les liens sans intitulé restent neutres.'","t('selectRelation')");
 once("'Revenir aux notions nommées'","t('returnNamed')");
 once("'Explorer les connexions sans intitulé'","t('advancedLinks')");
 once("'Explorer une autre notion connectée'","t('otherConcept')");
 once("`${hidden} relation(s) vers des notions sans intitulé peuvent être explorées en mode avancé.`","t('hiddenLinks')");
 once("} voisin(s)`","} ${t('neighbor')}`");
 once("'↔ Multiple'","'↔ '+t('multiple')");
 once("state.documentTranslation?t('candidateReadingNotice'):t('noReviewed')","t('noProjection')");
 once("const displayDescription = n => state.locale && !state.localized?.get(n.id)?.definition ? '' : publicReaderDescription(state.localized?.get(n.id)?.definition || n.description);","const displayDescription = n => {const d=state.localized?.get(n.id)?.definition;if(d)return publicReaderDescription(d);if(state.requestedLocale!==null||n.description==='Notion canonique sans libellé disponible dans la surface publiée.')return '';return publicReaderDescription(n.description);};");
 once("'Aucune définition vérifiée n’est disponible pour cette notion dans le lecteur public.'","t('noDefinition')");
 once("'Afficher 40 liens de plus'","t('moreLinks')");
 once("`Voir les ${related.length-8} autres liens`","`${t('moreLinks')} (${related.length-8})`");
 once("'Afficher 60 notions supplémentaires'","t('moreConcepts')");
 once("'Notions ayant un nom lisible'","t('namedConcepts')");
 once("'Explorer les relations existantes'","t('existingLinks')");
 once("'Ressources citées dans la collection'","t('citedResources')");
 once("'Les noms de fichiers ne sont pas des notions. Cet inventaire compte les références déclarées, sans garantir leur contenu ni leur disponibilité.'","t('resourceNotice')");
 once("`${anonymous.length} notion(s) sans intitulé regroupée(s) — exploration avancée`","`${anonymous.length} ${t('groupedConcepts')}`");
 once("`Les ${anonymous.length-30} autres restent accessibles par leurs relations dans la vue avancée.`","t('hiddenLinks')");
 once("displayNode(a).localeCompare(displayNode(b),'fr')","displayNode(a).localeCompare(displayNode(b),activeUi)");
 // Single translated private banner, no bilingual strip from original native runner.
 once("const banner=element('div','',privateStatus());","const banner=element('div','private-federation-notice',t('nativeNotice'));");
 return s;
}
