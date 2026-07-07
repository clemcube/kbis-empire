# ÉTAT DU PROJET — KBIS : EMPIRE

Dernière mise à jour : 2026-07-07 — P0 à P3 terminés, portes vertes (QA finale P3, sprint finissable vérifié).

## Phases

- [x] **P0** Scaffold (Vite/TS strict/Vitest/Tailwind, CI Pages, agents, /audit-legal)
- [x] **P1** Moteur fiscal/social FR : legalFR2026.ts + engine/fiscal|social + golden T1-T10 verts
- [x] **P2** Simulation actes I-II (marché, concurrents heuristiques, tréso/BFR, saves IndexedDB)
- [x] **P3** Phase 0 + simulateur de statut + cockpit jouable (mode Sprint finissable)
- [ ] P4 Acte III (seuils sociaux, participation, NAO, délégation, CAC, export UE)
- [ ] P5 Acte IV (holding, intégration fiscale, M&A, LBO, consolidation)
- [ ] P6 Acte V (9 pays, prix de transfert, change, Pilier 2, CBAM, IPO, worker)
- [ ] P7 Couche IA (providers + 11 personas + garde-fous Zod)
- [ ] P8 Contenu (200+ événements, codex, achievements, tutoriel) + DA + PWA
- [ ] P9 Équilibrage (/simulate 100), Lighthouse ≥ 90, déploiement

## Notes de séquencement

- Les commandes `/simulate` et `/balance-report` seront créées avec P2 (elles nécessitent le
  turnResolver headless) — seul `/audit-legal` existe dès P0, entièrement fonctionnel.
- Aucune UI de jeu avant golden tests verts (R5) : `src/App.tsx` est un écran d'attente.

## Deltas

### P0 + P1 — 2026-07-07

- **Données** : `legalFR2026.ts` (A1-A10), `growth2026.ts` (A11-A14, A16), `countries2026.ts`
  (A15) écrits en intégralité — tous les paramètres des annexes, APPROX marqués.
- **Moteur** (fonctions pures, zéro React) : `rng.ts` (mulberry32 + forks nommés),
  `fiscal/` microSocial, vat, is, ir, dividends, cfe, tnsContribs, salaryCost ;
  `social/` are (ARCE/maintien), acre ; `finance/` receivables.
- **Tests : 183 verts** — golden annexe B T1-T10 (contrats intouchables), ~145 unitaires,
  16 propriétés fast-check (proportionnalité micro, continuité IS au plafond du taux réduit,
  monotonie IR, ventilation dividendes, affinité pénalités, calibration TNS 0,38-0,50),
  11 tests RNG (déterminisme, forks).
- **Portes** : `npm test` ✓, `npm run typecheck` ✓, `npm run audit-legal` ✓, `npm run build` ✓.
- **Limites** : consolidées dans LIMITES.md (section « Précisions moteur (P1) »).
- À faire en P3 (noté) : bump recharts v2 → v3 avant la première UI de graphiques.

### P2 — moteur d'événements + pool actes I-II — 2026-07-07

- **Moteur** : `engine/events/eventEngine.ts` — types `EffetEvenement`/`EvenementDef`,
  `tirerEvenements` (filtres actes/archétype/scoreLegalite/regimeTVA/dateExacte, 0-2 tirages
  pondérés, dateExacte toujours tirée, uniques exclus), `appliquerEffets` (pur, structuredClone,
  redressements URSSAF/fiscal depuis `LEGAL_FR_2026.controles`, contrôle blanc énergie −5 /
  légalité +2), `purgerEffetsExpires`, `multiplicateurActif`.
- **Données** : `src/data/events.ts` — **60 événements réels** (zéro placeholder), ton courrier
  administratif pince-sans-rire ; tous les imposés présents (`ctrl-urssaf`,
  `facturation-electronique` dateExacte 2026-09 unique, `ecom-taxe-colis` positif e-commerce,
  `canicule`, `client-au-black`, `denonciation-concurrent` ≤ 70, `cyber-rancon`, `nao-salaires`
  acte II, `enquete-journaliste`…) ; ≥ 1 événement dédié par archétype (`freelance-dev`,
  `food-truck`, `boulangerie`, `ecom`, `batiment`, `conseil` — ids provisoires, annexe C absente
  du dépôt) ; paramètres de design du tirage exportés (`TIRAGE_EVENEMENTS`).
- **Tests : 37 verts** — 15 complétude data (comptage ≥ 50, ids uniques, imposés, tags,
  effets bien formés), 22 moteur (déterminisme, bornes 0-2, dateExacte forcée, filtres, pureté,
  expiration des multiplicateurs, contrôles avec/sans irrégularités, CA dissimulé tracké).
