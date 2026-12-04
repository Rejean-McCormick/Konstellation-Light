# Konstellation Light — correctif de reconstruction locale

Base : snapshot du 4 décembre 2026. Ajoute uniquement `scripts/rebuild-local.mjs` ; aucun fichier source historique n'est remplacé. Extraire à la racine du dépôt local maître. Node.js 22 recommandé.

## 1. Rafraîchir le lecteur sur les packs présents

Dans PowerShell, depuis la racine Konstellation-Light, arrêter l'ancien serveur (Ctrl+C).

```powershell
$site = Join-Path $env:LOCALAPPDATA ('Konstellation-Light\preview-' + (Get-Date -Format yyyyMMdd-HHmmss))
node scripts/rebuild-local.mjs --out $site
if ($LASTEXITCODE -eq 0) { node scripts/serve-light.mjs $site }
```

Ouvrir http://127.0.0.1:4177/?ui=fi&k=accounting . Le catalogue et les packs existants sont copiés à l'identique après contrôle d'intégrité, les fichiers du lecteur viennent de `light/src`. Aucun ajout de Kristal ni de traduction sémantique. L'ancien site reste intact. Si le logo officiel est absent, l'aperçu ne l'affichera pas.

## 2. Reconstruction complète (collection locale)

Adapter le chemin de la collection au poste. La collection doit contenir `kristals/index.json`, et le logo officiel doit être présent sous `light/src/assets/logo_k.svg`. Ne pas inventer ce dernier.

```powershell
$collection = 'C:\mycode\Kristal\kristal-public'
$site = Join-Path $env:LOCALAPPDATA ('Konstellation-Light\build-' + (Get-Date -Format yyyyMMdd-HHmmss))
node scripts/rebuild-local.mjs --collection $collection --expected-count 127 --out $site
if ($LASTEXITCODE -eq 0) { node scripts/serve-light.mjs $site }
```

Pour des ressources lexicales effectivement admises par le contrat historique, ajouter `--localizations CHEMIN` à la commande de reconstruction. Ce n'est pas une connexion automatique à diK. Le contrat cible de projection publique ML6 reste à implémenter/qualifier ; aucun candidat ou dictionnaire privé n'est automatiquement exporté. Le nombre de Kristals est contrôlé, jamais forcé. La reconstruction complète utilise le script propriétaire en mode `--local-only YES`. Aucun accès réseau, aucun Git push, aucun déploiement. La sortie doit être un dossier neuf hors du dépôt ; C4 demeure bloqué pour la collection réelle.

## Tests de ce correctif

Sur le snapshot fourni, Node 22 : rafraîchissement de 126 packs, catalogue inchangé, `app.js` identique à la source, titre finnois Kirjanpito, contrôle d'intégrité PASS, C4 BLOCK_REAL_COLLECTION, zéro Kristal avec localisation. Logo absent. Les tests existants ML6 sélectionnés donnent 17 succès et 3 échecs dus à l'absence du SVG officiel. Le build complet de la collection réelle et la recette navigateur ne sont pas validés dans ce snapshot : collection source absente et logo manquant.
