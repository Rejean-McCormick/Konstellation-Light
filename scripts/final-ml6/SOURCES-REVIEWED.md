# Sources de code vérifiées avant mise au point
Lecture des dépôts accessibles sur GitHub (branches par défaut; les identifiants ci-dessous sont des SHA de blob retournés au moment de l'inspection). Les copies locales non commitées du pack R9 ne sont pas accessibles ici; l'inventaire exact contrôlé au runtime lie le candidat au rapport navigateur fourni.

| Dépôt | Fichier | Blob Git |
|---|---|---|
| Konstellation-Light | shared/public-knowledge.mjs | 4d3fad18849c70441908243722873a218cd7dee9 |
| Konstellation-Light | scripts/rebuild-light-ml6.mjs | fb91f0c61d0156eeb1a3a1788626e63d84fba2d2 |
| Konstellation-Light | scripts/resolve-light-r7.py | 6916c10d40e5bcca038fcd6dd7344576e8319374 |
| Konstellation-Light | shared/multilingual-read.mjs | 6a71e2fae3aa0b51556cd8be7d51b78ed6259961 |
| Kristal-Manager | kristal_manager/github_federation.py | 85eb6c28a86eeb94891ae9022d08c7476fac8939 |
| Kristal-Manager | kristal_manager/content_catalog.py | 70baad02babf70652b48e07ce13d6118eeafba04 |
| Kristal-Manager | kristal_manager/native_contract_reader.py | 0a7f15da5bd5b2802d898acf9977247901a31953 |
| diK | src/dik/wikidata_v6.py | 06d7880cab814eaa240790c43c194e4efe46f2d8 |
| diK | src/dik/operational_v5.py | 38effc348fd3ebb041b7d98c2eacd62cabe75637 |
| diK | src/dik/operations.py | a86820af345be9b3c6bde7fa5870e8bb8dc88913 |

Les documents de rôles et de contrats natifs Framework / Authoring Kit V5.21.4–V5.21.6.1, les guides de résolution diK et les guides Skope/EncyK et Kristalizer ont aussi été consultés. Les outils propriétaires sont appelés depuis leurs checkouts installés, pas copiés dans ce paquet. Aucune preuve nouvelle de disponibilité des 45 dépôts privés distants ne découle de cette inspection.

## Vérifications R2
- Kristal-Authoring-Kit/tools/kristal_v11_core.py : contrats v11 enregistrés et validation.
- Kristalizer/kristalizer/core.py : d789875b43d801eb3f6126be1d4b966e89d858ca (discover, v11_assets, EncyIndex, audit_project).
- Konstellation-Light/shared/public-knowledge.mjs : sélection du graphe enregistré R9.
- diK/src/dik/_framework/dictionaries.py : cec0e5181832ce5a1fed9970a6005f847eb88964.
- diK/src/dik/_framework/schemas/v11 : schémas réellement testés avec ProjectResolver.


## R3
Inspection directe des 77 entrées du rapport réel FINAL-R2-REFUS-DETAILS.json :
26 refus diK et 51 refus de découverte Kristalizer. Les chemins
et SHA-256 explicites du rapport montrent les répertoires imbriqués
de révision, et non une absence générale de fichiers v11.
Le correctif est vérifié sur le même blob core.py de Kristalizer
et les mêmes sources diK déjà identifiées plus haut; aucune
nouvelle source de connaissances ni copie EncyK n'est ajoutée.
