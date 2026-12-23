# diK — augmentation de lecture privée ML6 finale (22 décembre 2026)
Complète DIK_CONSOMMATION_LIGHT_R6.md et DIK_GUIDE_MAITRE_RESOLUTION_LOCALE.md. Le lot appelle load_authoring_project, ProjectResolver, OperationalDictionary et Collection; si le livre R7 exact et les preuves R4/R5/R6 sont disponibles, le parcours propriétaire resolve-light-r7.enrich est réutilisé. Les sources sont des générations préexistantes, lecture seule, aucune recompilation.

La priorité existante du résolveur est inchangée. Les libellés historiques R9 ne sont pas remplacés. Toute augmentation exige le graph/catalog digest, namespace, identité répertoriée, langue demandée égale à langue effective, statut resolved ou OBSERVED_LABEL et une provenance autorisée par le contrat privé. Les identifiants techniques, valeurs structurées et représentations seules ne deviennent pas des noms. R7 ne devient pas un libellé Wikidata préféré, et les nouveaux sidecars demeurent candidats non qualifiés.

Les preuves complètes de la résolution restent dans le run privé de Light. Aucun changement du registre, crosswalk, décision R7, lexique ou dump. Si le résolveur ne trouve pas une forme, le repli ou l'absence continue d'être affiché; un candidat issu d'une recherche Skope/Kristalizer exige encore des preuves sémantiques. Il n'y a pas de traduction de Markdown.

## R2 — absence de profil authoring dans les exports
La référence Project est construite en mémoire à partir des quatre Logical Artifacts v11 enregistrés (graphe R9 exact, registre, crosswalk, catalogue). Si un profil commité existe, load_authoring_project conserve la priorité. Le ProjectResolver garde les validations propriétaires et l’ouverture R7 de R1. Aucun contrat ou contrôle diK n’est modifié; aucun profil local ni migration de canon.


## R3 — ambiguïtés de sélection
Les 10 refus de catalogue et 16 refus de registre R2 sont traités
par la sélection documentée dans Light, avant l'appel à ProjectResolver.
Le quartet explicite est toujours validé par inspect avec
LegacyWikidataReader; aucun contrôle de namespace, schéma, identité,
preuve ou couche n'est désactivé. Le mode Project explicite ne vaut
ni profil actif, ni qualification, ni admission. diK n'est pas
modifié. Les générations V5/V6/R7 existantes sont réutilisées.
