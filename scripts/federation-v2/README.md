# Konstellation Light — adaptateur de lecture fédération v2 (candidat)

Ce correctif est basé sur le snapshot fourni `znapshot_Konstellation-Light_12290809.zip` (historique : 0.5.2-semantic-presentation-preview, consolidation du 2026-12-07). Le chemin natif du lecteur est intégré : `scripts/federation-v2/build_preview.py` → extraction des blobs Git exacts existante → constructeur `scripts/build-federated-light.mjs` → **UI Light réelle** (`light/src/app.js`, graphe, lecture documentaire, inventaire local). Les anciens lanceurs, la génération actuelle de site, le chemin historique 45 hôtes et les qualifications ML6 restent inchangés.

## Lancer le lecteur natif Light V2 après activation

```powershell
& "$Light\LANCER_LIGHT_FEDERE_V2.ps1" -ManagerRoot "$Root\Kristal-Manager" -FrameworkRoot "$Root\Kristal-Framework" -CloneRoot "$Root\Kristal-GitHub" -Audience local-private
# Préparer le site seul, sans démarrer de serveur : ajouter -NoServe
```

Le registre actif vient de Manager (`default_registry`, pointeur d'activation vérifié) ; `-Registry` permet de passer explicitement un registre V2 vérifié. La sortie est unique et hors Git (`%LOCALAPPDATA%\Kristal\konstellation-light-federation-v2\run-...`). Le serveur existant est exclusivement sur `127.0.0.1:4181`, lit son inventaire scellé et ne sert ni blobs Git, ni catalogue de routage, ni credentials. Aucune génération précédente n'est remplacée. Les preuves sources `FEDERATION-SOURCES.json` et la projection de routage `ROUTING-CATALOG.json` restent hors du site servi. Les sources extraites sont supprimées à la fin de la construction.

Le mode `local-private` ne fait aucune requête réseau : lecture des commits locaux exacts validés, y compris les hôtes privés accessibles au poste. Les surfaces privées limitées ne sont autorisées que dans ce mode ; leur état V9, manifeste et tous les octets sont revérifiés, sans prétendre être une capsule AI, un graphe sémantique validé ou une publication. Light affiche la navigation dérivée et des extraits Markdown bornés. Le profil complet conserve le lecteur sémantique et documentaire existant.

Pour tester **localement seulement** les Kristals explicitement publics, utiliser `-Audience public-candidate`. Ce mode exclut les noms, fichiers, métadonnées et compteurs des hôtes privés ; le profil limité n'est jamais admissible. La visibilité GitHub, le SHA distant et les catégories publiques sont revérifiés avant et après capture. Les changements en cours de construction font échouer l'ensemble. La construction d'un catalogue public vide réussit mais ne démarre pas l'UI, qui exige au moins une entrée. Les deux modes affichent un avertissement local et C4 doit refuser la publication ; aucun enrichissement ML6 ni qualification indépendante n'est reproduit.

## Capturer un candidat catalogue local

À partir de PowerShell 7, après installation vérifiée du pack et adoption du nouveau registre:

```powershell
$Root = 'C:\mycode\Kristal'
$Light = 'C:\mycode\Konstellation\Konstellation-Light'
# Remplacer par le nouveau chemin exact indiqué par l'outil de migration.
$Registry = '<registre v2 effectivement vérifié>'
$Catalogs = Join-Path $env:LOCALAPPDATA 'Kristal\reader-catalogs'
New-Item -ItemType Directory -Path $Catalogs -Force | Out-Null
$Out = Join-Path $Catalogs ("light-public-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + ".json")
py -3 -B "$Light\scripts\federation-v2\export_catalog.py" --manager "$Root\Kristal-Manager" --framework "$Root\Kristal-Framework" --registry $Registry --clones "$Root\Kristal-GitHub" --audience public --out $Out
if ($LASTEXITCODE -ne 0) { throw 'Candidat catalogue bloqué; aucun déploiement.' }
```

Le script utilise le nouveau registre de routage et la fonction existante Manager de vérification des surfaces Git commitées (lecture, validation des fichiers/hash et extraction temporaire en dehors des clones). Il n'utilise ni un workspace non commité, ni le vieux groupe thématique, ni un accès distant implicite. Le profil public exige `kristal.github-read-surface/1.0`; une surface privée limitée `README.md` ne devient pas une capsule AI ni une projection publique par un changement d'ACL.

Le mode `public` n'examine aucune route privée et ne la transmet pas au navigateur, ne révèle pas son existence ou son nombre; les seules routes éligibles sont explicitement classées publiques dans le registre, vérifiées comme publiques par l'API GitHub et épinglées au même SHA distant/local, avec revérification avant écriture. Pour les catégories publiques, ajouter des Topics GitHub publics de la forme `kristal-category-<slug>` (ex. `kristal-category-formal-sciences`) après revue. Aucune catégorie du registre privé n'est copiée par ce mode.

Un refus ou un drift interrompt la capture entière; le fichier de destination ne doit pas exister. Le mode `local-private` expose uniquement dans un fichier local les observations du nouveau registre et les objets Git commis, même si une mise à jour locale n'a pas encore été poussée. Il n'effectue aucun accès distant et peut contenir des métadonnées sensibles. **Ne jamais le placer dans un dépôt public, un dossier d'artefacts public, une application Web publique ni un déploiement GitHub Pages.** Utiliser un emplacement privé hors Git. Aucun token n'est injecté dans les JSON.

Une migration initiale conservant tous les hôtes privés peut produire un catalogue public de **zéro entrée**, résultat normal et non défaut. Il faudra effectuer les changements de visibilité séparément, après contrôle du contenu/historique, avec la politique propriétaire et les autorisations de diffusion publique applicables. Aucun push, changement de visibilité, qualification ou publication n'est exécuté ici.

## Interface du module ESM (public seulement)

`catalog_loader.mjs` est indépendant du framework UI. Pour une future application distribuée après qualification et revue C4 (distincte de la prévisualisation native locale ci-dessus), importer ces fonctions depuis le module de catalogue approuvé :

```javascript
import { loadPublicCatalog, fetchVerifiedEntrypoint } from "./scripts/federation-v2/catalog_loader.mjs";

// Le manifeste de déploiement approuvé (à intégrer dans Light) fournit l'URL
// et éventuellement le digest exact de la génération autorisée.
const catalog = await loadPublicCatalog(approvedCatalogURL, {
  expectedOwner: "Rejean-McCormick",
  expectedDigest: approvedCatalogDigest,
});
// Utiliser catalog.kristals pour la navigation, catégories et recherche.
// Charger à la demande seulement:
const row = catalog.kristals.find(k => k.slug === selectedSlug);
const markdown = row ? await fetchVerifiedEntrypoint(row, catalog.owner) : null;
// Transmettre au composant de rendu existant et sûr (pas innerHTML brut).
```

Le module refuse les catalogues privés, propriétés supplémentaires, digests altérés, routes incompatibles, entrée de surface limitée et entrées hors périmètre. Il forme des URLs publiques fixes sur `raw.githubusercontent.com` au commit exact et vérifie les octets de l'entrée via Web Crypto. Aucun cookie, aucune authentification, aucune récupération de données privées ni repli sur une branche mutable ne sont ajoutés au navigateur. Utiliser HTTPS ou le serveur localhost de développement. Pour un catalogue externe, un digest approuvé séparément est obligatoire. Le digest propre au catalogue ne prouve pas à lui seul l'identité de son éditeur.

L'entrée de lecture ne représente qu'un point de départ; le lecteur ML6 actuel doit conserver ses contrôles de manifestes, graphe, références, matériaux, droits et profils. Les 50 vues hors graphe V11, contrats d'identité et observations sémantiques ne sont ni générées ni remplacées. Ne pas reconstruire un Kristal pour satisfaire un compteur de Light. Le module ESM n'est pas branché par défaut au déploiement public ; le constructeur natif local intégré est le chemin V2 testé. Une future mise en ligne reste conditionnée à la qualification et à la revue de son point d'entrée. Ne pas mettre en ligne un nouveau catalogue simplement parce que ces tests passent.

## Vérifications hors ligne

Depuis le dossier `scripts/federation-v2`, définir le Framework installé et lancer:

```powershell
$env:KRISTAL_FRAMEWORK_ROOT = 'C:\mycode\Kristal\Kristal-Framework'
py -3 -B -m unittest discover -s tests -p "test_*.py" -v
node --test tests/test_catalog_loader.mjs
```

Les tests Python utilisent des hôtes et des réponses GitHub simulés, les tests JS une projection synthétique validée par le Framework. Aucun accès GitHub durant les tests; ils établissent la séparation des audiences, la stabilité des pins/digests et le refus de données non publiques. Ils ne contactent pas le compte GitHub réel. Les tests natifs additionnels ci-dessous utilisent le snapshot Light fourni et son propre constructeur (avec petites surfaces synthétiques) :

```powershell
node --test tests/federated-singleton-v2.test.mjs tests/federated-light.test.mjs tests/kristal-v10.test.mjs
```

Ils vérifient les aperçus natifs privé/public-candidat, la navigation du profil privé limité, le refus C4, l’intégrité des fichiers et la régression V1. Les quatre tests Python `test_build_preview.py` contrôlent l’orchestration (capture publique séparée, nettoyage des fichiers sources, sortie vide et refus du drift), et les quatre tests historiques `tests/test_federated_light.py` valident l’extraction Git réelle, les budgets et l’absence d’écrasement. Ils ne démontrent pas qu'un site basé sur vos 127 dépôts réels a déjà été construit ni qualifié. Le snapshot ne contient pas `light/src/assets/logo_k.svg` : le constructeur natif privé gère son absence, mais un test historique indépendant du constructeur public échoue sur cet asset manquant (non fabriqué ni remplacé).
