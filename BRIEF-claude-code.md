# Brief projet — Générateur de DSD SDMX assisté

> À coller tel quel dans Claude Code (VS Code). Le fichier `detection-engine.js` est fourni à la racine du dépôt : **c'est la graine du projet, lis-le en premier.** Ce brief est autonome — n'invente pas de contexte hors de ce qui est écrit ici, et pose-moi une question si un point bloque.

---

## 0. Objectif

Construire une application web qui **automatise au maximum la modélisation d'un DSD SDMX** (Data Structure Definition) à partir d'un fichier de données tabulé (Excel), tout en gardant l'humain comme arbitre final.

Parcours utilisateur cible : déposer un fichier Excel → l'app détecte dimensions / dimension-temps / mesures / attributs / codelists → elle présente des **suggestions classées** corrigeables → l'utilisateur complète et configure (avec réutilisation d'artefacts depuis un registre) → l'app **valide** et **génère un DSD complet** exportable.

Contexte d'usage : statistique publique francophone (Afrique de l'Ouest). UI en français d'abord, dictionnaire de concepts bilingue FR/EN.

---

## 1. Philosophie produit (principes directeurs — ne jamais les enfreindre)

1. **La détection produit des suggestions, jamais une vérité.** Chaque proposition porte un score de confiance *et* une justification lisible. Tout est éditable par l'utilisateur. L'outil ne doit jamais imposer un choix silencieusement.
2. **L'humain arbitre.** Quand deux suggestions sont proches, on le signale explicitement (drapeau « à trancher ») au lieu de choisir à sa place.
3. **La validation est un critère d'acceptation, pas une étape « plus tard ».** Un DSD qui « a l'air bon » mais qu'aucun outil n'ingère est un échec. La sortie doit passer une validation de structure dès les premiers jalons.
4. **Le modèle de domaine est découplé de la sérialisation.** Le modèle SDMX interne ne connaît pas le XML. Les sérialiseurs sont des adaptateurs interchangeables.
5. **Le moteur de détection reste pur.** Aucune dépendance UI, entièrement testable en isolation.

---

## 2. Stack et conventions

- **Build** : Vite + React 18 + **TypeScript** (strict) + Tailwind CSS.
- **État du wizard** : Zustand (store unique, typé). Pas de state management lourd.
- **Parsing tabulaire** : SheetJS (`xlsx`).
- **Tests** : Vitest (unitaires) + un script de validation XSD côté Node (voir §8).
- **Lint/format** : ESLint + Prettier, TypeScript `strict: true`, pas de `any` implicite.
- Code en anglais (identifiants), UI et messages en français.
- Commits petits et atomiques, un par sous-tâche.

---

## 3. Architecture cible

```
src/
  core/
    detection/        # le moteur (porté depuis detection-engine.js), PUR, testé
      profile.ts
      structural.ts   # clé candidate, dépendances fonctionnelles, paires code/libellé
      classify.ts     # scoring -> suggestions classées
      dictionary.ts   # tokens de concepts SDMX FR/EN (FREQ, REF_AREA, ...)
      index.ts        # analyze(rows) -> AnalysisResult
    model/            # modèle d'information SDMX, INDÉPENDANT du XML
      types.ts        # DSD, Dimension, TimeDimension, Measure, Attribute, ...
      urn.ts          # construction/parse des URN
      build.ts        # helpers de construction du modèle depuis l'AnalysisResult
    serialize/
      sdmxml21.ts     # sérialiseur SDMX-ML 2.1 (StructureType)
      sdmxml30.ts     # stub conforme à l'interface, non implémenté en v1
    ingest/
      parse.ts        # SheetJS : lecture, sélection feuille/ligne d'en-tête
      shape.ts        # détection tidy vs wide, unpivot/melt assisté
    registry/
      types.ts        # interface RegistryConnector (reuse vs create)
      rest.ts         # un adaptateur REST (codelists/concepts SDMX)
    validate/
      structural.ts   # contrôles internes (complétude, URN, références résolues)
  state/
    wizardStore.ts
  ui/
    steps/            # un composant par étape du wizard (voir §5)
    components/       # éditeurs réutilisables (composant DSD, codelist, ...)
  App.tsx
schemas/sdmx-2.1/     # XSD officiels vendorés pour la validation (voir §8)
test/
  fixtures/           # échantillons (dont celui de detection-engine.js)
detection-engine.js   # GRAINE fournie — à lire puis porter, ne pas réécrire la logique
```

