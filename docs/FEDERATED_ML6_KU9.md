# Raccordement fédéré ML6 / KU9 — candidat 18 décembre 2026

Le lecteur natif fédéré a été vérifié sur le poste propriétaire :
45 dépôts, 127 Kristals (77 sémantiques, 50 documentaires), HEAD distantes
privées concordantes. Les projections diK/ML6 déjà calculées ne doivent
être réutilisées que si les 127 surfaces et les projections pertinentes
sont identiques. Ne jamais réétiqueter une génération KU9 scellée.

## Premier lancement (PowerShell 7)

```powershell
.\LANCER_LIGHT_FEDERE_ML6_KU9.ps1 -NativeRun $Run -Mode ML6
```

Le ZIP du rapport final KU9 exact est recherché par son nom connu dans
Downloads et les racines locales Kristal/Light; sinon fournir `-Ku9Report`.
Le digest SHA-256 du membre JSON du rapport est celui du rapport daté,
pas celui du ZIP. Aucune supposition sur les chemins de la génération.
Le rapport final réel du 11 décembre confirme les six langues, 127 membres, 2 060 références intactes et six bases scellées. Le script suit d'abord le descripteur exact `industrial.json` et son hash, puis cherche les références de fichiers JSON portant un hash dans
les preuves scellées, vérifie le vrai lanceur KOA-PRIVE et la configuration
KU5F qui épingle le catalogue ML6. Si ces références ne peuvent pas être
résolues de façon unique, arrêt sans modification; fournir le rapport,
le lanceur et les pins concernés pour adapter le résolveur. `-ResolveOnly`
effectue uniquement cette résolution locale.

Le lanceur qualifié est invoqué avec `-Action audit`; exiger NO_CHANGE.
L'ancienne base diK, les bases FTS5, les manifestes et le site KU9 ne sont
ni modifiés ni copiés. La projection ML6 fédérée vérifie les packs natifs
et les packs du catalogue scellé, la couverture exacte, state_ref, surface
digest, graphe, relations, lectures et métriques. Elle vérifie aussi
les sidecars ML6 dans les six langues; les références partagées conservent
les hashes des graphes/crosswalks et sont rebondées vers les packs fédérés
uniquement si les identités sont inchangées. La sortie hors Git est nouvelle,
locale, scellée, interdite à C4. L'interface ML6 lit les labels candidat ou
revus avec leur provenance; aucune nouvelle acquisition/qualification.
Les sources GitHub des packs demeurent les commits fédérés. Port 4182.

`-RefreshFederation` capture de nouveau les 45 clones et vérifie la
concordance distante, sans fetch ni push. Passer `-NativeRun` pour réutiliser
un run vérifié exact. Une modification d'une seule surface bloque le
raccordement complet: un rebuild diK/ML6/KU9 sera requis, pas une acceptation
de nouvelles empreintes.

## KU9

`-Mode KU9` effectue les mêmes contrôles puis lance l'original
`KOA-PRIVE.ps1 -Action light`. Un reçu local atteste la concordance de
périmètre à la fédération. Le Knowledge Gateway reste attaché à son
catalogue et chemin historiques qualifiés; la nouvelle génération ML6
ne reçoit pas les routes API KU9, et n'hérite pas de la qualification.
Pour rebrancher physiquement le gateway vers un nouveau catalogue et
supporter des surfaces modifiées, il faut le rapport/manifestes, le
client et la procédure de reconstruction KU1–KU9 du propriétaire,
puis une nouvelle qualification. Ne pas fabriquer de configuration
ou remplacer les pins.

Aucun lien avec un déploiement public, aucun commit ou push.
