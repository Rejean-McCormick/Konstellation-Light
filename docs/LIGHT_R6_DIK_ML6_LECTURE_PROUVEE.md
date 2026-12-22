# Konstellation Light — R6 : lecture privée, provenance et représentations

**20 décembre 2026 — contrat de candidat statique local, pas une release ni une activation.**

## Point d'entrée et précédence

Utiliser d'abord `docs/ai/USAGE_C1.md`, puis ce contrat pour le parcours R6.
Les spécifications du Kristal Framework et les contrats diK déterminent
l'identité, les champs structurés et les statuts. L'architecture cible
`ARCHITECTURE_CIBLE_DIK_ML6.md`, `FEDERATED_ML6_KU9.md` et
`REBUILD_LIGHT_ML6.md` restent applicables dans leurs périmètres. Les recettes
datées et bilans antérieurs documentent une génération historique, pas une
instruction de reconstruire ou de réactiver ses ressources.

| Couche | Autorité / rôle |
|---|---|
| Kristal + Framework | Identités, assertions, graphes, crosswalk exact accepté |
| diK V5 / V6 / R7 | Forme par identité et locale, statut, preuve et source |
| Rapports ML6 | Export privé non qualifié, lié au namespace et aux digests |
| Light | Projection de lecture, navigation, représentation ; aucune autorité sémantique |
| KU9 | Admission explicite indépendante |
| C4 | Qualification / publication indépendante |
| Gateway | Parcours distinct ; R6 ne modifie pas son intégration |

## État factuel R5

Le rapport R5 du 20 décembre a vérifié 127 Kristals (77 sémantiques, 50
documentaires), 762 lignes de couverture, 88 216 entrées de sidecars et
77 rapports ML6 intègres. Provenance exacte : catalogue Kristal 10 038,
diK V5 76 882, R7 interne attesté 1 292, V6 miroir direct 4.
Ces chiffres attribuent une source directe dans le rapport ; ils ne
mesurent pas toute la contribution indirecte de Wikidata.

5 109 cellules étaient filtrées. 4 317 candidats R3/R4 examinés ont été
refusés, dont 4 303 concordaient avec le libellé historique. Les règles
de forme, notamment les traits d'union et transitions de casse, expliquent
une grande part de ces refus, surtout en allemand et en finnois.
Ce constat n'autorise pas à réhabiliter tous les termes automatiquement.

59 690 cellules étaient absentes dans la projection R4.1 : 30 870
`STRUCTURED_VALUE`, 25 074 `DISPLAY_ONLY_LABEL`, 3 469
`OBSERVED_LABEL`, 265 `resolved`, 12 `NO_PREFERRED_LABEL`.
Il ne s'agit pas de 59 690 traductions Wikidata manquantes.
Ces compteurs agrègent des couples identité–locale, non des concepts uniques.

## Projection R6

R6 réutilise le candidat privé R4.1 précis, les rapports agrégés R5,
les journaux de décision R4 et les rapports historiques diK vérifiés.
Il n'ouvre ni dump ni base diK, ne fait ni enquête Web, ni import, ni
reconstruction, ni traduction, ni admission. Les 88 216 enregistrements
ML6, packs, sources et variantes documentaires sont conservés octet par octet.

Format auxiliaire **light.r6-private-typed-read/1**, ressource adressée
par SHA-256 par Kristal et locale. Liens : slug, état, empreinte de surface,
namespace, graph/catalog/report digests, index de la ligne originale,
statut, source directe, langue effective. Les ressources auxiliaires sont
des projections locales dérivées, jamais de nouvelles décisions dans diK.
Les rapports complets restent privés dans leur génération initiale.

### Matrice de lecture

| Cas | R6 |
|---|---|
| Libellé exact utilisable dans le sidecar | Conserver le texte et les références ; candidat non qualifié |
| Relation rejetée par forme | Autoriser seulement si observation R3 exacte DIRECT ou R7 ATTESTED, même portée/graph/crosswalk/terme et forme lexicale prudente. Refus des identifiants/codes explicites, termes divergents, cas non corroborés. |
| Repli anglais | Repli d'un sidecar anglais utilisable ; marque [EN], jamais réécriture du texte exact |
| Repli de variante observé dans le rapport | Affichage séparé avec locale effective annoncée, pas ajout au dictionnaire |
| DISPLAY_ONLY_LABEL | Représentation signalée, jamais nom, traduction certifiée ni entrée lexicale supplémentaire |
| STRUCTURED_VALUE | Type/forme déclarés, présentation distincte. Si le rapport ne porte pas la valeur littérale, ne pas la fabriquer. Les valeurs littérales du graphe existant restent intactes. |
| NO_PREFERRED_LABEL | Absence historique, label neutre si aucune autre forme utilisable ; pas de nom inventé |
| Texte documentaire | Original signalé, ou variante candidate liée au document exact ; aucun remplacement du texte canonique |

