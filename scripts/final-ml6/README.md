# Konstellation Light — lot de raccordement local ML6 R3 (22 décembre 2026)
**Candidat privé additif, pas une qualification / publication.**

Ce lot part de la génération R9 effectivement auditée le 22 décembre (127 Kristals, 45 dépôts, 762 périmètres, 2 286 vues, inventaire SHA-256 98e005c351c7ef79caa55e23e0185881b77ead66f3fe3919b0b6477083be8956). Il corrige le raccordement lecteur, et non le canon. Le précédent rapport ne démontre pas la complétude linguistique et le test navigateur n'exerçait pas des projections inexistantes.

## Historique R2 — cause observée sur le poste
Le rapport Final R1 du 22 décembre contient 31 refus diK exactement `not a file: .kristal/v11/authoring.json`, et 46 erreurs Kristalizer exactement `Aucun kristal.workspace.json trouvé`. Il ne démontre ni panne d'index, ni problème de langue. Les dépôts hébergés exposent les artefacts enregistrés, et non nécessairement une enveloppe d'authoring locale.

- Light conserve la priorité du profil explicitement commité lorsqu'il existe. Sans profil, il lie le graphe exact de R9 au registre, crosswalk et catalogue v11 déclarés dans `canon/state.index.json` par les identifiants de contrats propriétaires. Un quartet unique ou la disposition canonique co-localisée du lecteur propriétaire est requis; une sélection ambiguë est refusée. Le catalogue alternatif n'est pas choisi arbitrairement. Le `Project` diK est une référence en mémoire à ces quatre fichiers vérifiés, pas un profil activé. Le véritable ProjectResolver valide ensuite schémas, namespaces, correspondances, preuves et couches. Aucun fichier de profil n'est créé ou copié depuis locals.
- Kristalizer ne reçoit plus la commande `scan` qui exige un workspace. Le lot appelle `v11_assets` puis `audit_project` et `EncyIndex` du module installé sur une copie de blobs Git au nom stable du Kristal. Le quartet choisi par Kristalizer doit correspondre exactement au quartet validé par diK. Le pointeur Skope commité, ses deux fichiers de candidats du run courant et la carte de migration éventuellement disponible sont réutilisés; pas de nouvelle acquisition ni d'inventaire documentaire. Les candidats sont en CSV propriétaire et rapport privé, sans fichier DECISIONS, stage ou validation canonique. Si aucun candidat n'est produit, l'état est NO_CANDIDATES, distinct de TIMEOUT et ANALYSIS_REFUSED. Les échecs d'analyse ne deviennent pas des refus diK.
- Historiquement, R1 est resté intact; l'installation R2 ne remplaçait que les fichiers dont l'empreinte correspond exactement au R1 distribué. Sauvegarde des précédents octets sous INSTALL-BACKUP-R1; tout fichier divergent est refusé.
- R7 conserve l'ouverture contextuelle corrigée dans R1.

## Exécuter sur Windows (PS7)
Décompresser l'archive dans un nouveau dossier hors Git et lancer INSTALLER-FINAL.ps1 -Install -Port 0. Le port 0 est sélectionné par le système; aucun serveur existant n'est fermé. Le chemin du run R9 exact et les générations V5/V6/R7 sont les chemins historiques déclarés dans les guides des propriétaires; si déplacés, passer explicitement -R9Run, -V5Db, -V6Collection, -R7Db. Un chemin absent n'entraîne pas de compilation, acquisition ou sélection implicite d'une autre génération. Au moins V5 ou V6 doit être présent. Un R7 présent mais incompatible est refusé.

-NoServe construit et vérifie, sans ouvrir le serveur final.
-Install met à jour les scripts et trois notes documentaires dans les dépôts Light, Manager, diK, et, avec -ProposeMissing, le petit correctif API et la note Kristalizer, avec sauvegardes des fichiers R1/R2 exacts et du core propriétaire, sans remplacement divergent ni commit.
-ProposeMissing appelle uniquement le lecteur d’analyse propriétaire Kristalizer pour les seules identités KQ/KP effectivement dépourvues de correspondance acceptée dans les cellules de lecture, sans refaire les recherches des identités résolues. -ProposalTimeout borne chaque processus (120 s par défaut); la progression affiche le nom et le statut de chaque analyse. Cette option ne réduit pas automatiquement les manques. Aucun stage, build, publish, activate, ni changement des 45 dépôts. Pas de parcours complet du dump ni réindexation. Sans cette option la lecture diK reste indépendante.