**Règle de dépendance** : `ui` → `state` → `core`. `core/model` ne dépend de rien. `core/serialize` dépend de `core/model` uniquement. La détection ne dépend pas du modèle (elle produit un résultat brut que `model/build.ts` traduit en modèle).

---

## 4. Le point de départ : `detection-engine.js`

Ce fichier contient déjà, en JS pur testé, l'essentiel de l'algorithme :

- profilage par colonne (type, cardinalité, format temporel → inférence de `FREQ`),
- **découverte de clé candidate minimale** avec un ordre de retrait piloté par un a priori métier (les attributs/libellés quittent la clé avant les dimensions),
- **dépendances fonctionnelles** pour déduire le niveau d'attachement des attributs (dataset / série / observation),
- **détection des paires code ↔ libellé** (bijection, distinction par la casse),
- **scoring → suggestions classées** avec score + justification, et drapeau « à trancher » quand deux suggestions sont proches.

**Ta mission sur cette graine** : la **porter en TypeScript typé** dans `core/detection/`, en **préservant l'algorithme et le design des scores/justifications**. Ne la réécris pas de zéro. Ajoute : les types, l'extraction du dictionnaire de tokens dans `dictionary.ts` (et rends-le **bilingue FR/EN**), et une couverture de tests qui fige le comportement attendu sur l'échantillon (voir §11).

---

## 5. Spécification fonctionnelle — le wizard

Un assistant linéaire avec étapes navigables. État central dans `wizardStore`.

1. **Import** — dropzone fichier Excel. Si plusieurs feuilles, sélection de la feuille. Détection (corrigeable) de la ligne d'en-tête ; on ignore lignes de titre / notes / totaux.
2. **Normalisation de forme** — détecter si le tableau est *tidy* (1 ligne = 1 observation) ou *wide* (ex. années en colonnes). Si *wide*, proposer un **unpivot assisté** : l'utilisateur désigne les colonnes-identifiants vs la variable étalée. Sortie : toujours du *tidy* pour la suite. **Ne jamais deviner silencieusement** une transformation destructrice.
3. **Revue des suggestions** — la grille centrale : une ligne par colonne, avec rôle proposé (TimeDimension / Dimension / PrimaryMeasure / Attribute / Label), score, justification, et un sélecteur pour corriger le rôle. Les conflits « à trancher » sont mis en évidence. C'est le cœur de l'expérience.
4. **Configuration des composants** — pour chaque composant retenu : `id` (normalisé aux conventions SDMX : majuscules, sans espace), nom multilingue, `conceptIdentity`, représentation (codée → codelist, ou non codée → facets : type, longueurs min/max, pattern). Pour les attributs : niveau d'attachement (pré-rempli) + `assignmentStatus` (Mandatory/Conditional). Ordre/position des dimensions éditable.
5. **Réutilisation depuis un registre** — quand une codelist/concept correspond à un standard (CL_FREQ, zones ISO…), proposer de **réutiliser** l'artefact du registre plutôt que d'en créer un local. Sinon, création locale.
6. **Validation** — lancer les contrôles internes (§8) ; afficher les erreurs/avertissements de façon actionnable. Bloquer l'export tant que les erreurs bloquantes subsistent.
7. **Export** — générer et télécharger le DSD en SDMX-ML 2.1 (et les artefacts dépendants : Concept Scheme, Codelists), prêt à être ingéré dans un outil cible.

---

## 6. Modèle de domaine SDMX (`core/model/types.ts`)

Implémenter des types fidèles au modèle d'information SDMX, **sans XML**. Au minimum :

