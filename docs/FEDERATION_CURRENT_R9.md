# Light — raccordement fédéré courant R9 (candidat privé)

Décision : Manager central, 45 dépôts maîtres, 127 Kristals, six langues FR EN ES IT FI DE. La langue est une représentation de la connaissance, pas son identité. Pas de traduction de README ou de paragraphes documentaires; les documents sources restent disponibles comme documents originaux, séparés de la réalisation structurée. R9 ne transforme pas des textes en nouvelles assertions.

## Exécution et contrôles

`scripts/federated-current.py` consomme le registre courant du Manager et relit les objets Git scellés avec le lecteur existant `federated-light.py` (seulement extraction). Le builder natif existant conserve les références d'hôte/commit. Vérification avant/après; sortie hors Git. `NATIVE-CONTRACTS.json` inventorie les contrats canoniques déclarés, sans activation. Un modèle non-v11 n'est pas synonyme d'absence de sémantique; son inventaire de fichiers reste une vue de repli jusqu'à raccordement du lecteur natif qualifié.

`project-current-ml6.mjs` réutilise uniquement les sidecars de la génération R7 précisément épinglée si le périmètre du pack antérieur et du pack courant est exactement identique (identités, graphe, relations, métriques, lecture, state_ref et surface). Les octets des sidecars et leurs liaisons sont vérifiés. Un changement de périmètre bloque les ressources de ce membre, sans transfert opportuniste. L'invocation historique exige 127 surfaces identiques pour raccorder l'index transversal. Les 762 lignes de couverture se distinguent des valeurs réelles, de la qualification, et des réalisations. Le pivot anglais du lecteur existant est signalé.

Pour une resynchronisation XKore autorisée, passer `--refresh-documentary` à `project-current-ml6.mjs`. Un membre peut être reconstruit depuis les blobs du nouveau commit si les deux générations l'identifient comme une vue documentaire du même `state_ref`, et si aucun des deux catalogues ne lui attribue de sidecar lexical ou de preuve R6. Les ressources documentaires historiques de ce membre restent dans leur génération d'origine. Les 77 périmètres de graphe doivent correspondre exactement. Le raccordement des références vérifie chaque cible à partir de son pack exact. Le rapport indique le nombre de membres documentaires reconstruits et la provenance de leurs six périmètres. Une évolution de graphe exige une génération amont et des preuves adaptées avant de poursuivre.

```powershell
python -B scripts/federated-current.py --manager $Manager --clones $Clones --registry $Registry --out $NativeRun --node $Node
node scripts/project-current-ml6.mjs $NativeRun $R7Catalog $R7CatalogSha256 (Join-Path $R9Run 'CURRENT-LIGHT') --refresh-documentary
```

Le catalogue R7 se trouve dans `PRIVATE-STATIC-CANDIDATE/private-site/data/catalog.json`
sous la racine du run R7. Fournir son empreinte propriétaire, préfixée par
`sha256:`, puis suivre [la finition du raccordement](FINITIONS_R9.md).

Le lecteur de cette génération n'effectue plus la requête c1-documents ni l'application de traductions candidates R3/R7. Le fichier additionnel `current-ui.mjs` ne modifie que la présentation de l'interface (six variantes candidates), sans modifier la table générée de Kristal-Interface ni les connaissances; les libellés manquants sont signalés plutôt que créés. La correction des chaînes restantes et l'intégration éditoriale dans le Kristal-Interface propriétaire restent à faire. Les documents sources ne sont ni traduits ni masqués comme s'ils étaient des réalisations.

Serveur loopback, GET/HEAD, catalogue et ressources scellés, aucun CORS, aucune API, aucune publication. C4 refuse le candidat. `CURRENT-READING-REPORT.json` rend visibles les périmètres réutilisés et bloqués. Aucun reçu KU9 réutilisé comme qualification courante. Les extras R6 (typed resources, exceptions) ne sont pas réimportés par ce raccordement tant que leurs contrats/liaisons ne sont pas validés sur la nouvelle génération. Les générations R6/R7 restent intactes.

## Raccordements amont encore non qualifiés

- Manager V5215/V5216 : lecteurs et prévalidations existants; raccorder les paquets natifs par état/surface/contrat, pas fabriquer un graphe v11. Accounting : conserver ses matérialisations vérifiées comme preuve; pas d'activation implicite.
- diK V5217 `scripts/read_operational_dictionary_v5217.py` et V5218 `scripts/read_encyk_observation_v5218.py` : la génération, le DB seal, le namespace/semantic ID et le mapping exact doivent être validés avant exploitation. L'index Skope local ne doit ni être téléchargé de nouveau ni être modifié.
- Integration Pack `tools/knowledge_gateway.py` : protocole JSONL, génération épinglée, notion/document datasets explicites. Il faut une nouvelle qualification sur les états courants; aucun repin de KU9 ou changement de config historique. Le serveur R9 n'est pas le Gateway.
- SemantiK Runtime Orchestrator : R8 n'a prouvé aucune activation des profils interrogés. L'activation et le contrat du résultat de communication sont des prérequis; aucun runtime externe lancé par R9.
- Spek `integrations/konstellation_light/from_spek.py` : réalisations reviewed/qualified explicitement mappées, source refs et review ref. SemantiK `integrations/konstellation_light/from_semantik.py` : CommunicationResult existant, runtime id / couverture / source refs. Ne pas inventer ces preuves ni transformer les fixtures en productions.
- Publication publique : workflows historiques indépendants, non modifiés. Pas d'archivage/suppression avant migration complète et autorisation explicite.

R9 est une base exécutable de coordination, de lecture et de contrôle privé, non le résultat final de la qualification multilingue.
