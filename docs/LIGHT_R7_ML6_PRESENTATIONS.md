# Konstellation Light R7 — présentations documentaires ML6, fédération privée

Statut : candidat local, sans admission, autorité sémantique ni publication. R7 étend la lecture prouvée R6 : 127 Kristals (77 sémantiques, 50 documentaires), six langues opérationnelles (fr, en, es, it, fi, de), 762 scopes d'audit. Ce nombre ne signifie pas 762 traductions complètes.

## Contrat de lecture
- Interface : sélection UI. Présentation documentaire : suit l'interface, indépendamment du sélecteur de langue des connaissances. Les originaux ne sont affichés que sur demande explicite (bouton). Les liens, chemins techniques, identifiants et ancrages restent stables.
- Lexique : R6 conserve ses 462 ressources de preuve, ses 4 112 exceptions relationnelles prouvées et ses sidecars, sans réécriture des décisions diK. Un repli lexical anglais reste marqué ; ne jamais baptiser un identifiant opaque ni convertir un affichage en libellé canonique.
- Documents : projection non canonique, pas une traduction du dépôt entier. Champs inventoriés : introduction, thèmes, titres, extraits, titres de sections, thèmes des documents et passages guidés (texte, titres, explications, citations liées). Les documents canoniques et les liens ne sont pas modifiés. Une traduction manquante est signalée dans la langue cible ; le lecteur n'insère pas de texte original en remplacement silencieux.
- ORIGINAL_MATCH : uniquement si la langue source déclarée correspond exactement. CANDIDATE : réalisation/traduction source-liée non revue. UNAVAILABLE : aucun texte cible accepté. La langue non déclarée n'est pas une langue prouvée.
- Le nombre de scopes complets, partiels et sans texte est mesuré, pas estimé. La qualité linguistique, la conservation du sens et la complétude éditoriale nécessitent une revue distincte.

## Hiérarchie des ressources
1. R3 : réutilisation exacte des six variantes Accounting (document, empreinte, original et pack). Les candidats R3 ne sont pas remplacés par un modèle.
2. Langue source explicitement égale à la langue cible.
3. Handoff documentaire source-lié, dans les formats ci-dessous ; compléments valides seulement, conflits arrêtés.
4. Facultativement, moteur local explicitement sélectionné : aucune acquisition ou téléchargement. La production par un modèle est une voie éditoriale candidate, et non une exécution SemantiK/GF ou une qualification ML6.
5. Absence explicite. Ni détection de langue approximative ni rapprochement de titres ou de phrases pour inventer une correspondance.

## Réutilisation Spek, SemantiK et diK
Voir les contrats des repos Spek (README, REALISATION_SEMANTIK_TEMPLATES_2026-11-02_FR), SemantiK-Architect et ARCHITECTURE_MULTILINGUE_REFERENCE du kOA Digital Ecosystem. Les propositions Spek pour 127 Kristals sont des propositions de composition, pas des sorties réalisées dans six langues. Une réalisation de slot nécessite une CommunicationRequest, un mapping déclaré, un runtime effectivement disponible et son contrat de qualification. Light n'invente pas de mappings ni n'exécute les propositions comme des plans agréés. Les sorties exactes existantes peuvent être remises par un adaptateur éditorial source-lié après association explicite aux extraits (voir HANDOFF.md dans le pack). Les sorties de communication Spek/SemantiK ne constituent pas automatiquement la traduction d'un README ; les distinguer des traductions d'extraits. Le lexique diK et la copie Wikidata locale servent les connaissances structurées ; ils ne traduisent pas arbitrairement des paragraphes.
 
## Exécution / reprise
Utiliser INSTALLER-R7.ps1 depuis le pack scellé. Par défaut ExistingOnly. Un dossier HandoffRoot local contient uniquement des JSON de contrats documentaires ; les variantes R3 sont automatiquement chargées depuis R6. Option Provider Ollama ou LMStudio, avec Model explicitement désigné, déjà installé et local. L'opérateur vérifie que le moteur ne relaie pas les textes à un service externe. Aucune API externe, téléchargement, ni appel Wiki/diK supplémentaire. Les entrées et sorties privées restent dans PRIVATE-WORK. Handoffs préservés à chaque scope achevé ; relancer dans un nouveau run avec HandoffRoot pointant sur ce dossier. Les trois erreurs de lot consécutives suspendent le moteur et les absences sont déclarées. Ne pas transférer les fichiers PRIVATE-WORK.

Le serveur ne sert que les ressources scellées en GET/HEAD sur 127.0.0.1. R6 reste intact. Les rapports partageables contiennent des comptes/états par scope, pas les textes. Le candidat R7 n'est ni livré au Gateway ni publié. Le C4 natif doit refuser SOURCE_BETA_ONLY. Une revue navigateur reste nécessaire, notamment langues, recherche, plan des documents et Knowledge language. La publication requiert une branche de production publique séparée, des preuves d'autorisation et les contrôles natifs ML6/C4/KU9.

Ne jamais déduire le succès de la traduction du simple succès du build. Lire summary.json : CANDIDATE, ORIGINAL_MATCH, UNAVAILABLE, complete_scopes, partial_or_missing_scopes. Tester chaque langue et revoir le contenu. 