- **Maintainable** (base) : `agencyID`, `id`, `version`, `names` (map `lang → string`), `descriptions?`.
- **DataStructureDefinition** : `dimensionList` (Dimension[] ordonnées par `position`), `timeDimension?`, `measureList` (PrimaryMeasure en 2.1), `attributeList` (Attribute[]), `groups?` (GroupDimensionDescriptor[]).
- **Dimension** : `id`, `position`, `conceptIdentity` (URN ref), `localRepresentation` (codelist URN ref *ou* facets).
- **TimeDimension** : représentation = période observationnelle.
- **PrimaryMeasure** : `id` (souvent `OBS_VALUE`), `conceptIdentity`, `localRepresentation`.
- **Attribute** : `id`, `conceptIdentity`, `localRepresentation`, `assignmentStatus`, **`attributeRelationship`** : `None` (dataset) | `Dimensions: string[]` (groupe/série) | `PrimaryMeasure`/`Observation` | `Group`.
- **Concept**, **ConceptScheme**, **Codelist**, **Code** (avec `parent?` pour la hiérarchie).
- **Representation / Facets** : `textType` (String, Integer, Double, ObservationalTimePeriod…), `minLength?`, `maxLength?`, `pattern?`, `isSequence?`.

L'`AttributeRelationship` et les niveaux d'attachement sont **la source d'erreurs n°1** : soigne ces types et leur restitution dans l'UI.

---

## 7. Sérialisation SDMX-ML 2.1 + URN (`core/serialize/`, `core/model/urn.ts`)

- Cibler **SDMX-ML 2.1**, élément `Structure` (StructureType) avec `Structures` contenant `Codelists`, `Concepts`, `DataStructures`.
- **URN** déterministes, ex. :
  - DSD : `urn:sdmx:org.sdmx.infomodel.datastructure.DataStructure=AGENCY:ID(1.0)`
  - Codelist : `urn:sdmx:org.sdmx.infomodel.codelist.Codelist=AGENCY:CL_X(1.0)`
  - Concept : `urn:sdmx:org.sdmx.infomodel.conceptscheme.Concept=AGENCY:CS_X(1.0).CONCEPT_ID`
  - Code : `urn:sdmx:org.sdmx.infomodel.codelist.Code=AGENCY:CL_X(1.0).CODE_ID`
