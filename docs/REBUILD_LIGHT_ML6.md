<!-- koa-c1-docs-20261207:begin -->
> **Actualisation opérationnelle — 7 décembre 2026 :** Lecteur statique : aperçu privé ML6 V5/V6/R7, index transversal vérifié, globe + Language.  
> **Point d’entrée actuel :** [Guide d’utilisation pour les humains et les IA](ai/USAGE_C1.md) — commandes, interfaces, choix du périmètre, preuves et limites. Lire ce guide avant de suivre une procédure ancienne. Les états datés, anciens bilans et consignes de reprise ci-dessous restent des archives lorsqu’ils décrivent une situation antérieure ; les contrats, pins, verrous et preuves propriétaires restent applicables. Cette actualisation ne confère aucune qualification indépendante ni autorisation de publication.
<!-- koa-c1-docs-20261207:end -->

# Reconstruction locale privée de Konstellation Light avec diK — prototype ML6

Correctif additif pour le snapshot du 4 décembre 2026. Décompresser à la racine du dépôt local Konstellation-Light. Aucun fichier existant de Light, aucun fichier diK, aucun workflow n'est remplacé. Le patch du lecteur est appliqué exclusivement à une copie construite et échoue si le code source attendu a changé.

## Prérequis

PowerShell 7, Node.js 22+, Python 3.11+ avec les dépendances de diK installées, collection locale vérifiable contenant `kristals/index.json`, fichier officiel `light/src/assets/logo_k.svg`, source diK contenant `src/dik/cli.py`, génération V5.24.3 ou collection V6 alpha7 compatible avec le résolveur du snapshot. Pas de téléchargement, de git pull/push, ni de publication. Arrêter le serveur 4177 existant.

## Premier essai : Aerospace

```powershell
cd C:\mycode\Konstellation\Konstellation-Light
.\REBUILD_LIGHT_ML6.ps1 -Slug aerospace
```

Le script cherche une génération V5.24.3 unique sous `%LOCALAPPDATA%\Kristal\diK\v5243`. En cas d'ambiguïté ou si le dossier diffère, donner la base explicitement :

```powershell
$v5 = Join-Path $env:LOCALAPPDATA 'Kristal\diK\v5243\DIK_V5243_20261128_184905_28a68496\dictionary.sqlite'
.\REBUILD_LIGHT_ML6.ps1 -Slug aerospace -V5Db $v5
```

Ouvrir `http://127.0.0.1:4177/?ui=fi&k=aerospace&lens=constellation`. Le catalogue complet est reconstruit, mais seul Aerospace reçoit les ressources candidates. La page affiche une bannière privée et le repli en anglais est marqué [EN] et mis en italique dans les surfaces adaptées. La couverture dépend des ressources effectives. Si le port est occupé, `-Port 4178` est possible. `-NoServe` construit sans ouvrir de serveur. Ctrl+C arrête le serveur.

Les chemins par défaut proviennent des commandes précédentes : `-Collection 'C:\mycode\Kristal\kristal-public'`, `-KristalsRoot 'C:\mycode\Kristal\locals'`, `-DiKRoot 'C:\mycode\diK\diK'`. Les adapter au poste. `-ExpectedCount` vaut 127 (ne modifier que si la collection locale contient effectivement un autre nombre). `-KristalsRoot ''` limite la recherche de profils au corpus de collection. `-PythonExe` permet de fournir le chemin complet de python.exe. Si l'exécution des scripts est interdite, suivre la politique locale de confiance PowerShell; ne pas désactiver globalement les protections.

## Généralisation

```powershell
.\REBUILD_LIGHT_ML6.ps1
```

Pour utiliser V6, ajouter `-V6Collection 'CHEMIN_REEL_DE_LA_COLLECTION_ALPHA7'` (dossier de collection, pas dump). Passer aussi `-V5Db $v5` pour utiliser les deux générations simultanément. Le V6 n'est pas déduit d'un nom de dossier ni validé à distance. Les profils d'authoring sont recherchés dans la collection puis dans des dossiers immédiats `slug` ou `Kristal-slug` de KristalsRoot. Les graphes de révision différente ne sont jamais fusionnés. Un profil absent, une erreur de résolution, ou un rapport refusé est inscrit dans le rapport, sans libellé inventé. Si aucun libellé exact ne peut être compilé, aucun aperçu privé n'est servi.

## Sorties et confidentialité

Chaque exécution produit un dossier neuf sous `%LOCALAPPDATA%\Konstellation-Light\private-ml6\run-*` :

- `base-site/` : construction locale normale; C4 reste bloqué.
- `private-site/` : copie locale avec sidecars candidats et lecteur adapté; seul ce dossier est servi sur loopback. NE PAS publier ni distribuer.
- `private-reports/` : rapports bruts diK et audit, hors racine HTTP. Peuvent contenir des informations privées; ne pas partager.
- `ML6-REPORT.json` : compteurs exact/repli anglais/absence par langue et statut par Kristal. `displayOnly` est un sous-compteur, pas une catégorie additive.

Les sidecars ne contiennent que les libellés préférés observés et les empreintes nécessaires. Tous les nouveaux libellés sont candidats; pas de décision de revue fabriquée. Les identités et graphes restent inchangés. Les libellés anglais sont stockés seulement dans le pack anglais, les autres langues consultent ce pack au besoin. Les valeurs structurées et les textes documentaires ne sont pas traduits. La recherche inclut les libellés exacts dans les langues sélectionnées et les sources originales par défaut. Les alias et définitions de rapports bruts ne sont pas compilés par ce prototype. Les ressources déjà admises peuvent être ajoutées à la base avec `-ReviewedHandoff` et `-HandoffSha256` (contrat existant), puis priment sur les candidats lors de la fusion privée. C4 refuse le marqueur privé via les deux chemins de contrôle. Ce n'est pas une protection contre la copie manuelle des fichiers : ils doivent rester privés. La page privée désactive les actions de partage et de cache hors ligne; elle reste utilisable sans Internet tant que le serveur local tourne.

## Tests et limites

```powershell
node --test tests/private-dik-ml6.test.mjs
```

Quatre tests réussis sous Linux Node 22, dont une reconstruction de bout en bout avec CLI simulée, collection fictive et SVG fictif dans un checkout de test jetable. Ce SVG n'est pas livré. Le test intégral utilise un exécutable simulé POSIX, donc est ignoré sur Windows; les trois tests unitaires restent utilisables. La syntaxe JS du lecteur généré a été vérifiée. Trois tests historiques dépendant du logo échouent sur le snapshot sans ce fichier. Aucun test PowerShell, navigateur ou vraie base diK n'a été effectué ici. Le prototype ne garantit pas le raccordement à toutes les révisions locales; les divergences sont refusées et signalées. Les pourcentages ne prouvent pas une revue ni la disponibilité du V6. Les traductions des documents, la finition générale de l'interface et la revue de toutes les surfaces restent à traiter séparément.
