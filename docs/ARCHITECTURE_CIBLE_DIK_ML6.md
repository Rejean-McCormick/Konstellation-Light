<!-- current-federation-r9 -->
> **2026-12-21 — Fédération courante R9 (candidat privé).** Kristal Manager coordonne les 45 dépôts; aucune traduction de documents; aucune publication. [Contrat et procédure R9](FEDERATION_CURRENT_R9.md). Les qualifications et procédures historiques restent circonscrites à leurs générations.
<!-- /current-federation-r9 -->

<!-- koa-c1-docs-20261207:begin -->
> **Actualisation opérationnelle — 7 décembre 2026 :** Lecteur statique : aperçu privé ML6 V5/V6/R7, index transversal vérifié, globe + Language.  
> **Point d’entrée actuel :** [Guide d’utilisation pour les humains et les IA](ai/USAGE_C1.md) — commandes, interfaces, choix du périmètre, preuves et limites. Lire ce guide avant de suivre une procédure ancienne. Les états datés, anciens bilans et consignes de reprise ci-dessous restent des archives lorsqu’ils décrivent une situation antérieure ; les contrats, pins, verrous et preuves propriétaires restent applicables. Cette actualisation ne confère aucune qualification indépendante ni autorisation de publication.
<!-- koa-c1-docs-20261207:end -->

# Konstellation-Light — architecture multilingue

**Guide de développement — système cible achevé.** Ce document spécifie le fonctionnement de ce dépôt, indépendamment du niveau d’implémentation actuel. Le registre [CODE_A_METTRE_A_JOUR_MULTILINGUE.md](CODE_A_METTRE_A_JOUR_MULTILINGUE.md) sépare les travaux et vérifications; les preuves et contrats historiques restent valides dans leur périmètre. Référence inter-dépôts : kOA Digital Ecosystem, `docs/2-Technical-Reference/40-integration/multilingual/ARCHITECTURE_MULTILINGUE_REFERENCE.md`.

## Rôle et frontières

**Lecture publique hors ligne.** Consomme les projections publiques autorisées des six langues. Résout sur un pack local minimal, pas via diK privé. Les articles et liens Spek portent la langue effective; le pivot anglais de libellé est en italique.

Interfaces et partenaires : Konstellation-Publisher, kristal-public, diK, Kristals, Spek. Ces liens sont logiques; aucun couplage réseau ou appel direct à tous les systèmes n’est imposé. Les contrats propriétaires, épinglés et adaptés explicitement, régissent les échanges.

## Comportement du lecteur

La préférence de langue est indépendante de la sélection de graphe. Toutes les surfaces (résultats, menu sémantique, survol, relations, fiches, définitions, filtres) utilisent la même résolution; le changement de langue invalide les caches linguistiques, pas la navigation. La recherche par alias retourne une référence typée et conserve le contexte. Les publications Spek épinglées peuvent être ouvertes sans confondre article et connaissance. La surface publique fonctionne hors ligne sur le pack admissible ML6; aucune lecture privée ni contournement C4.

## Contrat multilingue commun

**La langue est une représentation, pas une identité.** Les objets, assertions, rôles, règles, références et autorisations gardent les mêmes identifiants et révisions lors d’un changement de langue. Les applications distinguent : (1) locale d’interface et messages, (2) langue des connaissances et termes (diK), (3) langue des textes sources, (4) langue de réalisation grammaticale ou éditoriale (SemantiK/GF/Spek). Ces quatre dimensions peuvent différer. Les libellés d'interface propres à un produit restent dans ses ressources i18n, non dans un dictionnaire sémantique concurrent.

Les profils sont **6 langues** (`fr en es it fi de`), **14 langues** (les six + `nl sv da no nn et af pt`), **80 langues** (sélection configurable) et **Toutes les langues**. Les profils applicatifs sont des engagements explicites par surface, pas des plafonds techniques. Une application peut consommer plus de langues si son contrat, ses ressources et ses gates le permettent. Les profils de compilation de diK ne portent pas les noms des applications. `mul` est hors quota, `nb` est un code auxiliaire de `no` et `nn` reste distinct. Les variantes et systèmes d'écriture sont conservés; le code source exact et la locale normalisée autorisée restent traçables. UTF-8, BCP 47 pour les locales applicatives, gestion du sens d'écriture, formatage des nombres/dates/unités, tri et recherche adaptés; ne jamais utiliser la forme normalisée comme preuve d'identité.

Pour une référence sémantique, l'adaptateur diK résout : libellé exact préféré selon la politique de provenance → variante autorisée (dont `no`→`nb`, `mul` uniquement si générique applicable) → `en` en italique dans un affichage non anglais → absence explicite. Le résultat conserve identité complète, révision, langue demandée, langue effective, mode, type de valeur, provenance, statut et droits. La présence d'un alias ou d'une description ne vaut pas libellé préférentiel. L'anglais de repli n'est jamais stocké comme traduction locale. Une ressource non compilée, un accès refusé, une indisponibilité E/S et une véritable lacune ne sont pas synonymes. Les valeurs structurées (dates, mesures, coordonnées, références, identifiants, `novalue`/`somevalue`) ont leur propre rendu; on ne leur invente pas des mots. Le repli lexical ne s'applique pas aux phrases ou documents entiers : une réalisation absente bloque sa publication ou apparaît explicitement indisponible.

Les textes attestés, curatés, reconstruits, candidats et générés restent distincts; liens exacts de même sens réutilisables sans revue répétitive, homographes non assimilés. Les clés de cache et manifests épinglent identité, révisions, langue, politique, périmètre et version du dictionnaire. En mode public ou hors ligne, utiliser une projection autorisée, minimale, immuable; aucun accès direct à une base privée et aucune publication implicite. Les identifiants d'erreur, les décisions de sécurité et les calculs sont indépendants de leur formulation humaine.

## Critères d’acceptation du dépôt

Tester six langues, toutes surfaces (listes, graphes, survols, filtres, définitions), offline sans réseau, absence de données privées et C4.

Les ressources et tests de qualification de chaque langue sont indépendants; les tests de contrat ne certifient pas à eux seuls une langue ni une release.

## Documents propriétaires à lire

- `AGENTS.md`
- `README.md`
- `docs/ai/AI_CONTEXT.md`
- `docs/ai/INDEX.md`
- `docs/ARCHITECTURE.md`
- `docs/ARCHITECTURE_CIBLE_DIK_ML6.md`