## Construire le candidat à partir de la fédération courante

`final_batch.py` accepte une nouvelle génération privée issue de Finition R9. Utiliser le registre Manager de cette génération et l’empreinte du `FINISH-RECEIPT.json` émis par la construction courante. Fournir les chemins locaux vérifiés des ressources diK. L’exemple utilise les trois ressources existantes. V5 ou V6 suffit, et R7 requiert V6.

```powershell
$Receipt = Join-Path $FreshFinishRun 'FINISH-RECEIPT.json'
$ReceiptSha = 'sha256:' + (Get-FileHash -LiteralPath $Receipt -Algorithm SHA256).Hash.ToLowerInvariant()
python -B scripts/final-ml6/final_batch.py --manager $Manager --light $Light --dik $DiKRoot `
    --clones $Clones --r9 $FreshFinishRun --out $NewFinalRun --node $Node `
    --registry $Registry --r9-receipt-sha256 $ReceiptSha --v5 $V5Db --v6 $V6Collection --r7 $R7Db
```

Le lot vérifie la fédération locale via Manager, le registre et l’inventaire scellés par le reçu, puis les 762 combinaisons Kristal/langue et la liaison des packs aux commits. `SUMMARY.json` conserve les empreintes du registre, du reçu de finition, de son inventaire et de sa couverture, ainsi que le nombre de Kristals documentaires reconstruits. La génération finale reste privée. Le parcours de l’installateur historique continue d’exiger son inventaire R9 d’origine.

## Sorties
- private-site/ : candidat séparé, base R9 conservée, ajout lecteur + ressources adressées par SHA-256.
- FINAL-INVENTORY.json : reçu de transport local (pas une preuve C4).
- PRIVATE-REPORTS/ : preuves de résolution, refus détaillés et éventuelles propositions. **Ne pas partager.**
- REPORTS-A-PARTAGER/SUMMARY.json : compteurs et statuts uniquement. ZIP créé dans Downloads. C'est le seul rapport à retourner.

## Limites et décision de fin
Le lot appelle le lecteur propriétaire Manager.content_catalog.inspect_content sur les 50 surfaces jusqu'ici documentaires, extraites de Git à leur révision exacte. Le lecteur natif affiche les contrats, les comptes déclarés, des échantillons bornés de contenu structuré reconnu et, lorsque le propriétaire expose des assertions, un échantillon de ces assertions. Ce n'est **pas** une conversion V11, une activation, ni la génération de réalisations linguistiques natives manquantes. Les références sans contenu restent références; les contrats inconnus ne sont pas interprétés. Les modèles natifs qui n'exposent pas de clés lexicales admises nécessitent leur propre réalisation/contrat chez le producteur. Il n'y a pas de dérivation KQ/KP à partir de mots, de Q/P par suppression de lettres ou de liens inventés.

Pour les 77 projections V11 existantes, le lot demande à diK la forme par identité, namespace et locale. Si le profil authoring n’est pas dans la surface Git, le quartet canonique est lié par les contrats enregistrés dans state.index.json et le chemin de graphe R9, puis validé par le résolveur diK. Aucun profil ni workspace n’est fabriqué. Un profil local réellement existant peut départager un refus, mais seulement si ses quatre artefacts sont enregistrés et identiques aux blobs du commit. Aucun chemin local n’est une autorité de substitution. Il ajoute uniquement de nouvelles formes exactes admissibles, en provenance du catalogue, V5, V6 ou R7 attesté. L'anglais de repli ne devient jamais la langue demandée. Les 88 216 observations historiques, les graphes, les ressources R6 et tous les sidecars existants restent intacts. Si des données sont refusées, R9 est conservé et le rapport le dit. Le lot peut produire **zéro ajout** si les sources exactes étaient déjà épuisées. Le nombre de projections natives V11 nouvelles est volontairement zéro : aucune conversion n'est autorisée par les contrats consultés.

La documentation distingue les 50 vues natives raccordées en lecture descriptive des projections sémantiques et linguistiques effectivement disponibles. Une revue navigateur à partir de la nouvelle génération est nécessaire (les tests R9 ne se transfèrent pas automatiquement). La qualification et C4 restent indépendants, le Gateway n'est pas modifié.

