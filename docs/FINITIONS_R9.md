# Konstellation Light — finition du raccordement R9

## Contrat

Kristal Manager coordonne la fédération Git courante (45 dépôts / 127 Kristals).
Les clones sont dans `C:\mycode\Kristal\Kristal-GitHub`. Les dépôts individuels
et leurs commits restent propriétaires de leurs Kristals. Light lit les surfaces
dérivées correspondantes ; il ne constitue pas un registre central concurrent.
Le dépôt historique kristal-public n'est ni importé, ni modifié, ni supprimé par
cette finition. Son archivage/suppression est indépendant et nécessite de vérifier
les consommateurs restants et les liens publics.

La langue de l'interface et la projection de connaissances sont deux choses
distinctes. La production linguistique du système est une projection d'une
ressource sémantique dans une langue, pas une traduction des paragraphes Markdown.
diK et sa copie locale Wikidata, Kristalizer, Skope, Spek et SemantiK conservent
leurs contrats propres ; Light ne reconstitue pas leurs résultats, n'invente pas
de connaissances et ne fait pas de traduction documentaire. Une représentation
typée, un alias de présentation ou un repli explicitement marqué n'est pas un nom
canonique. Les originaux sont consultables volontairement dans les documents sources.

## Finition

Reprendre le candidat courant R9 exact, restaurer les 462 ressources typées R6 en
vérifiant leur chaîne d'inventaires, la liaison à chaque scope et à chaque sidecar
immuable. Ne pas importer la couche R7 de traduction (ni les variantes R3).
L'ancien catalogue R7 n'est utilisé que comme preuve historique du rattachement
R6 ; ses ressources documentaires ne sont pas servies. Les packs et sidecars R9,
ainsi que l'index de références partagées déjà rattaché aux commits courants,
restent inchangés octet pour octet. Aucune identité locale n'est fusionnée par
une référence Wikidata commune.

Pour les 77 vues sémantiques : afficher les projections et les ressources typées
existantes dans les six langues opérationnelles (fr, en, es, it, fi, de).
Un libellé peut manquer ; le repli anglais est marqué [EN] et une représentation
non lexicale ne devient pas un nom. Pour les 50 autres vues : inventaire et
navigation documentaires seulement. Aucun graphe sémantique n'est inféré depuis
un README, des titres ou des chemins de fichiers. L'absence de projection
raccordée ne démontre pas que le Kristal natif n'a aucune connaissance.

Les 762 scopes sont des vérifications de disponibilité et de rattachement, pas
762 traductions complètes ni une certification sémantique. Un inventaire
documentaire n'est pas une projection multilingue. Les liens Markdown sont
rattachés à une racine de fichiers effectivement retrouvée dans le commit
courant ; à défaut de racine non ambiguë, lien externe non généré.

## Exécution

Le pack Finition-R9 a deux entrées historiques explicites (les générations R9 et
R7 du 20/21 décembre 2026) et lit les HEAD locaux de la fédération.
Un changement d'état, de contenu, de provenance ou de commit demande une
nouvelle capture R9 / une production sémantique appropriée, jamais un rebinding
supposé. Les scripts sont installables dans `scripts/finish-r9`, sans commit.

Pour une nouvelle génération privée XKore, transmettre le registre Manager
vérifié et l'empreinte SHA-256 de ses octets à la finition. `R9_RUN` contient
le dossier `CURRENT-LIGHT` produit par le [raccordement R9](FEDERATION_CURRENT_R9.md)
avec `--refresh-documentary`.

```powershell
node scripts/finish-r9/finish.mjs $R9Run $R7Run $Clones $Output --current $Registry $RegistrySha256
```

`$RegistrySha256` est au format `sha256:<64 caractères hexadécimaux minuscules>`.
La finition vérifie la provenance Manager des 127 packs, les HEAD locaux
des 45 dépôts, les 462 preuves R6 et les cibles de l'index transversal.
Le reçu `FINISH-RECEIPT.json` lie le registre, l'inventaire de site et les 762
périmètres à leurs empreintes. Pour préparer la génération finale, employer
`final_batch.py` avec ce nouveau run, le même registre et l'empreinte du reçu
comme décrit dans le [guide ML6 final](../scripts/final-ml6/LIGHT-FINAL-ML6.md).
Le run historique reste accessible par son invocation d'origine.
La référence de lecteur R6 incluse est une entrée de reconstruction, pas le
lecteur servi. Le lecteur produit est débarrassé du moteur documentaire R3/R7.
Le port 0 sélectionne automatiquement un port libre. Le serveur est strictement
loopback, GET/HEAD uniquement, sans accès aux rapports privés ni aux sources
locales ; aucun service worker privé n'est servi.

L'installateur lance les tests synthétiques sur 127 Kristals / 762 scopes,
puis le montage réel avec les contrôles d'intégrité, et vérifie l'ensemble des
ressources HTTP. Le reçu attendu, FINISH-RECEIPT.json, décrit les nombres réels ;
COVERAGE-762.json expose uniquement une classification par scope, pas les
libellés. Les anciennes générations ne sont pas modifiées.

## Critère d'arrêt

Un candidat local cohérent, syntaxiquement et structurellement vérifié, avec
raccordement exact des 127 vues et 462 preuves, puis contrôle navigateur des
six langues et des cas Accounting/Governance. Rien ne justifie de créer un autre
lexique, une nouvelle fédération ou un autre moteur documentaire.

La qualification éditoriale/sémantique, les projections natives non raccordées
des 50 vues, l'activation native, le Gateway et la publication C4 ne sont pas
évalués ni autorisés ici. La publication publique requiert une surface
explicitement admissible et une vérification C4 selon le contrat existant.
Ne jamais publier une copie de ce candidat privé. Ne jamais transformer un
contrôle de digest en approbation de contenu. Lorsque les projections natives
existantes sont réellement disponibles, leur propre contrat de production doit
être utilisé ; aucun traitement des paragraphes originaux n'est requis.
