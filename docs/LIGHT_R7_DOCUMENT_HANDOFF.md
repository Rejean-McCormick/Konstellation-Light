# Passerelle de réalisations documentaires candidates

Sources : R6 PRIVATE-STATIC-CANDIDATE/private-site/data/catalog.json, pack scellé associé. Ne pas modifier ces fichiers. Les demandes d'association exactes non satisfaites sont exportées sous PRIVATE-WORK/missing-fields.jsonl. Elles incluent le texte original : fichier privé, à ne jamais joindre au rapport.

## Deux formats admis en entrée par -HandoffRoot

1. Format déjà utilisé dans Light R3 : light.private-document-translation/1. Le champ locale est fr/en/es/it/fi/de. slug et pack_sha256 doivent correspondre au catalogue. review_status=candidate, publication_authorized=false, semantic_authority=false. Chaque document est {path, sha256, strings:[{original,translation}]} et contient exactement les titres, extraits, sections et, pour le document d'orientation, l'introduction et thèmes du modèle R3. Aucune correspondance floue.

2. Format R7 : light.r7-document-candidate/1. Fournir un fichier R7 par scope. Le plus simple est de partir du JSON de PRIVATE-WORK/HANDOFFS de la génération ExistingOnly, qui contient tous les champs et leurs empreintes. Ne changer que le statut, translation et provider des champs UNAVAILABLE produites et vérifiées localement. status=CANDIDATE, translation=texte non vide dans la langue cible, provider=identité du producteur/version; ne pas prétendre à un statut reviewed. Les métadonnées originales demeurent inchangées. Les fichiers peuvent contenir les entrées non résolues sans les transformer en textes.
 
Pour Spek/SemantiK, faire l'association explicitement et conserver localement le manifeste d'exécution (commit, CommunicationRequest, mapping, runtime/grammaire, réalisation, source exacte et décision éditoriale). Le champ provider décrit le producteur ; l'import R7 vérifie la liaison source, pas la qualification du manifeste externe. Il n'invente aucun lien entre proposition et excerpt. Les rapports n'incluent pas les chaînes ni le manifeste privé.
 
Les six Accounting R3 restent prioritaires ; si un handoff tente de les remplacer avec un autre texte, R7 s'arrête. Les handoffs contradictoires s'arrêtent également. Les résultats du moteur local sont des candidats, même quand ils ont le même texte que l'original. Les placeholders conservés protègent certains nombres, identifiants, chemins et symboles ; ce contrôle ne vérifie pas toute la fidélité. Le modèle n'est pas une autorité lexicale.