## Tests effectués au montage
Fixtures de 762 périmètres synthétiques et vrai module d'observation Manager sur exemples synthétiques; contrôle du lien namespace, des digests, refus des identifiants, valeurs structurées et replis; syntaxe Python/JS. Test de construction synthétique de bout en bout 45/127/762 avec 462 ajouts fictifs, 50 vues natives fictives, validation par le module Light réellement récupéré, test HTTP des ressources scellées et test de lecture Git malgré une copie de travail modifiée. Ces chiffres synthétiques ne prédisent aucun gain réel. Tests HTTP du candidat sur le poste avant pose. Pas de test Windows ni lecture du vrai index, des 45 clones privés ou du code local R9 dans l'environnement de fabrication. Le paquet refuse l'inventaire différent ou le hook R9 inconnu, plutôt que d'écraser un lecteur. Aucune garantie de correction totale avant la lecture des résultats réels.

## Validation historique R2
Test supplémentaire sans workspace ni profil avec les véritables sources GitHub de diK (schémas et ProjectResolver, 6 locales) et Kristalizer (audit_project/EncyIndex) sur quartet et SQLite synthétiques; cas de profil existant, registre absent, ambiguïté, graph non enregistré, décisions uniquement candidates. Les données réelles et Windows ne sont pas accessibles ici. Le pack exécute les tests avec les modules propriétaires installés avant construction. Aucun résultat candidat ou métrique de couverture réelle n’est prédit.

## R3 — correction des causes constatées le 22 décembre 2026

Le rapport réel FINAL-R2-REFUS-DETAILS.json contient 26 refus diK
(10 catalogues ambigus, 16 registres ambigus) et 51 refus Kristalizer
(aucun quartet trouvé par sa découverte implicite). Les 51 bindings
montrent quatre chemins enregistrés, notamment dans les sous-dossiers
`canon/domain/v11/updates/wikidata-2026-10-27-v11-1`,
`.../wikidata-2026-10-27-v11-2` et `.../kristalizer-2026-10-27`.
La recherche historique de Kristalizer ne parcourt pas ces révisions.

L'ordre de sélection est le suivant : profil commité, sélection R2
non ambiguë inchangée, profil local vérifié octet par octet en cas
d'ambiguïté, puis quartet **complet et unique** dans le dossier du
graphe R9 (catalogue éventuellement dans dictionaries/). Les
contrats logiques enregistrés sont obligatoires. Un autre registre
ou catalogue de la même révision ne peut pas être départagé par
ordre, date, label ou simple ressemblance. Le résolveur diK
valide le quartet et ses couches et preuves avant tout ajout.
Les références sélectionnées et leurs quatre SHA-256 restent
dans PRIVATE-REPORTS; les raisons codées et compteurs sont partagés.

La petite extension rétrocompatible de Kristalizer est préparée à
partir de son propre core.py installé, sur des ancres source
vérifiées. Elle accepte registered_paths et semantic_ids explicites
dans audit_project. L'API historique sans arguments additionnels
reste disponible. L'analyse Light ne cherche pas les intitulés
documentaires et ignore les correspondances d'un autre namespace.
Les recherches de noms dans l'index compact restent des propositions.
Aucun nouveau moteur, aucune traduction, aucun changement
de Skope, diK, Manager ou des 45 dépôts canoniques. En mode Install,
le core est posé seulement après validation du candidat et sauvegarde;
un fichier divergent ou modifié pendant l'opération est refusé.

Les tests R3 exécutés au montage utilisent le vrai code propriétaire
récupéré et un SQLite synthétique : découverte implicite échouée pour
un quartet imbriqué, analyse explicite réussie, profil local exact,
profil altéré refusé, ambiguïté persistante refusée, correspondance
d'un autre namespace exclue, absence de profil/workspace, invariance
des fichiers. Test synthétique 762 périmètres, syntaxe et API Manager
également réussis. La fixture R7 complète, inchangée depuis R2,
sera réexécutée avec les modules installés sur le poste (certains
modules R7 transitifs ne sont pas présents dans la copie de test).
Le vrai index 134 Go, les HEAD locaux et le navigateur Windows ne
sont pas disponibles au montage. **Aucun nombre de résolutions
supplémentaires ni de labels nouveaux n'est garanti.**
