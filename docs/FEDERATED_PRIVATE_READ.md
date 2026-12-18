# Lecture native fédérée privée — candidate du 18 décembre 2026

La fédération Manager couvre 45 hôtes GitHub privés (23 collections et 22 hôtes
autonomes), 127 Kristals. Bootstrap a posé les identités hôtes sur les 45
dépôts. Cette extension est un **lecteur de snapshots Git locaux**, non une
nouvelle qualification KU9 ni une publication. Le catalogue historique et
la distribution C4 restent indépendants.

## Lancer le lecteur

Depuis la racine de Light, PowerShell 7, Python 3.11+, Node.js 22+ et Git.
Manager et Bootstrap doivent contenir les modules de fédération installés
et les plans approuvés. Terminer une éventuelle publication documentaire et
fermer les tâches Git concurrentes avant la lecture.

```powershell
.\LANCER_LIGHT_FEDERE.ps1
```

Le lanceur vérifie les 45 clones propres en main, leur origin HTTPS, le registre
Manager vérifié, le plan Bootstrap exact, la lignée d'adoption et les identités
des membres. Il capture les blobs Git committés (pas les octets arbitraires du
worktree), vérifie les empreintes v10 par le lecteur natif, projette un catalogue
avec le commit exact de chaque hôte et sert seulement sa génération privée
sur `http://127.0.0.1:4181/`. La génération est située hors Git, sous
`%LOCALAPPDATA%/Kristal/konstellation-light-federation/run-*`. Le navigateur ne
reçoit ni le registre Manager, ni les sources brutes, ni un jeton GitHub.

`-VerifyRemote` ajoute des contrôles GitHub en lecture de compte, visibilité
privée et HEAD; aucun fetch, pull, push ni changement ACL. Sans cette option,
le contrôle distant est historique et le contenu est celui des clones locaux
au moment de la capture. Si les clones sont en retard, les synchroniser via
une procédure séparée approuvée. Relancer produit une nouvelle génération et
préserve les précédentes. `-NoServe` prépare sans ouvrir le serveur.

Pour réutiliser une génération existante, indiquer son chemin exact :

```powershell
.\LANCER_LIGHT_FEDERE.ps1 -ExistingRun $Run -Port 4181
```

Ne pas exposer le port sur le réseau, ne pas utiliser un proxy public. Ce
lecteur est local mono-utilisateur, pas un service multi-utilisateur authentifié.
Le serveur écoute uniquement en loopback, vérifie Host/Origin et les fichiers
contre l'inventaire, refuse les requêtes hors périmètre, sans cache ni API.
Les commandes partage/hors ligne sont masquées et aucun service worker n'est
livré. Les liens de source GitHub portent les commits privés exacts et
nécessitent une session utilisateur autorisée si ouverts.

## Frontières

- `FEDERATION-SOURCES.json`, hors du site servi, conserve la provenance hôte
  par commit, index et arbre membre. `SITE-INVENTORY.json` scelle les fichiers
  servis. `READING-REPORT.json` est le bilan natif.
- Les 127 slugs et state_ref historiques sont vérifiés par le registre; une
  mise à jour de contenu sur la même identité est lue si sa surface v10
  est valide. Une évolution de topologie ou de state_ref demande un nouveau
  traitement Manager/Bootstrap; ne pas modifier les pins pour obtenir un PASS.
- Les projections natives existantes produisent graphes et extraits
  documentaires; les noms de contrat historiques ne sont pas des autorisations.
- Les couches diK ML6 et Knowledge Gateway KU9 **ne sont pas reconstruites ni
  réutilisées automatiquement**. Conserver le lanceur KOA-PRIVE et toutes ses
  générations qualifiées. Leur raccordement futur exige les pins exacts et
  une qualification distincte.
- Le gate C4 existant refuse explicitement cette génération. Ce site n'est
  pas un artefact Publisher, Pages, Doc Server ou une sauvegarde portable.
  Ne pas le transférer, le committer ou l'exposer publiquement.

Validation : tests Git de blobs exacts, contrôles v10 et refus C4 sur fixtures;
69 surfaces historiques complètes ont été projetées (20 graphes, 49
documentaires); 201 fichiers déclarés manquent dans le SmartDump, affectant
58 surfaces. Le contrôle intégral des 127 et la navigation sur Windows
restent à effectuer sur les clones réels. Le logo absent du snapshot n'est
pas recréé : le lecteur privé conserve le nom textuel si nécessaire.


## Raccordement ML6 / KU9 — candidat

Voir [le parcours de réutilisation exacte](FEDERATED_ML6_KU9.md). Le Gateway KU9 demeure lié à sa génération scellée; aucune qualification transférée.