Les représentations ne sont pas injectées dans la carte des libellés
ML6 ni dans la recherche lexicale. Une représentation, même lisible,
n'est pas une preuve que le concept a un nom. Les nombres d'objets nommés,
les représentations et les véritables absences sont distingués en lecture.
Les liens du graphe ne changent pas. Les formes de repli sont explicitement
marquées. Les quatre langues (interface, connaissance, source, réalisation)
restent indépendantes.

La restauration ne se fonde pas sur une substitution KQ→Q ou KP→P.
Le contrat exact accepté et les preuves du R3 déjà vérifié sont nécessaires
aux exceptions. R7 interne attesté ne devient pas un libellé préféré Wikidata.
Les filtres de codes restent en vigueur pour la surface publique et
les cas refusés.

## Opération Windows / PS7

Exécuter le pack R6 isolé via `INSTALLER-R6.ps1`. Il vérifie ses empreintes,
rejoue R5, vérifie la génération R4.1, exécute les fixtures, construit un
nouveau candidat, demande au gate C4 natif de le refuser, vérifie la syntaxe
et la desserte HTTP. Choisir un port indépendant, ou `-Port 0` pour un port
éphémère. `-NoServe` prépare le candidat sans lancer le serveur final.
Aucun Git pull/push, import, serveur Gateway ni publication.

- Source du candidat : dernière génération R4.1 explicitement liée.
- Sortie : nouveau run sous LocalAppData, `PRIVATE-STATIC-CANDIDATE`.
- Rapports partageables : `REPORTS-A-PARTAGER`, pas `R5-RECHECK.json` ni les
  reçus/ressources privés du candidat.
- Documentation proposée : `DOCS-A-INTEGRER` ; `-ApplyDocs` écrit seulement
  les deux nouveaux documents et deux pointeurs de guides, si les versions
  attendues sont intactes, sans commit. Les copies d'origine sont sauvegardées.
- Reprendre le serveur avec `node <pack>/serve-r6.mjs <candidate> 4188`.

## Tests requis après la génération

1. 127 packs, 762 lignes, 77 rapports, 88 216 sidecars exacts et 4 317
   décisions réparties sans perte de compte.
2. Aucune perte d'empreinte d'un pack ou sidecar existant ; Accounting :
   6 variantes, 96 présentations candidates, pas 96 documents traduits.
3. Tester les six UI (fr, en, es, it, fi, de), langue de connaissance
   originale, locale choisie, repli, recherche, constellation, registre,
   fiche, changement de domaine, focus Governance et Accounting.
4. Inspecter les groupes de relations réhabilitées et refusées ; une
   exception autorisée n'est pas une certification. Vérifier les éléments
   structurés, les termes display-only et les légendes de repli.
5. Contrat HTTP local : GET/HEAD uniquement, accès loopback, mêmes empreintes,
   refus Host/Origin/cross-site, aucun rapport brut accessible.
6. C4 refuse le candidat privé. La validation navigateur humaine ou
   automatisée supplémentaire reste requise avant toute activation.
   Une génération locale réussie ne publie pas sur GitHub Pages.

Le rapport de couverture R6 distingue réhabilitation de libellés,
représentations typées, replis et absence restante. L'ampleur réelle de
la correction est calculée sur les données locales, pas promise à l'avance.

## Publication

La surface publique et la surface Gateway n'ont pas été modifiées.
Ne copier ni le catalogue privé, ni les sidecars R6 ni les rapports vers
GitHub Pages. Une correction publique doit être conçue avec le périmètre
du commit public et seulement les données légalement publiables, puis
soumise indépendamment aux contrôles C4 et d'admission. L'alignement
Wikidata ne suffit pas à autoriser la publication d'une représentation.