- `urn.ts` doit savoir **construire et parser** ces URN ; tests de round-trip.
- `sdmxml30.ts` : exposer la même interface que `sdmxml21.ts` mais lever « non implémenté » — l'objectif est seulement de **prouver que l'architecture ne bloque pas** le 3.0 (où `MeasureDimension` disparaît au profit d'une `MeasureList` multi-mesures).

---

## 8. Validation — le juge de paix

Deux couches :

- **Contrôles internes** (`core/validate/structural.ts`, navigateur) : complétude (au moins 1 dimension + dimension-temps si pertinent + 1 mesure), unicité des `id`, intégrité des URN, **toutes les références résolues** (chaque `conceptIdentity` / représentation pointe vers un artefact existant), cohérence des `attributeRelationship`.
- **Validation XSD** (`test/`, Node) : **vendorer les XSD officiels SDMX 2.1** sous `schemas/sdmx-2.1/` et valider la sortie du sérialiseur contre `SDMXStructure.xsd`. Utiliser une lib de validation XSD côté Node (p. ex. `libxml2-wasm` ou `xmllint`). Si le téléchargement des XSD échoue (réseau restreint), **demande-moi de fournir les fichiers** plutôt que de contourner la validation.

> Critère d'acceptation transverse : à partir du jalon M1, **chaque DSD généré dans les tests doit passer la validation XSD**.

---

## 9. Garde-fous — MUST / MUST NOT

**MUST**
- Toute suggestion de détection expose **score + justification**, et reste corrigeable.
- Signaler explicitement les cas « à trancher » (suggestions proches), notamment le piège **dimension vs attribut** et le cas d'un concept-dimension (ex. `FREQ`) constant dans l'échantillon → conventionnellement dimension, mais à confirmer.
- Niveaux d'attachement d'attribut déduits par dépendance fonctionnelle, puis **confirmés par l'humain**.
- Étape d'unpivot **explicite et réversible** pour les tableaux *wide*.
- Modèle de domaine découplé de la sérialisation ; détection pure.
- Dictionnaire de concepts **bilingue FR/EN**, facilement extensible.

**MUST NOT**
- Ne pas transformer le tableau (unpivot, fusion de colonnes) **sans confirmation** de l'utilisateur.
- Ne pas « forcer » un DSD invalide à l'export : bloquer sur erreurs bloquantes.
- Ne pas réécrire l'algorithme de la graine ; le porter en préservant son comportement.
- Ne pas coupler la détection au modèle ou à l'UI.
- Ne pas viser le SDMX 3.0 en v1 (juste ne pas l'empêcher).

---

## 10. Jalons (procéder dans l'ordre, chacun testable)

- **M0 — Scaffold.** Vite+React+TS+Tailwind, structure §3, ESLint/Prettier/Vitest. **DoD** : `npm run dev`, `lint` et `test` passent à vide.
- **M1 — Modèle + sérialiseur 2.1 + URN + validation.** (Avant l'UI, pour valider tôt.) **DoD** : un DSD construit à la main en code se sérialise en SDMX-ML 2.1 et **passe la validation XSD** ; round-trip URN testé.
- **M2 — Portage du moteur de détection.** TS typé + `dictionary.ts` bilingue + tests figeant le comportement sur l'échantillon de la graine. **DoD** : `analyze(rows)` reproduit la clé `{REF_AREA, INDICATOR, TIME_PERIOD}`, les rôles et le flag « à trancher » sur `FREQ`.
- **M3 — Ingest.** Parsing Excel (SheetJS), sélection feuille/en-tête, détection tidy/wide + unpivot. **DoD** : un .xlsx tidy et un .xlsx wide produisent les mêmes lignes tidy.
- **M4 — Wizard UI.** Étapes §5, branchées détection → grille de suggestions éditable → configuration → modèle vivant. **DoD** : de bout en bout, du fichier au modèle de domaine en mémoire, sans export encore.
- **M5 — Validation in-app + export.** Contrôles internes affichés + téléchargement SDMX-ML. **DoD** : l'export d'un cas nominal est ingérable (validé XSD).
- **M6 — Connecteur registre.** Réutilisation de codelists/concepts standards via l'adaptateur REST. **DoD** : réutiliser CL_FREQ depuis un registre au lieu d'en créer une locale.

---

## 11. Tests exigés

- **Détection** : porter l'échantillon de la graine en fixture ; asserts sur la clé candidate, les rôles par colonne, les paires code/libellé, les niveaux d'attachement, le flag de conflit.
- **Cas adverses** : colonne à forte variabilité (type `OBS_STATUS`) qui ne doit **pas** usurper une dimension ; concept-dimension constant ; mesure numérique non confondue avec un code numérique.
- **Sérialiseur** : golden files + **validation XSD** systématique.
- **URN** : round-trip build/parse.
- **Ingest** : équivalence tidy/wide après unpivot.

---

## 12. Périmètre v1 / hors périmètre

**Dans v1** : SDMX-ML 2.1, mesure primaire unique, facets de base, un adaptateur registre REST, UI FR (dictionnaire FR/EN).

**Hors v1 (ne pas implémenter, mais ne pas bloquer)** : SDMX 3.0 multi-mesures, édition UI de codelists hiérarchiques (le modèle les supporte, l'UI plus tard), contraintes / provision agreements, gestion multi-utilisateurs.

---

## 13. Mode de collaboration attendu

- Avance **jalon par jalon**, en lançant les tests à chaque étape ; ne passe pas au suivant tant que la DoD n'est pas verte.
- **Ne saute jamais la validation XSD** à partir de M1.
- Avant toute **déviation architecturale** notable, expose l'option et demande validation.
- Garde la détection **pure** et le modèle **découplé** — c'est ce qui protège l'évolution (3.0, nouveaux formats).
- Commence par : (a) lire `detection-engine.js`, (b) proposer l'arborescence et le `package.json`, (c) démarrer M0.