- NAO/audit CAC/covenant/OPA/Pilier 2/CBAM version actes III-V : arrivent avec P4-P6/P8
  (le type d'état P2 ne porte pas encore ces mécaniques) ; `dialogues.ts` (répliques personas)
  arrive avec P7.

### P2 — QA finale — 2026-07-07

- **Suite complète : 406 verts / 0 rouge** (34 fichiers) ; typecheck, audit-legal et build verts.
- **1 test corrigé** (`tests/engine/sim/turnResolver.test.ts`, score V1) : il figeait la tréso
  de départ du food-truck à 15 000 € alors que l'archétype a été rééquilibré à 12 000 €
  (équilibrage P2) — l'attendu est désormais dérivé de l'état, robuste aux rééquilibrages.
  Aucun golden touché, aucun bug moteur.
- **+6 tests turnResolver** (prêts honneur/bancaire/amortissement, franchissement et sortie du
  plafond micro, garde-fou archétype inconnu) : couverture moteur 99,26 % (turnResolver
  89,7 % → 98,3 %).
- **R6 vérifié** : zéro `Math.random`/`Date.now` dans `src/engine/` et `src/data/` (hors
  commentaires d'interdiction). Zéro TODO/FIXME/placeholder ; les 4 `APPROX(PENDING-DATA)`
  restants sont le mécanisme sanctionné (jour URSSAF, sortie micro 2 ans, annexe C, stage).
- **LIMITES.md** : section « boucle mensuelle, score, saves (P2) » ajoutée — documente les
  APPROX du turnResolver (sortie micro, cessation 3 mois, solde IS via acomptes N+1, TVA
  déductible estimée, résultat fiscal approché…) qui manquaient (R8).

### P2 — correctifs QA/balance (game over atteignable, cohérence événements↔archétypes, params légaux) — 2026-07-07

- **Game over atteignable** (bug « morts impossibles » : 0 mort sur 3 600 parties) :
  `SIM_DESIGN` exporté par `archetypes.ts` (assignation après 3 mois d'impayés fiscaux
  consécutifs, encours de pénalités toléré 3 mois de charges, LJ après 2 mois de cessation) ;
  compteur `moisImpayesFiscauxConsecutifs` dans `CompteursFiscaux` ; assignation URSSAF →
  cessation même à trésorerie positive ; LJ si cessation ≥ 2 mois ET (sous l'eau OU pénalités >
  3 mois de charges) ; boule de neige : chaque report de PENALITE impayée ré-applique la
  majoration de retard ; nouveau game over `RADIATION` à score de légalité 0. Règle historique
  « 3 mois sous le découvert » conservée.
- **Alignement événements ↔ archétypes** : tous les `tags.archetypes` utilisent les clés
  réelles de `ARCHETYPES` (`ecom`→`e-commerce-niche`, `batiment`→`plombier`,
  `conseil`→`conseil-b2b`, `freelance-dev`→retag multi-archétypes, ids stables conservés) ;
  `ARCHETYPES_ACTES_1_2` provisoire supprimé ; **12 nouveaux événements dédiés** (saas ×2,
  laser ×2, coiffure ×2, marketplace ×2, greentech ×2, agro ×2 — pool 60 → 72) ;
  `evenementsDedies` des 12 archétypes pointent des ids existants ;
  `tests/data/coherence.test.ts` verrouille le tout.
- **Paramètres légaux** : `micro.sortieRegimeApresAnneesDepassement`,
  `salaries.gratificationStageMensuelle`, `echeancesSociales.jourUrssaf` ajoutés à
  `legalFR2026.ts` et branchés dans cashflow/turnResolver/events — **zéro
  `APPROX(PENDING-DATA)` restant** dans `src/` et `scripts/`.
- **Tests : 414 verts** (+8 : 4 cohérence data, 4 game over — assignation→LJ, radiation,
  remise à zéro du compteur, recomposition des pénalités). Typecheck, audit-legal, build verts.
- **Équilibrage (simulate 100×60, rapports régénérés + RAPPORT.md)** : survie médiane tous
  archétypes DECOUVERTE 100 %, REALISTE 99 %, CAUCHEMAR 96 % — les morts existent désormais
  (CAUCHEMAR : 219/1200, radiation dominante ; REALISTE : 110/1200). Anomalie documentée dans
  LIMITES.md pour P9 : `marketplace-services` meurt plus en DECOUVERTE (33 %) qu'en CAUCHEMAR
  (politique d'embauche du bot déficitaire quand la demande est dopée).

### P3 — QA finale — 2026-07-07

- **Suite complète : 528 verts / 0 rouge** (44 fichiers) ; typecheck, audit-legal et build
  verts. Aucun bug d'intégration UI↔store↔moteur détecté (imports, props et types alignés
  entre les livraisons parallèles) — zéro correctif nécessaire.
- **Critère de sortie « SPRINT FINISSABLE » vérifié** : nouveau
  `tests/integration/sprint.test.ts` (+3 tests), piloté UNIQUEMENT via
  `useGameStore.getState()` — (1) nouvellePartie (SPRINT, REALISTE, conseil-b2b, seed 4242)
  puis 60 × finDuMois (relances, prix constant) finit sur l'écran FIN sans exception,
  gameOver null, 60 rapports, score calculable (`calculerScoreV1` : ≈ 112 k€, titre
  « Patron ») ; (2) même seed ⇒ même fin de run (R6 à travers le store) ; (3) game over forcé
  (tréso −1 M€ + impayés fiscaux au seuil d'assignation) → LIQUIDATION_JUDICIAIRE et
  routage FIN, score plancher 0 titré « Radié ».
- **Cohérence UI (R1/R2)** : audit-legal vert ; revue des arithmétiques de `src/ui` —
  uniquement des Σ de présentation de flux moteur (CA cumulé de FinDeRun, tailles de
  segments, trésorerie de départ du volet 7) et des bornes de curseurs de DESIGN commentées ;
  zéro calcul fiscal côté UI. Zéro TODO/lorem/texte anglais visible.
- **Accessibilité (AA)** : chaque bouton porte un libellé visible ou un `aria-label`
  (± prix, fermeture du registre), icônes décoratives `aria-hidden`, modale des sauvegardes
  `role="dialog"` + `aria-modal` (testée dans `tests/ui/`), `prefers-reduced-motion` respecté.
- **Couverture moteur** : `src/engine/` inchangé en P3 (R5) — la mesure P2 (99,26 %) reste
  valable, seuil ≥ 90 % tenu.
- **LIMITES.md** : section « Phase 0, cockpit et store (P3) » ajoutée (durée Sprint 60 mois,
  conversion ARE→ARCE d'affichage, bornes de curseurs DESIGN, tampon REDRESSÉ heuristique,
  autosave non bloquante, défauts de formulaire, dateExport côté UI).

### P4 — TVA intracommunautaire & OSS (fiscal-groupe) — 2026-07-07

- **Moteur** : `src/engine/intl/vatIntracom.ts` (fonctions pures, zéro littéral légal —
  tout vient de `COUNTRIES_2026`/`INTL_2026`/paramètres d'appel) : `autoliquidationAcquisition`
  (acquisition intracom neutre à plein droit à déduction), `ossTVADue` (seuil OSS strict >,
  TVA du pays de destination au taux standard, FR et hors-UE hors champ),
  `etatRecapitulatif` (EMEBI dès le 1er euro B2B intracom), `numeroTVAIntracomRequis`.
- **Tests : +12 verts** (`tests/engine/intl/vatIntracom.test.ts`) + **golden T13 vert TEL QUEL** —
  autoliquidation plein droit/partiel, seuil OSS exactement au seuil et seuil+1, ventilation
  multi-pays ES/DE/PL, exclusion FR et hors-UE (US/CN/MA/UK), état récapitulatif, seuil
  numéro TVA, pureté (entrées gelées).
- **LIMITES.md** : section « TVA intracommunautaire & OSS (P4) » — droit à déduction binaire,
  taux standard uniquement, seuil acquisitions mutualisé avec le seuil OSS, flux annuels.
- Note chantiers parallèles : `tests/golden/T11-T12.participation.test.ts` échoue encore
  (module `engine/social/participation` non livré) et `engine/finance/equity.ts` a une erreur
  typecheck — hors périmètre de ce lot.

### P4 — equity & levées de fonds (lead-dev) — 2026-07-07

- **Moteur** : `src/engine/finance/equity.ts` (pur, R5/R6, pct en fraction de 1 aligné golden
  T16) — `capTableInitiale`, `leveeDeFonds` (dilution proportionnelle, Σ = 1 ± 1e-9),
  `stadePourMontant` (tickets GROWTH_2026, chevauchement SERIE_BC/IPO résolu par ordre
  chronologique), `bornesTermSheet` (fourchettes marché GROWTH_2026 ; DESIGN : board seat dès
  SERIE_A, fallback valo 1-3× CA quand le marché n'en donne pas, dilution IPO
  [flottant Euronext légal, 0,49]), `valorisationSimple` (plancher 0), `partFondateur`.
- **Tests : +16 verts** — golden T16 tel quel, 15 unitaires dont 1 propriété fast-check
  (3 levées aléatoires bornées → Σ = 1, fondateur = Π(1−dᵢ)) et non-mutation (entrée gelée).
  L'erreur typecheck signalée par le lot OSS est corrigée — typecheck vert hors T11-T12.
- Note transverse : `satisfies` sous le `as const` de `growth2026.ts` élargit les tuples
  `ticket`/`valoPreMoney`/`dilution` en `number[]` — absorbé côté consommateur par
  destructuration à défauts (le fichier data est hors périmètre d'écriture).

## Prochaine étape : P4

Acte III : seuils sociaux, participation, NAO, délégation, CAC, export UE. Rappels notés :
anomalie d'équilibrage `marketplace-services` (P9), politique d'embauche du bot headless.
