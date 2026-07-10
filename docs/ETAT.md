# ÉTAT DU PROJET — KBIS : EMPIRE

Dernière mise à jour : 2026-07-10 — **P0 à P9 terminés : projet TERMINÉ (1.0.0)**. QA de
release passée : definition of done vérifiée point par point, 6 portes vertes (`npm test`
1519/1519, `typecheck`, `audit-legal`, `build`, `verifier-dist`, `bench` médiane
0,80 ms/tour), goldens T1-T22 intacts. Ne restent que les actes de déploiement (voir
« Reste à faire au déploiement » en fin de document).

## Phases

- [x] **P0** Scaffold (Vite/TS strict/Vitest/Tailwind, CI Pages, agents, /audit-legal)
- [x] **P1** Moteur fiscal/social FR : legalFR2026.ts + engine/fiscal|social + golden T1-T10 verts
- [x] **P2** Simulation actes I-II (marché, concurrents heuristiques, tréso/BFR, saves IndexedDB)
- [x] **P3** Phase 0 + simulateur de statut + cockpit jouable (mode Sprint finissable)
- [x] **P4** Acte III (seuils sociaux, participation, NAO, délégation, CAC, export UE)
- [x] **P5** Acte IV (holding, intégration fiscale, M&A, LBO, consolidation)
- [x] **P6** Acte V (9 pays, prix de transfert, change, Pilier 2, CBAM, IPO, worker) — `/simulate` actes III-V reporté à P9
- [x] **P7** Couche IA (providers + 11 personas + garde-fous Zod + sessions + UI : salle de
  négociation, jauge, réglages, saviez-vous, codex)
- [x] **P8** Contenu (206 événements, codex 24 fiches, 33 achievements, tutoriel 9 étapes)
  + DA pass focal + PWA hors-ligne
- [x] **P9** Équilibrage (campagne 1.0, 3 600 parties), audits Lighthouse (90-99 local en
  conditions fidèles), QA de release (definition of done point par point) — **projet
  TERMINÉ (1.0.0)** ; seuls les actes de déploiement restent (section dédiée en fin de doc)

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

### P4 — événements acte III + nouveaux effets (auteur-events) — 2026-07-07

- **Moteur** (`engine/events/eventEngine.ts`, étendu sans casser P2/P3) : 5 nouveaux effets —
  `CLIMAT_SOCIAL_DELTA` (champ optionnel `climatSocial`, défaut 70, borné 0-100), `GREVE`
  (traduit en effet actif `CAPACITE_MULT` facteur 1 − jours/30 borné [0, 1] — APPROX
  granularité mensuelle), `DEPART_DIRECTEUR` (retire le directeur du poste, no-op sans
  organigramme), `SUBVENTION` (encaissement + ligne de flux), `AUDIT_CAC` (réserves si
  score < 60 OU irrégularités > 0 : légalité −5 + alerte ; sinon certification +2).
  Type `EtatEvenements = EtatPartie & { climatSocial?; directeurs? }` (compat sauvegardes) ;
  `appliquerEffets` retourne en plus `alertes: string[]` ; tag `effectifMin` filtré par
  `tirerEvenements` (paramètre optionnel `effectif`, défaut `salaries.length` — appels P2/P3
  inchangés) ; acte 3 dérivé de l'effectif ≥ `TIRAGE_EVENEMENTS.seuilEffectifActe3` (50).
- **Données** (`src/data/events.ts`, les 72 existants intacts) : **31 événements acte III
  réels** (pool total 103), ton courrier administratif pince-sans-rire, 2-3 choix à effets
  bornés. Tous les imposés présents : `cse-election-houleuse` (effectifMin 11, actes [2, 3]),
  `prudhommes-convocation`, `nao-ouverture` (effectifMin 50), `greve-transporteurs`,
  `audit-cac-surprise`, `cyber-rancon-groupe` (dilemme payer/plainte),
  `france-2030-subvention` (borné `LEGAL_FR_2026.aidesCreateur.france2030`),
  `penurie-recrutement`, `depart-bras-droit` (DEPART_DIRECTEUR), `index-egalite-publication`
  (seuil et pénalité référencés depuis `GROWTH_2026.seuils.s50.indexEgalite`),
  `accident-travail`, `inspection-travail`, `demission-collective`,
  `cse-budget-oeuvres-sociales`, `incendie-mineur`, `certification-qualite`,
  `salon-international` + 14 de plume (délégué syndical, télétravail, rumeur de PSE, chasseur
  de têtes, ERP, CNIL, burn-out, OPERAT, export, mécénat…). Export `EVENTS_TOUS` (I-III) —
  le branchement turnResolver/pool acte III relève du lot d'intégration P4.
- **Tests : +29 verts (suite complète 670/0)** — 15 complétude data (pool ≥ 30 et ≥ 100 total,
  ids uniques inter-pools, imposés par id, actes ⊆ {2, 3} avec 3 obligatoire, 2-3 choix à
  ≥ 1 effet, dateExacte 2026-09 toujours unique, bornes France 2030, dilemme cyber, effets
  bien formés nouveaux types compris, les 5 nouveaux effets tous mobilisés) ; 14 moteur
  (effectifMin 30 vs 60 explicite et dérivé de l'état, acte 3, nao-ouverture du pool réel,
  pureté des nouveaux effets, défaut 70 et bornes du climat, GREVE appliquée/expirée/purgée
  et bornée à 0, DEPART_DIRECTEUR ciblé et no-op, SUBVENTION, AUDIT_CAC 3 branches).
  Typecheck et audit-legal verts ; golden intouchés.
- **LIMITES.md** : section « Événements acte III (P4) » (seuil d'acte 3, conversion grève,
  climat optionnel, résolution AUDIT_CAC, alertes non consommées par le turnResolver P2/P3,
  pool acte III hors tirage tant que l'intégration n'est pas branchée).
- Hors périmètre de ce lot (rappels) : `dialogues.ts` (≥ 30 répliques/persona — P7 avec la
  couche IA), textes du codex (P8), covenant/OPA/Pilier 2/CBAM (actes IV-V, P5-P6).

### P4 — intégration acte III dans la boucle mensuelle (lead-dev) — 2026-07-07

- **Nouveau `src/engine/sim/acte.ts`** : `effectifTotal` (salariés + Σ ETP des pools) et
  `acteCourant` (3 dès 50 OU un INVESTISSEUR au capital ; 2 dès 10 OU un dépassement micro ;
  jalons 10/50 = constantes de design de la spec, pas des valeurs légales).
- **`state.ts` étendu, 100 % OPTIONNEL (compat sauvegardes P2/P3)** : `capTable`, `directeurs`,
  `candidatsDirecteursDuMois`, `politiques`, `delegationActive`, `climatSocial`, `poolsETP`
  (service/etp/brutMoyenMensuel), `naoEnCours` (bornes + moisOuverture), `naoAnneeFaite`,
  `participationDueN1`, `indexEgalite`, `delegueSyndical` ; compteurs `capitauxPropres`
  (init au capital social), `masseSalarialeAnnee`, `coutsVariablesAnnee` ; décisions
  `leveeDeFonds`, `embaucheDirecteur`, `politiques`, `delegationActive`, `propositionNAO`,
  `embauchesETP`.
- **turnResolver (R9)** : migration automatique salariés → pools ETP à l'entrée en acte 3
  (heuristique poste→service, brut moyen pondéré, masse conservée) ; paie/charges des pools et
  des directeurs via `coutEmployeur` (échéancier, donc impayés/pénalités/assignation gratuits) ;
  seuils branchés dès l'acte 2 hors micro (formation 0,55/1 %, taxe apprentissage, OETH
  décembre seedé 0-2 %, index égalité mars 60-99 seedé + pénalité, CAC juin sur bilan approché) ;
  participation calculée à la bascule d'année (B/C/S/VA depuis les nouveaux compteurs), versée
  en avril + forfait social, climat +5 si payée ; NAO (délégué syndical dès climat < 60 ou
  `nao-ouverture`, bornes moteur, grève → CAPACITE_MULT 1 mois, inaction 3 mois → résolution
  forcée à la borne max) ; délégation (`decisionsDepuisPolitiques` AVANT fusion des décisions
  joueur, overrides comptés → `coutEnergieMensuel`) ; levée de fonds (stade → term sheet →
  clamp pré-money → dilution, Σ pct = 1, acte 3 immédiat) ; tirage d'événements sur
  `EVENTS_TOUS` avec effectif réel + acte réel (nouveau paramètre optionnel `acte` de
  `tirerEvenements`, compat P2/P3) ; alertes d'événements (réserves CAC…) enfin remontées au
  rapport ; vivier de directeurs régénéré chaque mois (seedé).
- **Tests : 694 verts (+24, `tests/engine/sim/acte3.test.ts`)** — migration (masse ±1 €),
  propriété fast-check réconciliation tréso EXACTE 24 mois acte 3, déterminisme 12 mois avec
  décisions acte 3, participation (calcul + avril + forfait 20 %), NAO (accord/grève/inaction
  forcée/ouverture auto), levée (Σ pct = 1, acte 3, refus hors ticket), formation 1 % dès 11
  (et 0,55 % sous 11), OETH, index égalité (8 seeds), CAC, délégation (convergence prix,
  override = 3 pts), directeurs (recrutement, paie, DEPART_DIRECTEUR), compat sauvegarde
  P2 jouée 2 mois. Typecheck, audit-legal verts ; golden intouchés (T11-T12/T13/T16 tels quels).
- **P2/P3 inchangés octet près sur les runs actes I-II** : forks RNG acte III nommés à part,
  formule d'énergie et de capacité identiques hors pools, seuils gués sur acte ≥ 2 hors micro.
- **LIMITES.md** : section « Intégration acte III dans la boucle mensuelle (P4) » (jalons
  d'acte, migration sans retour, capacité uniforme des ETP, B avant IS, prime NAO hors
  résultat approché, bilan CAC approché, OETH/index seedés, frais de levée non modélisés).

### P4 — UI acte III (da-ui) — 2026-07-07

- **Onglet « Direction »** (`Cockpit.tsx`) : visible dès `acteCourant(etat) ≥ 3` (moteur,
  `sim/acte.ts`) — tablist Guichet/Direction accessible (role tab/aria-selected), colonne
  décisions + FIN DU MOIS toujours visible. Les décisions d'acte III s'empilent dans un
  **parapheur local** (récapitulatif affiché, annulables) et partent fusionnées dans les
  `DecisionsMensuelles` à la clôture — l'UI ne calcule rien (R1/R2).
- **`Organigramme.tsx`** : fondateur + 4 postes (vacant pointillés « Poste à pourvoir » /
  occupé nom + compétence en étoiles + salaire) ; modale candidatures du mois
  (`candidatsDirecteursDuMois`, filtrée par poste) → décision `embaucheDirecteur`.
- **`PolitiquesDelegation.tsx`** : toggle délégation, pricing radio AGRESSIF/MARCHE/PREMIUM,
  cible ETP en stepper, marketing % en curseur (0-20 %, aligné clamp moteur), dividendes ;
  bandeau « Chaque décision manuelle par-dessus une politique fatigue le dirigeant. »
- **`DialogueNAO.tsx`** : courrier du délégué syndical si `naoEnCours`, curseurs strictement
  bornés par `naoEnCours.bornes` (moteur), délai de résolution forcée affiché, envoi via
  `propositionNAO` (retirable du parapheur).
- **`CapTableVue.tsx`** : barres empilées + légende (pct moteur), modale « Lever des fonds »
  (stade via `stadePourMontant`, pré-money bornée par `bornesTermSheet`, préviz de dilution
  via `leveeDeFonds` sur COPIE `structuredClone`) → décision `leveeDeFonds`.
- **BandeauKPI étendu** (acte ≥ 3) : « Masse sal. / CA » (ratio de présentation des cumuls
  moteur) et jauge climat social ; `JaugeEnergie`/`EtoilesReputation` prennent un libellé
  paramétrable (rétro-compatibles). `Bannette` indexe `EVENTS_TOUS` (plis d'acte III rendus).
- **Tests : 706 verts (+12, `tests/ui/acte3.test.tsx`)** — onglet absent acte 1 / présent
  acte 3, quatre volets, KPI direction, modale candidats (filtre par poste, étoiles),
  recrutement → `embaucheDirecteur`, curseurs NAO bornés + `propositionNAO`, bandeau
  politiques + `politiques`/`delegationActive`, cap table rendue, pré-money bornée + préviz
  **sans mutation d'état** (même référence), signature → `leveeDeFonds`. Typecheck,
  audit-legal et build verts ; golden intouchés.
- **LIMITES.md** : section « UI acte III (P4) » (parapheur local non persisté, climat par
  défaut d'affichage 70, délai NAO dupliqué pour l'affichage, bornes/pas de curseurs design,
  préviz sur copie, politiques par défaut).

### P4 — QA finale — 2026-07-07

- **Suite complète : 713 verts / 0 rouge** (58 fichiers) ; typecheck, audit-legal et build
  verts. Aucun bug moteur détecté sur les livraisons P4 — zéro correctif `src/engine` ;
  golden T11-T13/T16 intouchés.
- **Critère de sortie « ACTE III JOUABLE » vérifié** : nouveau
  `tests/integration/acte3.test.ts` (+7 tests), piloté UNIQUEMENT via
  `useGameStore.getState()` — partie EMPIRE (atelier-laser, seed 7777) montée à l'acte III
  (60 ETP en pools, climat social 55, investisseur à 20 %) puis 24 × finDuMois, délégation
  active et politiques MARCHE : (a) contribution formation à taux plein décaissée chaque
  mois ; (b) RSP calculée à la bascule 2026→2027 (exercice bénéficiaire forcé via l'état,
  l'exercice naturel est déficitaire — RSP 165 k€, versée en avril + forfait social) ;
  (c) NAO 2026 (climat 55 ⇒ délégué syndical) puis NAO 2027 toutes deux résolues par accord
  au milieu des bornes, zéro grève ; (d) réconciliation tréso EXACTE et chaînée sur 24 mois ;
  (e) zéro NaN/Infinity dans l'état final et les 24 rapports ; (f) déterminisme strict
  (2 runs octet à octet, R6 à travers le store).
- **R6/hygiène re-vérifiés** : zéro `Math.random`/`Date.now` dans `src/engine` + `src/data`
  (hors commentaires d'interdiction) ; zéro TODO/FIXME/lorem/PENDING-DATA dans `src/` et
  `scripts/`.
- **LIMITES.md** : section « Seuils & modules sociaux (P4) — compléments QA finale » —
  4 APPROX moteur qui n'étaient pas consolidés (plafond versement mobilité 3,2 % en dur et
  fonction non branchée, barème OETH borne basse/haute, interpolation des honoraires CAC,
  répartition uniforme de la participation) + périmètre du test d'intégration (matelas de
  trésorerie de test, exercice forcé).
- **Reporté** (déjà prévus plus loin dans la roadmap) : worker turnResolver (Comlink) et
  `/simulate` étendu à l'acte III glissent vers P6 (ligne « worker ») / P9 (équilibrage) —
  aucun critère de jouabilité P4 n'en dépend.

### P5 — régimes fiscaux de groupe (fiscal-groupe) — 2026-07-07

- **Moteur** : `src/engine/group/{mereFille,integrationFiscale,holding}.ts` (fonctions pures
  R5/R6, zéro littéral légal R1 — tout vient de `GROWTH_2026.holdings` / `LEGAL_FR_2026.is`) :
  `eligibleMereFille` (≥ 5 %, ≥ 24 mois), `dividendeMereFille` (QPFC 5 % à l'IS taux normal),
  `eligibleIntegration` (≥ 95 %), `dividendeIntragroupeIntegre` (QPFC 1 %), `resultatEnsemble`
  (somme algébrique, déficits imputés plafonnés aux profits, IS groupe via `calcIS` + flag
  `pmeEligible`), `optionIntegration` (5 exercices, année d'option incluse, expire au terme),
  `creerHolding` (150-0 B ter, PV en report), `verifierReport150OBTer` (cession < 3 ans →
  réinvestissement ≥ 60 % sous 2 ans sinon déchéance — PV retournée, PFU chez l'intégrateur),
  `pacteDutreil` (abattement 75 %), `managementFees` (3 causes de rejet, seuil 1,5× prix de
  marché et coefficients de risque = DESIGN commentés).
- **Tests : +39 verts** — goldens T14-T15 TELS QUELS + 37 unitaires (bornes exactes
  5 %/95 %/23-24 mois, résultat d'ensemble 2 profits + 1 déficit / déficits > profits /
  périmètre vide, option 5 ans aux 4 positions, 150-0 B ter les 4 chemins + délai ouvert,
  Dutreil, management fees 3 causes + cumul borné à 1 + seuil strict, clamps négatifs,
  pureté sur entrées gelées). Suite complète 756/0, typecheck, audit-legal verts.
- **LIMITES.md** : section « Régimes fiscaux de groupe (P5) » (durée mère-fille acquise,
  QPFC au taux normal, retraitements d'intégration non modélisés, option non tacite,
  prix de revient nul 150-0 B ter, causes de fin de report partielles, engagements Dutreil
  supposés, coefficients management fees design).
- Le branchement dans le turnResolver (déficit d'ensemble reporté, imposition PFU de la PV
  déchue, risque de redressement des fees tiré au rng) relève du lot d'intégration P5.

### P5 — LBO & M&A (fiscal-groupe) — 2026-07-07

- **Moteur** (fonctions pures R5/R6, zéro littéral légal R1 — bornes de levier, seuil de
  covenant, fenêtre GAP et seuils de concentration depuis `GROWTH_2026.lbo/ma/holdings`) :
  `src/engine/finance/lbo.ts` — `structurerLBO` (dette = EBITDA × levier clampé aux bornes
  `levierEbitda`, annuités constantes, tableau annuel, mensualité = annuité/12 APPROX),
  `verifierCovenant` (dette nette/EBITDA ≤ 4,5 de la donnée, EBITDA ≤ 0 → ratio ±∞/0),
  `brisDeCovenant` (2 options : WAIVER 0,5-1 % de la dette croissant avec la gravité —
  DESIGN — ou PERTE_CONTROLE ; ratio dans les clous → aucune) ;
  `src/engine/finance/valuation.ts` — `valorisationEbitda` (multiple × prime de contrôle /
  décote de minorité, plancher 0), `multiplesSectoriels` (table DESIGN 4-8×, SaaS 8×,
  défaut 6×, tous archétypes couverts) ; `src/engine/group/manda.ts` — `genererCible`
  (prix = multiple sectoriel ± 20 % seedé, squelettes passif fiscal / litige prud'homal à
  30 % pour 5-25 % du prix, ordre de tirage figé), `dueDiligence` (fiabilité linéaire
  40 → 90 % à 1,5 % du prix — DESIGN), `negocierAcquisition` (acceptation ≥ 90 %, earn-out
  clampé ≤ 50 % réduisant `cashUpfront`, durée seedée 12-24 mois DESIGN),
  `activerGarantieActifPassif` (durée clampée à la fenêtre légale 12-36 mois, indemnisation
  min(passif, plafond % × prix)), `controleConcentrations` (150 M€ mondial ET ≥ 2 parties
  > 50 M€ France, seuils stricts), `integrationPostAcquisition` (1 + synergies ≤ 30 % −
  choc × 20 %, borné [0,8 ; 1,3] DESIGN).
- **Tests : +39 verts** — goldens T17/T18 TELS QUELS (+ bis) + 35 unitaires : tableau LBO
  (dette finale 0 ± 1 €, Σ principal = dette, intérêts recalculés ligne à ligne, taux nul),
  clamp du levier aux 2 bornes, covenant exactement au seuil / +1 € / EBITDA ≤ 0, bris → 2
  options et coût croissant plafonné, valorisation prime/décote/plancher, multiples bornés
  4-8 pour TOUS les archétypes, cible seedée déterministe (2 runs égaux, prix borné ± 20 %,
  squelettes ~30 % sur 400 seeds et montants 5-25 %), due diligence (fiabilités exactes
  0,4/0,65/0,9, révélation ~90 % vs ~40 % sur 300 seeds, cible saine → rien), négociation
  89 % refusée / 90 % acceptée, earn-out (cash réduit, clamp 50 %, durée bornée), GAP
  (dernier mois inclus, clamps 60 → 36 et 6 → 12 mois, passif nul inerte), concentrations
  4 combinaisons + seuils exacts, intégration bornée, pureté (cible gelée). Audit-legal vert.
- **LIMITES.md** : section « LBO & M&A (P5) » (mensualité APPROX, taux non clampé, waiver
  design, multiples de marché, seuil 90 % sans contre-offre, earn-out = différé de cash,
  GAP sans franchise, seuils UE de concentration non couverts, synergies en une fois).
- Hors périmètre de ce lot : échecs préexistants de lots parallèles en cours —
  `eventEngine` (`seuilEffectifActe4` absent de `TIRAGE_EVENEMENTS`, typecheck + 4 tests)
  et `consolidation.test.ts` (1 test). Le branchement turnResolver (décaissement de la
  dette LBO, closing, earn-out et GAP dans la boucle) relève du lot d'intégration P5.

### P5 — consolidation & procédures collectives (lead-dev) — 2026-07-07

- **Moteur** (fonctions pures R5/R6, zéro littéral légal R1 — fenêtre des 45 jours, bornes
  d'observation 6-18 mois et plafond de plan 10 ans depuis `LEGAL_FR_2026.procedures`) :
  `src/engine/finance/consolidation.ts` — `consoliderGroupe` (intégration globale à détention
  STRICTEMENT > 50 % — design ; élimination des ventes internes/management fees du CA ET de
  l'EBITDA — APPROX modèle à flux uniques portés par l'émetteur ; dividendes intragroupes
  neutralisés au seul résultat ; intérêts minoritaires = Σ résultat filiale × (1 − détention) ;
  résultat consolidé = part du groupe ; détention ≤ 50 % exclue avec note
  `exclusionsMiseEnEquivalence` — mise en équivalence non modélisée, APPROX),
  `ratioDetteNetteEbitda` (covenants — mêmes conventions dégénérées que `verifierCovenant` :
  dette nette ≤ 0 → 0, EBITDA ≤ 0 avec dette → +∞, valeur à ne pas persister) ;
  `src/engine/legal/collectiveProcedures.ts` — `optionsDisponibles` (amiable + sauvegarde
  AVANT cessation ; après : RJ/LJ quelle que soit l'ancienneté), `sanctionDirigeantEncourue`
  (flag strict > 45 j légaux), `ouvrirRedressement` (observation seedée dans la fourchette
  légale, plafond de plan légal), `resoudreRedressement` (design déterministe : excédent
  d'observation désendette avant jugement — APPROX ; EBITDA ≤ 0 → LIQUIDATION ; ratio ≤ 10 →
  PLAN_CONTINUATION ⌈ratio⌉ années sans abandon ; sinon CESSION avec abandon = fraction
  insoutenable), `repriseALaBarre` (décote 30-60 % seedée — design, ≥ milieu de fourchette si
  EBITDA ≤ 0 ; conditions : passif social repris + maintien de l'emploi — le dilemme).
- **Tests : +30 verts** (`tests/engine/finance/consolidation.test.ts` 14,
  `tests/engine/legal/collectiveProcedures.test.ts` 16) — groupe 1 mère + 2 filiales 80/60 %
  + 1 à 50 % avec flux croisés (éliminations exactes 510 k exploitation + 200 k dividendes,
  minoritaires 100 k, dette nette, part du groupe), seuil 50 % strict (50 % exclue, 50 % + ε
  intégrée avec bascule des éliminations), flux vers tiers/filiale exclue jamais éliminés,
  groupe sans filiale, ratio covenant vs `GROWTH_2026.lbo` + cas dégénérés, pureté (entrées
  gelées) ; options par fenêtre (avant cessation / j+30 / j+50), sanction à la borne exacte
  45/46 j, observation bornée 20 seeds + déterminisme, RJ → plan si soutenable (ratio 4, au
  plafond exact 10, dette apurée → 1 an min), cession abandon 0,5 exact, liquidation,
  reprise à la barre (prix borné 40-70 % des actifs 20 seeds, déterminisme R6, conditions du
  dilemme, cible en perte ≤ 55 % et jamais plus chère qu'une saine, pureté).
- **Suite complète 821/0** (69 fichiers), typecheck, audit-legal verts — les échecs
  transitoires signalés par le lot LBO (`seuilEffectifActe4`, 1 test consolidation) sont
  résorbés : le premier par la livraison du lot événements, le second corrigé ici (attendu
  de test, pas le moteur). Goldens intouchés (T14-T15/T17/T18 verts tels quels).
- **LIMITES.md** : section « Consolidation & procédures collectives (P5) » (flux à écriture
  unique, mise en équivalence absente, minoritaires sur le seul résultat, ratio non
  persistable, conciliation simplifiée avant cessation, sanction = flag, résolution RJ
  déterministe sans classes de créanciers, gating acte IV de la reprise côté intégrateur).
- Le branchement turnResolver (conso mensuelle du groupe, déclenchement cessation →
  procédures, reprise à la barre comme cible M&A) relève du lot d'intégration P5.

### P5 — événements acte IV + nouveaux effets (auteur-events) — 2026-07-07

- **Moteur** (`engine/events/eventEngine.ts`, étendu sans casser P2-P4) : 4 nouveaux effets —
  `CIBLE_MA_SURGIT` (flag `cibleMASignalee` + alerte : l'intégrateur génère le dossier de
  cible), `GAP_ACTIVEE { passifPct }` (marque la DERNIÈRE acquisition, `passifRevelePct`
  cumulé ; no-op + alerte sans acquisition), `BRIS_COVENANT_TEST` (flag `covenantTestForce`,
  test de covenant forcé à la clôture), `GUERRE_DES_PRIX { facteurPrixConcurrents, moisDuree }`
  (effet actif sur les prix des CONCURRENTS — champ `guerreDesPrix`, lu par le nouveau
  `facteurGuerreDesPrix`, purgé par `purgerEffetsExpires` devenu générique
  `<T extends EtatPartie>`). `ExtensionEtatActe4` (champs optionnels JSON purs — compat
  sauvegardes) ; nouveau tag `groupeRequis` filtré par le paramètre optionnel `groupe` du
  tirage (défaut : `filiales` non vide) ; acte 4 en fallback effectif ≥
  `TIRAGE_EVENEMENTS.seuilEffectifActe4` (250, design aligné ETI s250).
- **Données** (`src/data/events.ts`, les 103 existants intacts) : **27 événements acte IV
  réels** (pool total 130), ETI 250-999, ton courrier administratif pince-sans-rire. Tous les
  imposés présents : `banquier-affaires-cible` (CIBLE_MA_SURGIT), `gap-passif-revele`
  (fenêtre GROWTH_2026.ma référencée), `bris-covenant-pool` (covenant dette/EBITDA référencé),
  `controle-concentrations` (seuils GROWTH_2026.holdings référencés),
  `guerre-prix-fonds-predateur`, `incendie-usine` (DEPENSE six chiffres + CAPACITE_MULT),
  `demarchage-fonds-lbo` (levier et taux GROWTH_2026.lbo référencés),
  `depart-groupe-concurrent`, `fraude-dirigeant-filiale`, `fusion-si-derape`,
  `audit-fiscal-groupe` (CONTROLE_FISCAL), `management-fees-contestees` (SCORE_LEGALITE +
  DEPENSE), `reprise-a-la-barre` (observation RJ référencée), `comite-groupe-comptes`,
  `refinancement-opportun` + 12 de plume (earn-out contesté, fuite de data room, option
  d'intégration fiscale, pacte Dutreil, apport-cession 150-0 B ter, débauchage du DAF,
  perspective de notation, retraitements de consolidation, harmonisation sociale de filiale,
  fondation, siège à atrium, portrait de presse). `EVENTS_TOUS` couvre désormais les
  actes I-IV.
- **Tests : 854 verts / 0 rouge (suite complète, 69 fichiers)** — +19 complétude data (pool
  ≥ 25 et ≥ 128 au total, ids uniques inter-pools, 15 imposés par id, actes ⊆ {3, 4} avec 4
  obligatoire, `groupeRequis` posé/absent où attendu, GAP et guerre des prix bornées,
  dilemmes vérifiés par id, 4 nouveaux effets tous mobilisés, seuil d'acte 4 aligné s250) ;
  +13 moteur (acte 4 dérivé 300 vs 100, `groupeRequis` explicite et dérivé des filiales,
  amorce de groupe tirable sans groupe, pureté des 4 effets, flags posés + alertes, GAP
  cumulée sur la dernière acquisition et no-op sans acquisition, guerre des prix
  active/expirée/purgée/remplacée, facteur 1 sur état P2/P3). Typecheck, audit-legal et
  build verts ; goldens intouchés (T14-T18 verts tels quels).
- **LIMITES.md** : section « Événements acte IV (P5) » (fallback d'acte, dérivation du filtre
  groupe, effets « signaux » sans intégrateur, GAP résolue par le module M&A, remplacement de
  la guerre des prix, montants de design ETI, proxy d'économie d'IS de l'option d'intégration).
- Hors périmètre de ce lot (rappels) : branchement des flags et de `facteurGuerreDesPrix`
  dans le turnResolver et le marché (lot d'intégration P5), `dialogues.ts` (≥ 30
  répliques/persona — P7 avec la couche IA), textes du codex (P8).

### P5 — intégration acte IV dans la boucle mensuelle (lead-dev) — 2026-07-10

- **turnResolver : les 5 chantiers WIP câblés** (tout gué sur groupe/LBO/procédure + forks rng
  nommés `a4-*` — les runs actes I-III restent identiques à l'octet, vérifié) :
  1. **Consolidation mensuelle** : `consoliderGroupe` à chaque clôture dès qu'un groupe existe
     (mère `ID_MERE_CONSOLIDATION` + filiales mappées en `ComptesFiliale`, fees au CA/EBITDA de
     la mère puis éliminés, dividendes neutralisés, minoritaires) → `rapport.consolidation`
     (champ optionnel déjà typé) — agrégat de reporting, aucun flux.
  2. **Covenant LBO** : `verifierCovenant` à chaque clôture (dette nette consolidée / EBITDA
     annuel glissant via `ebitdaAnnuelConsolide`/`detteFinanciereMere` réintroduits) ; flag
     `covenantTestForce` consommé (retour même dans les clous) ; bris → alerte + compteur ;
     `demanderWaiver` → coût `brisDeCovenant` décaissé + compteur soldé ; 2 bris consécutifs
     sans waiver → gameOver `PERTE_CONTROLE_FONDS` (FinDeRun l'affichait déjà).
  3. **Pipeline M&A spontané** : fork `a4-pipeline`, proba 1/6, max 3 cibles vivantes,
     `genererCible` avec EBITDA ∈ [0,2 ; 0,8] × EBITDA joueur (plancher 200 k€) ;
     `cibleMASignalee` force la génération du mois (consommé même à pipeline plein).
  4. **Option d'intégration fiscale** : opposable seulement avec ≥ 1 filiale ≥ 95 % ;
     dividendes en QPFC 1 % tant que `optionIntegration` couvre l'exercice ; à la bascule
     d'année, IS de groupe par `resultatEnsemble` (mère seule redevable, déficits imputés),
     les filiales intégrées ne paient plus leur IS individuel — les autres le paient désormais
     sur LEUR trésorerie (`resultatFiscalAnnee` cumulé par filiale, nouveau champ optionnel) ;
     expiration à 5 exercices avec alerte. Au passage : les fees/QPFC rejoignent enfin le
     résultat fiscal approché de la mère (cumulés mais jamais consommés jusqu'ici).
  5. **Procédures collectives de la mère** : décision whitelistée `ouvrirProcedure` (acte IV,
     en cessation) → `optionsDisponibles`/`sanctionDirigeantEncourue` (retard > 45 j : −5
     légalité design) → `ouvrirRedressement` (observation seedée `a4-rj`, gel existant des
     PENALITE conservé, LJ automatique suspendue pendant l'observation) ; au terme →
     `resoudreRedressement` : PLAN_CONTINUATION → `planApurement` (échéances mensuelles type
     AUTRE, décrément à l'émission), CESSION → abandon partiel de l'encours gelé,
     LIQUIDATION → gameOver. Actes I-III : chemin assignation → LJ inchangé.
- **state.ts** : `DecisionsMensuelles.ouvrirProcedure`, `EtatPartie.planApurement`,
  `FilialeEtat.resultatFiscalAnnee` (optionnels), `ProcedureCollectiveEtat.observationMoisTotal`.
- **Tests : 889 verts (+35, `tests/engine/sim/acte4.test.ts`)** — garde-fou actes I-III (12
  mois : zéro champ acte IV, zéro consolidation), conso (CA consolidé exact, dette nette photo
  de clôture, minoritaires, exclusion ≤ 50 %, invariance aux fees), covenant (1er bris, perte
  de contrôle, waiver 1 % de la dette à ratio ∞, reset, flag consommé), pipeline (plafond 3,
  flag forcé/consommé/plein, bornes d'EBITDA recalculées), intégration fiscale (refus sans
  filiale, QPFC 1 vs 5 % à 4 % près sur même seed, IS d'ensemble avec déficit imputé, IS
  individuel des filiales hors option, dernier exercice couvert puis expiration), procédures
  (fenêtre 45 j + sanction, observation bornée légale, gel sans majoration + LJ suspendue,
  plan → échéancier exact 5 M€, liquidation, cession → abandon), scénario intégré 8 tours
  (holding → cible → DD → offre LBO → fees/dividende → bris forcé → waiver → conso), avec
  réconciliation tréso EXACTE et déterminisme octet à octet (R6). Typecheck, audit-legal
  verts ; goldens intouchés.
- **LIMITES.md** : section « Intégration acte IV dans la boucle mensuelle (P5) » (EBITDA
  consolidé approché, waiver hors échéancier, cibles sans péremption, IS filiale comptant,
  pmeEligible du groupe, RJ seule voie jouable, plan sur l'encours réel…).

### P5 — revue fiscale acte IV : correctifs moteur (lead-dev) — 2026-07-10

- **4 findings de la revue fiscale traités** (`src/engine/sim/turnResolver.ts`,
  `src/engine/group/holding.ts`) — goldens intouchés, actes I-III identiques à l'octet
  (tout gué sur `groupe`/`acquisitions`, forks rng nommés) :
  1. **Exercice fiscal des filiales réaligné sur l'année civile** : le flux mensuel
     (EBITDA tiré − fees) n'est plus cumulé en phase décisions mais à la CLÔTURE, après la
     bascule d'année, via la map `fluxFiliales` — symétrie avec les produits de groupe de la
     mère ; sous intégration, la charge de fees de janvier et son produit miroir tombent dans
     le même exercice (neutralité de l'ensemble restaurée).
  2. **Contrôle des management fees enfin tiré** : fork annuel `a4-fees-controle` à la bascule
     contre `risqueRedressementFees` — en cas de redressement, la fraction excédant 1,5× le
     prix de marché (seuil exporté `FEES_RATIO_PRIX_MARCHE_MAX`) est réintégrée au résultat de
     l'exercice clos de la filiale, majoration « manquement délibéré » (A9) assise sur le
     rappel d'IS et décaissée sur la trésorerie de la filiale.
  3. **GAP événementielle branchée** : `passifRevelePct` (effet `GAP_ACTIVEE`) consommé à la
     clôture — passif décaissé chez la mère, indemnisation `activerGarantieActifPassif`
     (fenêtre 12-36 mois, plafond du protocole), perte sèche hors fenêtre.
  4. **150-0 B ter** : constat documenté (pas de code) — aucune cession de titres jouable en
     P5, report perpétuel de fait = comportement légal sans cession ; entrée LIMITES.md
     explicite (R8), déchéance + PFU renvoyés au lot qui câblera la décision de cession.
- **Tests : 917 verts (+8, `tests/engine/sim/acte4.test.ts` → 43)** — bascule d'année (IS
  individuel sur l'exercice clos seul, EBITDA de janvier au nouvel exercice ; neutralité
  intégration avec fees de janvier), GAP (fenêtre + indemnisation intégrale, plafond du
  protocole, hors fenêtre = perte sèche, flag consommé une seule fois), contrôle des fees
  (redressement seed 77 : réintégration + majoration exactes ; contrôle non tiré seed 4242 ;
  fees au prix de marché jamais redressés). Typecheck, audit-legal verts.
- **LIMITES.md** : section « Intégration acte IV » enrichie (exercice des filiales à la
  clôture, contrôle des fees — annualisation du forfait courant, rappel approché, intérêts
  non modélisés —, GAP événementielle, report 150-0 B ter perpétuel de fait).

### P5 — intégration acte IV + QA finale — 2026-07-10

- **Suite complète : 928 verts / 0 rouge** (72 fichiers) ; typecheck, audit-legal et build
  verts (4 portes). Aucun bug moteur détecté sur les livraisons P5 — zéro correctif
  `src/engine` ; goldens T14-T18 intouchés.
- **Critère de sortie « ACTE IV JOUABLE » vérifié** : nouveau
  `tests/integration/acte4.test.ts` (+11 tests), piloté UNIQUEMENT via
  `useGameStore.getState()` — partie EMPIRE (saas-b2b, seed 4242) montée à l'acte III
  (60 ETP en pools) puis hissée en acte IV par `creerHolding` (PV en report 150-0 B ter,
  immatriculation décaissée), 10 clôtures : cible signalée (flag `cibleMASignalee` posé via
  l'état, consommé) → due diligence à 1,5 % du prix → offre au prix demandé financée par LBO
  levier 4 (dette senior tirée, closing décaissé, filiale au groupe) → management fees +
  dividende remonté (produits réintégrés) → consolidation présente aux 10 rapports (filiale au
  périmètre dès le closing, minoritaires 0 à 100 %) → bris de covenant (dette senior portée à
  500 M€ VIA L'ÉTAT — convention de test) → waiver (coût 0,5-1 % de la dette décaissé,
  compteur soldé, la partie continue) → 2 bris consécutifs sans waiver →
  `PERTE_CONTROLE_FONDS` et écran FIN avec la bonne cause. Réconciliation tréso EXACTE et
  chaînée sur les 10 tours (aucun patch de trésorerie en cours de run), zéro NaN/Infinity
  (état + rapports), déterminisme octet à octet (2 runs, R6 à travers le store).
- **UI acte IV constatée livrée** (lot da-ui parallèle, sans delta propre) : 6 composants
  (`CreationHolding`, `HoldingFiliales`, `PipelineMA`, `CovenantLBO`, `ConsolidationVue`,
  `BanniereProcedure`) + `tests/ui/acte4.test.tsx` (20 verts). Revue R1/R2 : zéro littéral
  légal (art. 150-0 B ter cité en texte, seuils lus de `GROWTH_2026`), zéro calcul fiscal
  côté UI ; 3 constantes de design/duplications d'affichage documentées dans LIMITES.md
  (section « UI acte IV »).
- **Couverture moteur : 96,55 % lignes / 100 % fonctions** (`src/engine/`, turnResolver
  91,85 %) — seuil ≥ 90 % tenu (mesure @vitest/coverage-v8 à la volée, non ajouté aux deps).
- **R6/hygiène re-vérifiés** : zéro `Math.random`/`Date.now` dans `src/engine` + `src/data`
  (hors commentaires d'interdiction) ; zéro TODO/FIXME/lorem/« P5 WIP » dans `src/` et
  `scripts/` (turnResolver compris).
- **LIMITES.md** : périmètre du test « ACTE IV JOUABLE » (matelas de trésorerie de test,
  dette patchée) + section « UI acte IV (P5) » ajoutés.

### P5 — revue fiscale acte IV : findings MINEUR/INFO (lead-dev) — 2026-07-10

- **8 findings résiduels de la revue fiscale traités** (`turnResolver.ts`, `finance/lbo.ts`,
  `events/eventEngine.ts`) — goldens T1-T18 intouchés, actes I-III inchangés (garde-fou vert) :
  1. **Annualisation de l'EBITDA approché corrigée** (off-by-one) : `ebitdaAnnuelApproche` /
     `ebitdaAnnuelConsolide` prennent les mois couverts en paramètre (`moisCouvertsCaAnnee` :
     M − 1 en phase décisions, M à la clôture) — le covenant n'est plus systématiquement
     laxiste en cours d'année (×2 en février), janvier n'est plus divisé par 12.
  2. **QPFC 1 % refusée au premier exercice d'appartenance (art. 223 B)** : la branche
     intégration exige désormais année d'entrée (max(acquisition, option), années civiles)
     < exercice courant — repli sur le régime mère-fille (5 %, ou droit commun si détention
     < 24 mois, APPROX documentée).
  3. **EXPLOIT FERMÉ — dette senior LBO clampée au closing** : dette tirée =
     min(EBITDA × levier, cashUpfront), mensualité proratisée — plus de cash gratuit en
     surlevant une cible bon marché ; `structurerLBO` intouché (golden T17).
  4. **EXPLOIT FERMÉ — reprise à la barre non répétable** : flag consommable
     `repriseALaBarreDisponible` posé à chaque tirage de l'événement (gué sur le groupe),
     consommé par la décision — le gating permanent sur `evenementsVus` est supprimé.
  5. **`verifierCovenant` harmonisé** avec `ratioDetteNetteEbitda` : dette nette ≤ 0 → ratio 0
     (plus de ratio négatif), conventions dégénérées identiques dans les deux modules.
  6-8. **Documenté (R8, LIMITES.md)** : QPFC en boucle de jeu au barème de la mère (vs taux
     normal du module/golden T14), abandon de créances de l'issue CESSION non réintégré au
     résultat, découvert creusé par un waiver constaté à la clôture suivante.
- **Tests : 936 verts (+8)** — QPFC 1 % vs 5 % réaligné (option antérieure) + premier exercice
  à 5 %, clamp LBO (3 cas : clamp, earn-out non préfinancé, sans clamp — amortissement du mois
  du closing vérifié à l'euro), reprise à la barre (décision inerte sans fenêtre malgré
  `evenementsVus`, une reprise puis flag consommé), annualisation discriminante (seed 11,
  bornes du pipeline à la clôture de février), covenant à trésorerie nette positive.
  Typecheck, audit-legal verts.

### P5bis — Guichet réel : données légales (fiscal-fr) — 2026-07-10

- **`legalFR2026.ts`** (noms spec GUICHET-REEL.md §9.1, complétés par le rapport fiscal) :
  `micro.declarationCA.{jourLimiteMensuelle, jourLimiteTrimestrielle, premiereDeclarationJoursMin}`
  (R613-7/R613-8 CSS), `micro.sortieRegimeApresMoisCANulConsecutifs: 24`,
  `micro.taxationOffice` (**arbitrage fiscal** : base = fraction des seuils MAJORÉS 293 B lus
  dans `tva.franchise[..].majore` — remplace le « plafond micro proratisé » de la spec §4.3,
  le rapport fiscal prime), `tva.reelSimplifie.{dispenseAcomptesSeuilTVAN1, moisDeclarationAnnuelle,
  ca12, suppressionRegime}`, `is.liasse`, `cfe.acompte` (APPROX, non branché),
  `salaries.dsn.*` (R133-14 CSS), `controles.majorationApresMiseEnDemeure30j` (art. 1728 2°,
  distinct du 1729), export `type PeriodiciteDeclarationMicro`. Corrections :
  `cfe.baseMinimaleMin` 240→250, `baseMinimaleMax` 7 700→7 769 (APPROX). `audit-legal.mjs` :
  `7769` ajouté aux littéraux interdits. LIMITES.md : section « Guichet réel — données ».

### P5bis — Guichet réel : moteur (lead-dev) — 2026-07-10

- **La leçon n° 1 : DÉCLARER n'est pas PAYER** (docs/GUICHET-REEL.md §2-§4, §7.1-7.3, règle
  R-P). Nouveau `src/engine/sim/guichet.ts` (pur, R5/R6, zéro RNG hors fork `guichet-pieges`
  CAUCHEMAR) + nouvelle étape GUICHET du turnResolver (entre DÉCISIONS et ÉCHÉANCES, escalade
  et génération à la clôture) : chaque obligation arrive en **pli déclaratif** pré-rempli par
  le moteur (`DeclarationDue`, id stable, montants FIGÉS à la génération — ACRE de la période
  respectée) ; la **signature seule arme l'échéance de paiement** (types existants, jour =
  jour limite légal du pli) ; `cashflow.echeancesDuMois` ne pousse plus URSSAF micro/DSN/TVA/
  acomptes IS/CFE dès que le guichet existe (chemin de génération UNIQUE — en DECOUVERTE,
  mandat EC ou DAF en poste, seule la signature est automatique, avec note EC au rapport).
- **Plis couverts** : URSSAF micro (mensuel/trimestriel au choix du wizard —
  `CreerPartieInput.periodiciteUrssaf`, défaut MENSUELLE ; première déclaration à 90 j ; CA
  nul « à déclarer quand même », 24 mois nuls déclarés → sortie du régime ; changement de
  périodicité en décembre, effet au 1er janvier), CA3 (même néante), avis d'acompte TVA RSI
  (dispense < 1 000 €), **CA12 (nouveau flux réel** : solde = TVA N−1 − acomptes échus,
  excédent remboursé), relevés d'acompte IS 2571, **solde IS 2065/2572 (nouveau flux réel** —
  l'APPROX « solde via acomptes N+1 » tombe, entrée LIMITES levée), avis de CFE (à PAYER,
  jamais déclaratif : l'oubli est un simple impayé), 1447-C (année de création — oubli :
  première CFE majorée), DSN (charges employeur + contributions % masse, arrêtées à la paie ;
  pools + directeurs = UN pli en acte III).
- **Escalade** (§4, montants R1) : clôture M → MANQUANTE (pénalité forfaitaire micro
  R613-9 / pénalité DSN par salarié plafonnée PMSS, légalité −3, rien ne se décaisse) ;
  M+1 → relance signable (dû + majoration retard déclaratif 1728 1° + intérêts courus) ;
  M+2 → MISE EN DEMEURE puis **TAXATION D'OFFICE** (micro : base R613-10 = fraction des seuils
  majorés 293 B, majorée 5 %/15 % par manquante de l'année ; TVA/IS/DSN : dû réel majoré
  1728 2° + intérêts ; légalité −8, principal émis au tour suivant AU TYPE FISCAL D'ORIGINE —
  il nourrit le compteur d'assignation, `TYPES_FISCAUX_ASSIGNATION` += SOLDE_IS). Récidive :
  ≥ 3 manquantes/12 mois glissants → poids ctrl-urssaf/ctrl-fiscal ×3 (`tirerEvenements`
  accepte `multPoidsParId`). Sous-déclaration (clamp moteur [0, préRempli], R2) → compteurs de
  fraude EXISTANTS (micro : décalque CA_DISSIMULE ; CA3/CA12 : tvaEludee ; DSN :
  cotisationsEludees ; solde IS : **nouveau `irregularites.isElude`**, assiette du
  CONTROLE_FISCAL étendue) — aucun malus de légalité à la signature.
- **Mandat EC** (§5.3) : débloqué à 12 mois sans manquement OU d'office dès l'acte III ;
  auto-signature au montant exact, honoraires mensuels par régime (80/250/600 —
  `src/data/guichetDesign.ts`, données de DESIGN avec les 3 modèles de plis pièges et leurs
  indices), résilié après 2 mois d'honoraires impayés (« Nous tenons les comptes, pas la
  charité »). **Plis pièges CAUCHEMAR** : proba 0,15/mois sur fork `guichet-pieges` (seul RNG
  du guichet — DECOUVERTE/REALISTE n'en consomment aucun), signer = dépense perdue, ignorer =
  sans conséquence (compteur anti-arnaque, hooks P8).
- **État/décisions/rapport** (100 % optionnels, compat sauvegardes) : `EtatPartie.guichet`
  (périodicité, plis vivants, compteurs d'acomptes gelés à la bascule, fenêtre de récidive,
  relevé cumulatif pour la fin de run), décisions `declarationsSignees` /
  `signerToutParapheur` (politique bot — ne signe jamais les pièges) /
  `changerPeriodiciteUrssaf` / `mandatExpertComptable`, `rapport.guichet`
  {signees, manquantes, taxeesOffice, noteEC} + carte « Le saviez-vous ? » dédiée à la
  première taxation d'office. **`consequencesSiManquante`** (fonction pure) exposée pour le
  garde-fou de clôture UI (R2). Migration douce des sauvegardes P2-P4 au premier tour (plis du
  tour courant générés, amortisseurs anti-double-imposition, zéro manquement rétroactif).
  Store : buffer `signaturesEnAttente` + `signerDeclaration` (même patron que les événements).
- **Bots headless (§7.3.9, BLOQUANT)** : `avancerNMois` et `politiqueHeuristique`
  (scripts/simulate) signent toutes les déclarations au pré-rempli par défaut.
- **Tests : 969 verts (+33 `tests/engine/sim/guichet.test.ts`, 13 tests d'intégration/moteur
  MIS À JOUR — jamais contournés)** : périodicités équivalentes ±1 € (taux figés à la
  période), première déclaration 90 j, CA nul (0 € signable, pénalité si ignoré, radiation du
  régime à 24), escalade aux montants exacts (micro : base R613-10 vérifiée au centime ; CA3
  taxée : majoration 1728 2° + intérêts ×2), sous-déclarations → irrégularités + redressement
  isElude, solde IS/CA12 exacts + excédents remboursés, avis CFE payé/ignoré (impayé, pas
  manquement), 1447-C, déterminisme octet à octet, pièges CAUCHEMAR uniquement, propriété
  fast-check réconciliation EXACTE 24 mois sous signatures partielles, compat P4, mandat
  (déblocage/refus/résiliation), DAF. Goldens T1-T18 INTACTS. Typecheck, audit-legal verts.
- **Deltas assumés des flux existants** (spec §7.6 : non-régression octet-près ≠ critère) :
  URSSAF micro décaissée au jour limite légal de la déclaration (30) et non plus au 5 ;
  charges sociales salariés/pools exigées le mois SUIVANT la paie (vraie DSN) — l'assignation
  de l'EURL insolvable glisse d'un mois ; contributions formation/apprentissage fusionnées au
  pli DSN ; acomptes RSI dispensés sous 1 000 € de TVA N−1.
- **LIMITES.md** : section « Guichet réel — moteur (P5bis) » (périmètre §10 + conventions :
  acomptes « versés » = signés, excédent taxé d'office perdu, dirigeant assimilé hors DSN,
  DSN au jour 5, hors-parapheur OETH/forfait social/CAC, signerToutParapheur vs Tout signer
  UI…) ; l'entrée « Solde d'IS via acomptes N+1 » est levée.
- Reste au lot UI (da-ui) : ParapheurDeclaratif, garde-fou de clôture REALISTE (modale sur
  `consequencesSiManquante`), volet périodicité du wizard, relevé des obligations en FinDeRun,
  badge FIN DU MOIS — le moteur expose tout.

### P5bis — Guichet réel : UI (da-ui) — 2026-07-10

- **`ParapheurDeclaratif.tsx`** (nouveau, CADRE 1 BIS entre Bannette et Rapport, onglet
  Guichet) : une ligne par pli (vrai nom du formulaire, période, date limite au jour, montant
  pré-rempli — micro : « CA → prélèvements », excédents « remboursé à la signature »),
  boutons **[Signer]** / **[Corriger…/Examiner…]** et **[Tout signer (N)]** en tête (le jeu
  honnête = un clic/mois ; en CAUCHEMAR il signe AUSSI les pièges présents) ; [Corriger…]
  ouvre le détail : décomposition en lecture seule, conséquences d'oubli du moteur
  (`consequencesSiManquante`), champ montant clampé à l'AFFICHAGE [0, préRempli] (le moteur
  re-clampe, R2) + mention art. 1729 — sous-déclarer est une action délibérée, jamais un
  mislick. Tampons TRAITÉ (signé au buffer / lecture seule) et EN RETARD (manquante, mise en
  demeure — encore signable). Lecture seule dès que `sourceAutoSignature` ≠ null (DECOUVERTE,
  mandat EC, DAF) : « Sera télétransmise par votre expert-comptable au montant exact ». Plis
  pièges rendus comme les vrais ; le détail montre l'expéditeur, le corps et les indices dans
  un `<details>` « Vérifications d'usage » (toujours présents, à lire). Section **mandat EC**
  (hors DECOUVERTE) : souscription si `mandatECDebloquable` (honoraires `honorairesECDuMois`
  affichés), résiliation si actif, compteur de déblocage sinon — décision
  `mandatExpertComptable` empilée au parapheur de direction (annulable).
- **`GardeFouCloture.tsx`** (nouveau) : REALISTE uniquement — au clic FIN DU MOIS avec des
  plis non signés (hors pièges), modale `role="dialog"` `aria-modal` listant chaque manquante
  et ses conséquences CHIFFRÉES PAR `consequencesSiManquante` (l'UI n'assemble aucun montant,
  R2) ; « Retourner au parapheur » (défaut, autoFocus, Échap) / « Clôturer quand même ».
  DECOUVERTE : sans objet (auto-signature) ; CAUCHEMAR : aucune modale (le badge est la seule
  alerte). Les décisions du panneau sont retenues puis rejouées à la confirmation.
- **Cockpit/store branchés** : `signaturesEnAttente`/`signerDeclaration` (buffer existant du
  store), helper de présentation `declarationsEnAttenteDeSignature` (vide dès que
  l'auto-signature est active) partagé badge/garde-fou ; `PanneauDecisions` : badge
  « N déclarations en attente » DANS le bouton FIN DU MOIS ; `Bannette` : prop `noteEC`
  (rapport.guichet.noteEC) rendue en courrier informatif tamponné Traité, hors badge des plis
  en souffrance et hors pool d'événements (R6).
- **Wizard volet 4** (`Etape4Statut`, `brouillon.periodiciteUrssaf`, défaut MENSUELLE) : radio
  MENSUELLE / TRIMESTRIELLE visible si le statut retenu est micro, avec les deux lignes
  d'arbitrage de la spec (§2.1) et la mention « modifiable en décembre » ; transmise à
  `nouvellePartie` uniquement pour un statut MICRO.
- **`FinDeRun`** : section « Relevé des obligations déclaratives » (CADRE 3) — tableau par
  type depuis `guichet.releve` (dues / à l'heure / tardives / taxées d'office), tampon VALIDÉ
  / EN RETARD / REDRESSÉ (le pire prime), renvoi codex « Permis d'entreprendre » réservé
  (`data-codex`, « fiche à venir » tant que P8 n'est pas livré).
- **Tests : 985 verts (+16, `tests/ui/guichet.test.tsx`)** — Tout signer → buffer complet aux
  pré-remplis + intégration réelle (vrai finDuMois : rapport.guichet.signees, buffer vidé),
  correction clampée à l'affichage (999 999 → préRempli, −25 → 0) + art. 1729, conséquences
  moteur au détail, garde-fou présent REALISTE (retour sans clôture / clôture assumée) —
  absent CAUCHEMAR — sans objet DECOUVERTE, lecture seule DECOUVERTE, badge FIN DU MOIS
  décrémenté à la signature, piège rendu avec indices + signé par Tout signer, note EC en
  bannette hors compteur, relevé FinDeRun (3 tampons), radio périodicité micro seulement +
  TRIMESTRIELLE transmise à nouvellePartie. Typecheck, audit-legal et build verts ; goldens
  intouchés (aucun fichier moteur modifié).
- **LIMITES.md** : section « UI Guichet réel (P5bis) » (clamp d'affichage dupliqué, badge
  comptant les pièges, indices sous `<details>`, lecture seule étendue au mandat/DAF, retrait
  de signature par re-signature uniquement).

### P5bis — Guichet réel : QA finale — 2026-07-10

- **Suite complète : 991 verts / 0 rouge** (75 fichiers) ; typecheck, audit-legal et build
  verts (4 portes). Aucun bug moteur détecté sur les livraisons P5bis — zéro correctif
  `src/engine` ; goldens T1-T18 intouchés.
- **Critère de sortie R-P « GUICHET RÉEL » vérifié** : nouveau
  `tests/integration/guichet.test.ts` (+6 tests), piloté UNIQUEMENT via
  `useGameStore.getState()` (seed 20260710, food-truck, MICRO, REALISTE, EMPIRE) —
  (a) 12 mois honnêtes ([Tout signer] chaque tour) : zéro sanction déclarative, cotisations
  micro exactes (`calcMicroSocial`, ACRE année 1) décaissées au jour limite légal, relevé
  100 % à l'heure (9 plis signés, 0 tardive, 0 taxation), légalité intacte à 100 ;
  (b) même run, parapheur ignoré tours 4-6 : pénalité forfaitaire R613-9 exacte
  (`penaliteDeclarationManquantePctPMSS × pass.mensuel` = 60,07 €) et légalité −3 à la
  clôture M, relance signable M+1 (statut MANQUANTE), taxation d'office M+2 sur la base
  R613-10 exacte (93 500 × 1/12 × 3 mois × 1,10 → 1 623,74 € de cotisations, type URSSAF —
  compteur d'assignation nourri), légalité −17 au total, puis la spirale existante prend le
  relais (principal décaissé par l'échéancier réel à M+3, majorations de retard déclaratif
  des retardataires régularisés) — et le run se rattrape (pas de game over) ;
  (c) DECOUVERTE : 12 mois sans aucune action → tout auto-signé, zéro pénalité possible,
  note EC pédagogique présente chaque mois actif (« En cas d'oubli… ») ;
  (d) déterminisme R6 : 2 runs même seed, signatures scriptées via le buffer
  `signerDeclaration` (1 tour sur 3 oublié) → états octet à octet, buffer vidé à chaque
  clôture ; (e) réconciliation tréso EXACTE et chaînée sur 18 mois sous signatures
  partielles (escalade complète traversée, aucun décaissement fantôme) ; (f) compat :
  sauvegarde sans champ `guichet` migrée au tour suivant — pli du tour courant généré et
  signé au montant exact, ZÉRO pénalité rétroactive, réconciliation exacte.
- **Point bloquant §7.3.9 vérifié** : `npx tsx scripts/simulate.ts` sur 5 parties REALISTE
  24 mois, food-truck (statut MICRO) puis conseil-b2b (SASU) — survie 100 %, aucune mort
  (a fortiori aucune radiation par déclarations non signées) : la politique
  `signerToutParapheur` des bots headless fait son travail. Sorties de sonde non conservées.
- **Couverture moteur : 97,22 % lignes / 100 % fonctions / 91,9 % branches**
  (`src/engine/`, guichet.ts 95,66 %, turnResolver 94,5 %) — seuil ≥ 90 % tenu (mesure
  @vitest/coverage-v8 à la volée, non ajouté aux deps).
- **R6/hygiène re-vérifiés** : zéro `Math.random`/`Date.now` dans `src/engine` + `src/data`
  (hors commentaires d'interdiction) ; fork `guichet-pieges` consommé en un point unique,
  gardé par `difficulte === 'CAUCHEMAR'` ; zéro TODO/FIXME/placeholder de contenu dans
  `src/` et `scripts/` ; audit-legal vert (aucun littéral légal hors `src/data/`).
- **LIMITES.md constaté cohérent** (aucun ajout nécessaire) : les 3 sections Guichet réel
  (données, moteur, UI) couvrent le hors-périmètre §10 de la spec et le seul `// APPROX`
  du module (`guichet.ts` — CA de référence CFE arrêté à la génération) y est documenté.

### Merges des lots worktree parallèles — 2026-07-10

Cinq lots développés en worktrees isolés pendant P5bis, mergés séquentiellement sur main
(portes re-passées après chaque merge, suite finale 1254/0, typecheck/audit-legal/build verts) :

- **P6 modules moteur acte V (fiscal-groupe)** : `engine/intl/{pillar2,fx,cbam,transferPricing,
  withholding}.ts` + `engine/finance/ipo.ts` — goldens **T19-T22 TELS QUELS** (+78 tests, 5
  propriétés fast-check) ; données retenues à la source par pays + exclusion de substance
  Pilier 2 (APPROX) dans countries2026, décote/conditions IPO dans growth2026. Renvoyé à
  l'intégration : tirage du contrôle PT, cours mensuels seedés, IIR/UTPR/QDMTT, coût de cotation.
- **P7 dialogues (auteur-events)** : `src/data/dialogues.ts` — 352 répliques (11 personas ×
  8 contextes), placeholders en liste fermée, zéro chiffre en dur (R2 testé par regex), +13 tests.
- **P7 couche IA (lead-dev)** : `src/ai/` — 6 providers (WebLLM Ministral-3B en import dynamique
  vérifié hors bundle principal, Groq/Gemini/OpenRouter :free/Ollama, rules seedé R6),
  orchestrateur (timeout 15 s, retry → fallback, T° ≤ 0,7), 11 personas Zod stricts, contrat R2
  `actions.ts` (clamps dans les bornes moteur ; expert-comptable/DAF sans champ numérique),
  +117 tests sans réseau. Reste à l'intégration UI : clés localStorage, jauge, branchement cockpit.
- **P8 amorce codex (auteur-events)** : `src/data/codex.ts` — 24 fiches « Permis d'entreprendre »
  (7 ids GUICHET-REEL §6), 61 refs `{ref:}` résolues contre les 3 fichiers de vérité (testé),
  13 quiz, sources officielles vérifiées en ligne, +19 tests. Reste : UI codex + « Le saviez-vous ? ».
- **P8 amorce événements acte V (auteur-events)** : 34 événements (pool 164), 12 imposés (OPA
  hostile, profit warning, Pilier 2, CBAM, AMF…), 4 flags signaux P6 + chocs de change/embargos
  par pays avec purge, tag `filialesEtrangeresRequises`, +38 tests. Seuil OPA 30 % volontairement
  non chiffré (R8) — à ajouter aux données au lot P6.

Conflits de merge résolus : LIMITES.md (unions), eventEngine.ts (deux paramètres optionnels
du tirage — `multPoidsParId` P5bis + `filialesEtrangeres` acte V, conservés tous deux).

### P6 — intégration acte V dans la boucle mensuelle (lead-dev) — 2026-07-10

- **Les 8 chantiers câblés** (turnResolver/state/acte, forks rng nommés `a5-*`, tout gué sur
  l'acte V — **garde-fou octet vérifié par sonde SHA-256** : runs actes I-II 24 mois et
  acte IV 12 tours identiques à l'octet avant/après, états ET rapports) :
  1. **Filiales étrangères** : `FilialeEtat.pays?` (défaut FR), décision `creerFilialeEtrangere`
     (capital + coût d'implantation `COUNTRIES_2026.coutImplantationFiliale` — nouveau champ
     APPROX — décaissés ; EBITDA initial = capital × 1,5 % × 100/indice du pays, croissance au
     rythme de la donnée pays) ; agrégats en EUR de référence, FLUX convertis chaque mois au
     cours seedé (`coursDevises`, marche `a5-fx` au pas de `FX_2026.volatiliteMensuelle`,
     bornée ±20 % design) × `facteurChocChange` ; `embargoActif` → CA/EBITDA du mois gelés
     (conso comprise), implantation refusée sous embargo.
  2. **Retenues à la source** : `remonterDividende` d'une filiale étrangère passe par
     `retenueSource` (taux conventionnel du pays, net encaissé, alerte butoir) ; crédit
     conventionnel cumulé (`creditsImpotConventionnels`) imputé sur `isN1` à la bascule,
     plancher 0, sans report. Intégration fiscale : périmètre restreint aux filiales FR
     (art. 223 A) — décision ET bascule.
  3. **Pilier 2** : à la bascule d'année, si `assujettiPilier2(caAnnuelConsolideApproche)` OU
     flag `CONTROLE_PILIER2` (consommé — contrôle blanc sous le seuil) : `topUpGroupe` sur
     juridictions réelles (mère FR = résultat + isN1 ; filiales = résultat + IS local au taux
     RÉDUIT du pays s'il existe, design assumé — la Pologne à 9 % rejoue le golden T20 en
     situation) ; top-up armé en échéance fiscale SOLDE_IS du tour suivant
     (`topUpPilier2Du`). QDMTT/IIR/UTPR non modélisés (LIMITES).
  4. **CBAM** : archétypes importateurs (table design atelier-laser/plombier → acier,
     greentech → aluminium), gué acte V + année ≥ donnée ; tonnes = fraction des coûts
     variables / prix de la tonne (design), coût annuel recalculé sur le cumul via `coutCBAM`
     (minimis, quotas), le mois paie le delta ; l'événement de fin des quotas gratuits fait
     tomber la part couverte de 0,5 (transition, APPROX) à la donnée (0).
  5. **Prix de transfert** : fees vers filiales ÉTRANGÈRES confrontés aux bornes « services »
     chaque mois (`ecartPleineConcurrence`), assiette cumulée par pays
     (`assiettePrixTransfert`) ; contrôle par flag `CONTROLE_PRIX_TRANSFERT` (immédiat) ou
     tirage annuel `a5-pt` à la bascule (0,2/an design, si documentation requise et écart > 0) ;
     redressement multi-pays : rappel au taux IS standard du pays + majoration A9, décaissé
     mère, assiette purgée ; contrôle blanc si aucun écart.
  6. **IPO** : décision `entrerEnBourse` (acte ≥ 4) — `eligibleIPO` (comptes certifiés DÉRIVÉS
     de l'historique des honoraires CAC payés, zéro champ d'état) puis `structurerIPO`
     (produit brut + frais en 2 lignes, Σ parts = 1, refus si flottant < minimum Euronext) ;
     état `bourse` (acte V immédiat), frais annuels de cotation au mois anniversaire (milieu
     de `coutAnnuelCotation`) ; `profitWarningExige` → décision `reponseProfitWarning`
     COMMUNIQUER (demande ×0,95 × 3 mois, légalité +2) / TAIRE (réputation −0,3, légalité −8),
     silence 2 mois = TAIRE forcé, flag classé si non cotée.
  7. **OPA hostile (boss)** : `GROWTH_2026.opa` AJOUTÉ ({ seuilControle: 0.30 — L. 433-3 CMF,
     primeOffre: [0.20, 0.40] APPROX marché}) ; flag `opaHostileEnCours` → offre sur le
     flottant (cotée, `NOM_PART_FLOTTANT` exporté d'ipo.ts) ou les parts INVESTISSEUR ; prime
     seedée `a5-opa-prime`, rafle mensuelle 15-35 % du gisement restant (`a5-opa`) dès le tour
     suivant ; défenses : `rachatActionsDefense` (au prix d'offre, clampé tréso/gisement,
     relution fondateur) et `chevalierBlanc` (réputation ≥ 4) ; abandon si le seuil devient
     inatteignable (le rachat peut tuer l'offre) ; seuil franchi → gameOver
     **`PERTE_CONTROLE_OPA`** (nouveau membre `CauseGameOver`, FinDeRun complété).
  8. **Acte V** (`sim/acte.ts`) : `acteCourant` → 1-5 (effectif ≥ 1000 OU
     `filialeEtrangerePresente` OU `bourse`), tirage d'événements avec `filialesEtrangeres`
     RÉEL (l'entrée LIMITES du lot événements est levée).
- **Tests : 1311 verts (+57, `tests/engine/sim/acte5.test.ts`)** — garde-fou actes I-IV (aucun
  champ acte V sur 12 mois, décisions inertes hors gué), jalons d'acte, filiales étrangères
  (création exacte, conversion au cours seedé borné, choc ×0,5 exact, embargo, croissance,
  refus), retenues (droit commun crédit plein, mère-fille butoir, imputation bascule, FR
  intact au libellé près), Pilier 2 (top-up 600 k€ = T20 en situation, échéance décaissée,
  TEI ≥ 15 % nul, sous seuil silencieux, contrôle blanc), CBAM (delta exact sur cumul, ×2 à
  la fin des quotas, saas jamais, atelier hors acte V jamais), PT (assiette exacte, bornes
  respectées, FR jamais, redressement 2 pays exact, contrôle blanc, tirage a5-pt déterministe
  20 seeds), IPO (2 refus, succès complet, flottant non conforme, cotation anniversaire),
  profit warning (4 branches), OPA (ouverture/prime bornée, rafle Σ=1, PERTE_CONTROLE_OPA,
  échec seuil inatteignable, chevalier 2 branches, rachat, non cotée 2 cas), scénario intégré
  12 tours (US → dividende+retenue+crédit → Pilier 2 bascule → contrôle PT → IPO → profit
  warning → OPA repoussée) avec réconciliation tréso EXACTE chaînée, zéro NaN/Infinity,
  déterminisme octet à octet 2 runs. Typecheck, audit-legal, build verts ; goldens T1-T22
  intouchés.
- **LIMITES.md** : section « Intégration acte V (P6) » (EUR de référence sans réévaluation du
  stock, rendement greenfield, TEI au taux réduit local, CBAM rétroactif au changement de
  part, assiette PT sans prescription, comptes certifiés dérivés, relution fondateur,
  `groupeRequis` toujours hors tirage — préexistant, rupture de seed à assumer plus tard).
- **Reste pour clore P6** : worker Comlink turnResolver + bench < 200 ms/tour en CI (les 12
  tours du scénario acte V se résolvent en ~5 ms aujourd'hui), UI acte V (carte du monde,
  dépêches AMF — da-ui), `/simulate` actes III-V.

### P6 — UI acte V (da-ui) — 2026-07-10

- **Onglet « Monde »** (`Cockpit.tsx`) : visible dès une filiale étrangère OU la cotation
  (prédicats moteur `filialeEtrangerePresente` / `etat.bourse`), quatrième onglet de la
  tablist accessible existante. Les 5 décisions acte V (`creerFilialeEtrangere`,
  `entrerEnBourse`, `reponseProfitWarning`, `rachatActionsDefense`, `chevalierBlanc`)
  s'empilent dans le parapheur de direction existant (récapitulatif, annulables) et partent
  fusionnées dans les `DecisionsMensuelles` à la clôture — l'UI ne calcule rien (R1/R2).
- **`CarteMonde.tsx`** : carte du monde en GRILLE DE VIGNETTES-PAYS stylées Cerfa (parti pris
  DA documenté — dégrade en liste sous 640 px), FR en tête (siège). Par pays : plaque code +
  nom, TEI local et retenue à la source conventionnelle lus dans `COUNTRIES_2026` (les taux
  que le turnResolver applique), cours du mois porté par l'état (fork `a5-fx`), CA converti
  via les fonctions PURES fx.ts + `facteurChocChange`, badges EMBARGO / CHOC DE CHANGE
  (`embargoActif`, moteur). Flux intragroupe (fees/dividendes) et retenue du dernier
  dividende : lignes et alertes du DERNIER RAPPORT reprises telles quelles, flèches vers la
  holding.
- **`CarteBourse.tsx`** : non cotée — conditions d'admission depuis `GROWTH_2026` + exercices
  certifiés dérivés de l'historique (même convention que le moteur), modale « Entrer en
  bourse » avec éligibilité `eligibleIPO` (moteur, motifs affichés) et PRÉVIZ `structurerIPO`
  sur COPIE `structuredClone` (pattern CapTableVue, non-mutation testée) ; cotée — flottant,
  frais annuels de cotation (fourchette de la donnée, mois anniversaire), valorisation
  indicative (fonctions moteur sur la consolidation du rapport), et décision de PROFIT
  WARNING (communiquer/taire, conséquences qualitatives miroirs des alertes moteur, délai de
  silence affiché). Rendue dans Monde dès qu'il existe, sinon dans Groupe (point d'entrée).
- **`BanniereOPA.tsx`** : bannière boss au-dessus des onglets pendant toute l'offre — jauge
  `role="meter"` des titres acquis contre `GROWTH_2026.opa.seuilControle`, prime de l'état,
  alertes OPA du rapport verbatim, défenses bornées (rachat au prix d'offre → décision,
  chevalier blanc gé sur la réputation minimale — le moteur re-vérifie).
- **`ReglementationMondiale.tsx`** : Pilier 2 (assujettissement via `assujettiPilier2` ×
  `caAnnuelConsolideApproche` moteur, seuil/TEI minimum de la donnée, `topUpPilier2Du` tel
  quel), CBAM (cumuls d'état + ligne du rapport), prix de transfert (bornes « services » de
  la donnée, obligation documentaire moteur, `assiettePrixTransfert` par pays, redressements
  en alertes verbatim).
- **`ImplantationEtrangere.tsx`** : fiche-pays complète depuis `COUNTRIES_2026` (coût
  d'implantation, indice salarial, croissance, risque, fiscalité), embargo bloquant
  (moteur), décision `creerFilialeEtrangere` — dans Monde, ou dans Groupe tant que l'onglet
  Monde n'existe pas (résout l'amorçage : la première filiale étrangère OUVRE l'onglet).
- **Tests : 1331 verts (+20, `tests/ui/acte5.test.tsx`)** — gating de l'onglet (absent acte
  IV, présent par filiale étrangère OU cotation), vignette pays (TEI/retenue/cours/CA
  converti recalculés dans le test par les mêmes fonctions moteur), badges embargo/choc,
  flux intragroupe du rapport tels quels, implantation (fiche DE depuis la donnée, décision
  émise, embargo désactivant, annulation), bourse (conditions de la donnée, préviz IPO fidèle
  à `structurerIPO` et SANS MUTATION — même référence + octet à octet —, décision
  `entrerEnBourse`, motif d'inéligibilité moteur, profit warning 2 réponses + annulation),
  OPA (jauge au seuil de la donnée, alertes verbatim, `rachatActionsDefense`,
  `chevalierBlanc` gé par la réputation), conformité mondiale (top-up/CBAM/assiette PT tels
  quels, états hors champ). Typecheck, audit-legal et build verts ; goldens intouchés (aucun
  fichier moteur modifié).
- **LIMITES.md** : section « UI acte V (P6) » — parti pris vignettes, miroir du facteur de
  conversion, libellés pivots dupliqués, valorisation IPO indicative (annualisation ×12
  d'affichage), constantes de design dupliquées (délai profit warning, réputation chevalier),
  placements Bourse/implantation, clamps d'affichage.
- Reste pour clore P6 (inchangé) : worker Comlink + bench < 200 ms/tour en CI, `/simulate`
  actes III-V.

### P6 — worker Comlink + bench R9 en CI (lead-dev) — 2026-07-10

- **`src/workers/turnWorker.ts` (nouveau)** : `resoudreTour` exposé via Comlink (dep déjà
  présente) — le worker n'a AUCUNE logique propre, il expose la MÊME fonction pure que le
  fallback (chemin de calcul UNIQUE, R5/R6) ; état/décisions/rapport traversent postMessage
  par clonage structuré (types 100 % JSON, contrainte déjà tenue par les saves). Vite le
  bundle en chunk séparé (`turnWorker-*.js`, ~337 kB : moteur + données hors thread UI).
- **`gameStore.finDuMois`** : passe par le worker quand `Worker` existe (navigateur),
  fallback STRICTEMENT synchrone sinon (jsdom, tsx headless, SSR — l'état est posé avant le
  retour de la promesse : les tests d'intégration existants passent SANS modification).
  Nouveau flag `clotureEnCours` (spinner « Clôture en cours… » + `aria-busy` sur le bouton
  FIN DU MOIS, ré-entrance ignorée pendant le calcul) ; échec du worker → repli synchrone
  définitif (fonction pure : même tour, même résultat) ; tour orphelin abandonné si la partie
  change pendant le calcul (accueil/chargement/import) ; les buffers de réponses/signatures ne
  sont plus vidés en bloc mais purgés des seules entrées CONSOMMÉES (une saisie arrivée
  pendant le calcul asynchrone survit à la clôture).
- **`scripts/bench.ts` + script npm `bench`** : empire acte V monté par de vrais tours
  (8 filiales étrangères — les 9 pays hors FR —, IPO réelle, 1 200 ETP en pools R9,
  trésorerie de bench, historique CAC injecté aux conventions des tests d'intégration),
  60 clôtures mesurées une à une avec fees + dividende tournants (retenues, PT, change à
  chaque tour) ; sortie médiane/p95/max, **exit 1 si médiane ≥ 200 ms/tour**. Mesuré :
  **médiane 1,80 ms/tour, p95 3,37 ms, max 4,22 ms** — marge ×110 sur le budget R9.
- **CI** : job `bench` ajouté à `ci.yml` (porte de la definition of done), `deploy` gué sur
  `[check, bench]`.
- **Tests : 1332 verts (+1, `tests/scripts/bench.test.ts`)** — fumée du bench (montage
  valide, 60 tours, aucune borne de durée : le runner de tests n'est pas un banc de mesure)
  qui met aussi `scripts/bench.ts` sous `tsc --noEmit`. Typecheck, audit-legal, build verts ;
  goldens T1-T22 intouchés (aucun fichier moteur modifié).
- **LIMITES.md** : section « Worker de clôture & bench R9 (P6) » (chemin unique, repli
  définitif, ré-entrance ignorée, conventions de montage du bench, porte sur la seule médiane).

### P6 — revue acte V : 2 findings MAJEURS corrigés (lead-dev) — 2026-07-10

- **Exploit IPO fermé (R2 — espace d'actions borné par le moteur)** : `entrerEnBourse.montantLeve`
  n'avait aucune borne haute — un montant arbitraire (voire une valorisation pré-IPO nulle)
  donnait un flottant ≈ 100 % « conforme » Euronext et créditait la trésorerie sans limite
  (score V1 assis sur la tréso : partie cassable en un clic). Correctif moteur :
  `DILUTION_IPO_MAX` (0,49) exporté d'`equity.ts`, nouveau `montantLeveMaxIPO` pur dans
  `ipo.ts` (m ≤ valoIntro × d/(1−d), mêmes conventions de décote que `structurerIPO`), clamp
  dans le turnResolver avec alerte « Placement réduit » ; plaçable < ticket minimal ⇒ refus.
  Même trou fermé côté `leveeDeFonds` : le stade IPO (ticket [10 M€, +∞) via
  `stadePourMontant`) est refusé au guichet privé avec renvoi vers `entrerEnBourse` —
  [10-50 M€] reste servi par SERIE_BC comme avant (aucun run existant touché).
- **Double peine fiscale des fees étrangers supprimée** : la boucle du contrôle annuel
  `a4-fees-controle` réintégrait AUSSI les filiales étrangères (rappel à l'IS FRANÇAIS +
  gonflement de leur IS LOCAL à la même bascule + redressement PT sur l'assiette cumulée :
  2 à 3 sanctions sur le même euro). Filtre `pays === FR` dans la boucle, APRÈS le tirage
  (fork nommé consommé une fois par bascule : R6 intact, actes I-IV identiques à l'octet —
  aucune filiale étrangère n'y existe). Canal unique des fees étrangers : le contrôle PT.
- **`scripts/bench.ts` recalibré** : le montage de l'empire exploitait précisément le bug
  IPO (introduction à valorisation nulle, flottant 100 %) — `caN1PreIPO` 50 M€ +
  `montantIPO` 60 M€ pour un flottant ≈ 28 % dans [min Euronext, 0,49] ; médiane inchangée.
- **Tests : 1336 verts (+4, `tests/engine/sim/acte5.test.ts` → 61)** — montant délirant
  10 Md€ ⇒ clamp exact à `DILUTION_IPO_MAX` et fondateur > 50 % ; EBITDA ≤ 0 ⇒ refus
  « ne peut absorber » sans flux ; `leveeDeFonds` 100 M€ refusée / 50 M€ (borne SERIE_BC)
  passée ; contrôle fees seed 77 avec filiale US surfacturée ⇒ aucune réintégration AAG,
  IS local sur résultat non gonflé, assiette PT toujours nourrie. Fixture `partiePreIPO`
  recalibrée (EBITDA filiale 700 k€/mois : les 50 M€ du test nominal passent sans clamp).
  Typecheck, audit-legal verts ; goldens T1-T22 intouchés.
- **LIMITES.md** : section « Intégration acte V » enrichie (profondeur de marché IPO,
  exclusion du stade IPO des levées privées, préviz UI non clampée, exclusion des filiales
  étrangères du contrôle AAG + nuance du tirage blanc via `risqueRedressementFees`).

### P6 — intégration acte V + QA finale — 2026-07-10

- **Suite complète : 1354 verts / 0 rouge** (97 fichiers) ; typecheck, audit-legal, build et
  bench verts. Aucun bug moteur détecté sur les livraisons P6 — zéro correctif `src/engine` ;
  goldens T1-T22 intouchés.
- **Critère de sortie « ACTE V JOUABLE » vérifié** : nouveau
  `tests/integration/acte5.test.ts` (+18 tests), piloté UNIQUEMENT via
  `useGameStore.getState()` — partie EMPIRE (saas-b2b, seed 20260712) montée à l'acte III
  (60 ETP en pools) puis acte IV (`creerHolding` + filiale FR de convention) et hissée en
  acte V par `creerFilialeEtrangere` (US : dotation 10 M€ + implantation décaissées à l'euro,
  acte 5 constaté), 18 clôtures sur DEUX bascules d'année : dividende étranger (retenue US
  5 % exacte, net encaissé, crédit conventionnel 5 000 € exact) → bascule 2026→2027 (crédit
  imputé sur un IS vérifié à l'euro via exercice bénéficiaire forcé, Pilier 2 ABSENT sous le
  seuil — champ et alerte) → filiale PL + IPO refusée (ticket minimal) puis réalisée (70 M€
  bruts encaissés SANS clamp, frais au milieu de fourchette, flottant ≈ 39 % conforme
  Euronext, Σ des parts = 1) → profit warning COMMUNIQUER (flag consommé, demande refroidie)
  → OPA hostile boss (prime bornée, rafle au tour suivant, défense par rachat d'actions
  décaissé + relution du fondateur PUIS chevalier blanc → offre REPOUSSÉE, la partie SURVIT)
  → bascule 2027→2028 assujettie Pilier 2 (top-up 600 000 € = golden T20 en situation,
  décaissé au tour suivant en échéance fiscale). Réconciliation tréso EXACTE et chaînée sur
  les 18 tours (aucun patch de trésorerie de la mère), zéro NaN/Infinity (état + rapports),
  déterminisme octet à octet (2 runs, R6 à travers le store). En marge : OPA SANS défense →
  `PERTE_CONTROLE_OPA` et écran FIN à la bonne cause (distincte de PERTE_CONTROLE_FONDS) ;
  sauvegarde P5bis (aucun champ acte V) migrée proprement par `importerJSON` (état octet à
  octet au chargement, un tour rejoué sans champ fantôme ni pénalité, décision acte V hors
  gué inerte sur la partie migrée).
- **Bench R9 relancé** : médiane **1,43 ms/tour**, p95 3,50 ms, max 4,22 ms (60 clôtures,
  8 filiales étrangères, cotée, 1 200 ETP) — marge ×140 sur le budget < 200 ms/tour.
- **Couverture moteur : 97,34 % lignes / 100 % fonctions / 92,58 % branches** (`src/engine/`,
  mesure @vitest/coverage-v8 à la volée, non ajoutée aux deps) — seuil ≥ 90 % tenu.
- **R6/hygiène re-vérifiés** : zéro `Math.random`/`Date.now` dans `src/engine` + `src/data` +
  `src/workers` (hors commentaire d'interdiction de rng.ts) ; les 4 forks `a5-*` (fx, pt,
  opa-prime, opa) tous gués sur l'acte V (filiale étrangère présente / assiette PT non vide
  en court-circuit / flags d'événements acte V) ; zéro TODO/FIXME/placeholder de contenu
  dans `src/` et `scripts/`.
- **LIMITES.md** : périmètre du test « ACTE V JOUABLE » ajouté à la section « Intégration
  acte V » (matelas de trésorerie de test, filiale FR de convention, exercices forcés VIA
  L'ÉTAT, réputation reposée avant le chevalier blanc).

### P7 — couche IA branchée dans le jeu : bornes, sessions, réglages, saviez-vous, EC narratif (lead-dev) — 2026-07-10

- **Bornes moteur des 4 négociations manquantes** (`src/engine/nego/bornes.ts`, pur R5, R2 —
  types structurellement identiques aux contrats des personas src/ai, dépendance à sens
  unique ai → engine) : `bornesPret` (même mécanique qu'`evaluerDemandePret` — ratio
  prudentiel exporté de loans.ts + contrainte d'apport légale ; fourchette de taux LÉGALE
  dont le plancher remonte avec un score de légalité dégradé ; durée 12-84 mois design ;
  guichet fermé si prêt bancaire en cours), `bornesFournisseur` (remise saturante 2-10 %
  selon volume, délai plafonné LME — donnée), `bornesClientGC` (remise décroissante avec la
  réputation, délai au plafond légal, volume 20 % du segment B2B, pénalités de retard légales
  rappelées), `bornesInterview` (±0,5 étoile, resserrée aux bords de l'échelle 0-5). Chaque
  fonction a son adaptateur `…DepuisEtat` aux conventions du turnResolver.
- **4 décisions whitelistées re-clampées par le turnResolver** (R2 — le clamp d'actions.ts est
  une politesse, celui du moteur fait foi) : `demandePret.tauxAnnuel` (négocié, clampé dans la
  fourchette légale, absent = milieu historique — aucun run existant touché),
  `accordFournisseur` (COUT_MULT 12 mois, remplacement — jamais d'empilement),
  `contratGrandCompte` (DEMANDE_MULT 12 mois, bonus 15 % rogné par la remise, refusé sans
  segment B2B), `reponseInterview` (réputation bornée [0, 5]).
- **Sessions de négociation** (`src/ai/negociation.ts` + store) : `ouvrirNegociation(contexte)`
  / `repondreNegociation` / `fermerNegociation` — session 100 % JSON (sérialisable), seedée
  R6 (fork nommé `nego:<type>:m<mois>:n<ordinal>` de la graine de partie), 6 échanges max
  (ouverture comprise), bornes figées à l'ouverture, issue = `Partial<DecisionsMensuelles>`
  clampée (demandePret, propositionNAO, leveeDeFonds, accordFournisseur, contratGrandCompte,
  reponseInterview) prête pour le parapheur ; la clôture du mois referme la session.
  6 types : PRET (banquier), NAO (delegue-syndical — bornes de `naoEnCours`, refus net sans
  NAO ouverte), TERM_SHEET (vc — stade privé via `stadePourMontant`, IPO renvoyée à
  `entrerEnBourse`), FOURNISSEUR, GRAND_COMPTE, INTERVIEW (journaliste, delta dérivé de la
  tonalité).
- **Réglages IA** (`src/ai/reglages.ts`) : provider choisi + clés API dans localStorage
  UNIQUEMENT (`kbis:ia:reglages`, R4) — jamais dans l'état ni les saves (testé par
  sérialisation + grep) ; WebLLM/Ollama candidats sur opt-in explicite ; sans réglages ⇒
  « rules », zéro réseau (défaut des tests). Jauge `ia: { providerActif, enFallback }`
  exposée par le store, orchestrateur au niveau module (jamais dans l'état Zustand).
- **« Le saviez-vous ? » consommé** (`src/engine/sim/saviezVous.ts`, choix documenté : détection
  DANS le turnResolver, dérivée de l'état avant/après + rapport, zéro RNG) : les 40
  déclencheurs data couverts (39 détectables, `PREMIER_EXPORT_UE` en attente du branchement
  OSS — LIMITES) ; `rapport.saviezVous?: string` (id de carte) + mémoire persistée
  `etat.saviezVousVus` ; une carte max/mois, jamais deux fois la même, compat sauvegardes
  sans le champ. Libellés partagés (`LIBELLE_HONORAIRES_CAC`, `ID_EFFET_GREVE_NAO`) déplacés
  dans le module de détection (le turnResolver les importe — un seul point de vérité).
- **Expert-comptable narratif** (`src/ai/narration.ts` + store) : quand le rapport porte une
  note EC moteur (DECOUVERTE, mandat, DAF), le persona la met en voix — schéma sans champ
  numérique (R2), montants MOTEUR injectés dans les placeholders fermés de dialogues.ts,
  formatés à l'affichage ; `noteECNarrative` = couche de présentation du store, jamais
  persistée (R6).
- **Tests : 1418 verts (+44)** — bornes (12 : mécanique d'octroi partagée, fourchette légale,
  plancher par score, LME depuis la donnée, monotonie volume, échelle réputation), décisions
  re-clampées (8 : remise 0,99 → borne, remplacement d'effet, DEMANDE_MULT exact, réputation
  aux deux bords, taux d'usure → plafond légal, milieu historique), saviez-vous (7 : première
  TVA, pénalité déclarative en suivant, unicité 12 mois, persistance par sauvegarde,
  déterminisme octet à octet, compat sans champ, coexistence avec leSaviezVous), sessions
  store (8 : déterminisme R6 2 runs, issue jouable à finDuMois taux compris, 6 échanges épuisés,
  clamp d'un provider MENTEUR hors bornes, NAO clampée + refus sans NAO, term sheet dans la
  fourchette, jauge rules, session JSON round-trip), réglages (4 : round-trip storage injecté,
  défauts sur contenu malformé, candidats par clé, opt-in webllm/ollama, ordre, AUCUNE clé
  dans état/export/session — grep), narration (5 : placeholders, gate null, déterminisme,
  DECOUVERTE via store, REALISTE silencieux). Goldens T1-T22 intouchés, zéro test existant
  modifié.
- **Portes** : `npm test` 1418/1418 ✓, typecheck ✓, audit-legal ✓, build ✓, bench R9
  **médiane 1,31 ms/tour** (p95 2,39 ms — la détection saviez-vous coûte ~0) ✓. Bundle
  principal 1,0 → 1,2 Mo (zod + personas + orchestrateur) ; `@mlc-ai/web-llm` reste un chunk
  paresseux (5,7 Mo, opt-in), dialogues paresseux (53 ko) — code-split global en P8.
- **LIMITES.md** : section « Couche IA branchée (P7) » (conventions des bornes, accords sans
  effet de trésorerie, rattrapage des cartes sur vieilles saves, export UE indétectable,
  narration non persistée, opt-in providers, poids du bundle).

### P7 — UI couche IA & pédagogie (da-ui) — 2026-07-10

- **`SalleNegociation.tsx`** (nouveau, cockpit) : modale courrier interactif branchée sur la
  session du store (`negociation`, `repondreNegociation`, `fermerNegociation`) — papier à
  en-tête du persona (libellés de présentation locaux, `dialogues.ts` reste paresseux), fil
  des échanges (bulles JOUEUR/PERSONA), compteur d'échanges restants, formulaire de réponse
  BORNÉ par les bornes moteur figées de la session (prêt : montant/durée + fourchette de taux
  affichée ; NAO : augmentation/prime ; term sheet : pré-money seule, ticket figé —
  documenté ; fournisseur : remise/délai ; interview et grand compte : texte libre), issue
  tamponnée « ACCORDÉ » / « SUR LA TABLE » (`ligneIssue` exporté) et bouton « Signer au
  parapheur » → l'issue (déjà clampée, re-clampée par le moteur, R2) rejoint le parapheur de
  direction du Cockpit. `role="dialog"`, `aria-modal`, Échap, autoFocus, jauge IA en pied.
- **4 points d'entrée « Négocier »** : `PanneauDecisions` (« Négocier avec le banquier »,
  prêt BANCAIRE, montant/durée du formulaire en ouverture), `DialogueNAO` (« Négocier avec le
  délégué », curseurs courants en ouverture), `CapTableVue`/ModaleLevee (« Négocier avec le
  fonds », stades privés — masqué sur un ticket d'IPO), `Bannette` (« Accorder une interview
  (négocier) » sur 4 plis de presse — liste de design, sujet = objet du pli). Ouverture via
  `ouvrirNegociation` du store, refus moteur logués jamais fatals ; `DecisionsDirection`
  étendu (`demandePret`, `accordFournisseur`, `contratGrandCompte`, `reponseInterview`) avec
  lignes de parapheur dédiées.
- **`JaugeIA.tsx`** (composant pur) : « IA : WebLLM (IA locale) / Groq / … / hors-ligne
  (règles) » + « le conseiller est en congé, l'administration répond par formulaire » quand
  rules/fallback — au pied du cockpit et de la salle, jamais bloquant.
- **`ReglagesIA.tsx`** (modale, accueil) : radio des 6 providers (rules par défaut), clés API
  en champ password avec avertissement « stockées sur votre appareil uniquement » —
  localStorage seul via `sauverReglagesIA` (R4) —, URL Ollama, « Tester la disponibilité »
  (`isAvailable()` du provider choisi), préchargement WebLLM OPT-IN avec barre de progression
  `role="progressbar"` branchée sur le callback `onProgression` du provider.
- **Pédagogie** : `CarteSaviezVous.tsx` rendue en bannette quand `rapport.saviezVous` est posé
  (style surligneur distinct des courriers, texte data sans chiffre — R2) avec renvoi vers la
  fiche codex liée ; `Codex.tsx` « Permis d'entreprendre » (modale accueil ET cockpit — bouton
  au BandeauKPI — ET FinDeRun) : 24 fiches groupées par acte, corps rendu par
  `rendreTexteCodex` (les `{ref:}` deviennent les VRAIS montants des fichiers de vérité, R1),
  sources officielles en liens, quiz jouable (feedback immédiat REÇU/AJOURNÉ, explication,
  score de session non persisté) ; liens du relevé des obligations de FinDeRun branchés sur
  les fiches (fini « fiche à venir » — l'assertion du test guichet mise à jour en conséquence).
- **Tests : 1433 verts (+15, `tests/ui/p7.test.tsx`)** — prêt de bout en bout (salle ouverte
  depuis le panneau, réplique du persona, issue tamponnée ACCORDÉ, signature → parapheur,
  FIN DU MOIS → prêt réel au taux dans la fourchette LÉGALE), déterminisme R6 à travers l'UI
  (2 montages même seed ⇒ mêmes répliques/issue), NAO (issue clampée dans `naoEnCours.bornes`,
  parapheur), levée (session TERM_SHEET, pré-money dans la fourchette figée), interview
  (delta borné par `bornesInterviewDepuisEtat`, parapheur), jauge (défaut + après négociation,
  rules), réglages (password + localStorage, clé JAMAIS dans l'état/export — grep, test rules
  disponible, barre absente sans téléchargement, bouton préchargement WebLLM), saviez-vous
  (carte rendue avec le texte data, renvoi → fiche CA3 avec taux TVA résolu, zéro `{ref:`),
  codex (liste par actes, 24 fiches, montants résolus, quiz AJOURNÉ/REÇU + verrouillage +
  score 1/2, lien FinDeRun → fiche). Typecheck, audit-legal, build verts ; goldens T1-T22
  intouchés ; chunks web-llm (6,0 Mo) et dialogues (54 ko) toujours paresseux, bundle
  principal 1,30 Mo.
- **LIMITES.md** : section « UI couche IA & pédagogie (P7) » (en-têtes dupliqués, clamps
  d'affichage, ticket figé, liste des plis d'interview, réglages à effet différé, test de
  disponibilité sans inférence, focus des modales, quiz non persisté, jauge au repos).

### P7 + DA — QA finale — 2026-07-10

- **Suite complète : 1442 verts / 0 rouge** (106 fichiers) ; typecheck, audit-legal, build et
  bench verts (5 portes — bench R9 : médiane 1,27 ms/tour, p95 2,42 ms, max 3,22 ms). Aucun
  bug moteur détecté sur les livraisons P7 — zéro correctif `src/engine` ; goldens T1-T22
  intouchés, zéro test existant modifié.
- **Critère de sortie « COUCHE IA BRANCHÉE » vérifié** : nouveau
  `tests/integration/p7.test.ts` (+9 tests), piloté UNIQUEMENT via `useGameStore.getState()`,
  RÉSEAU COUPÉ pour tout le fichier (fetch global remplacé par un stub qui jette — la suite
  passe intégralement sans une seule sortie réseau) — (a) partie REALISTE montée à l'acte III
  (60 ETP, climat 55) : NAO ouverte par le MOTEUR à la première clôture, négociation COMPLÈTE
  avec le délégué syndical en fallback rules (jauge « rules » sans fallback, zéro fetch),
  demande extravagante (50 %, 50 000 €) → issue clampée EXACTEMENT aux bornes hautes de
  `naoEnCours.bornes`, signée au parapheur (fusion dans les décisions de finDuMois) → la
  clôture APPLIQUE (accord franc, pools augmentés ×(1+augmentationMax) à l'epsilon, prime
  primeMax × 60 ETP décaissée, naoAnneeFaite posée, zéro grève), réconciliation tréso exacte
  et chaînée ; (b) déterminisme R6 : deux runs du scénario complet identiques OCTET À OCTET
  (session, issue, rapports, état final) ; (c) « Le saviez-vous ? » à travers le store : la
  première CA3 pose `sv/premiere-tva` au rapport du tour 1, jamais deux fois sur 12 mois,
  mémoire `saviezVousVus` = séquence exacte ; (d) réglages IA (R4) : clé Groq dans un
  localStorage factice + réseau coupé → Groq tenté puis bascule rules (enFallback true), la
  partie continue — et la clé n'apparaît NI dans `exporterJSON()`, NI dans la session
  sérialisée, NI dans le store entier (elle ne vit que dans le stockage local).
- **Couverture moteur : 97,43 % lignes / 100 % fonctions / 92,7 % branches** (`src/engine/`,
  mesure @vitest/coverage-v8 à la volée, non ajoutée aux deps) — seuil ≥ 90 % tenu ; les
  nouveaux modules P7 `nego/bornes.ts` et `sim/saviezVous.ts` sont à 100 % de lignes.
- **R6/hygiène re-vérifiés** : zéro `Math.random`/`Date.now` dans `src/engine`, `src/data`,
  `src/ai` et `src/workers` (hors commentaires d'interdiction) ; `localStorage` JAMAIS lu
  dans `src/engine` (grep — les réglages IA vivent dans src/ai/reglages, injectables) ; zéro
  TODO/FIXME/placeholder dans `src/` et `scripts/` ; audit-legal vert. Accessibilité des
  modales P7 : `SalleNegociation`, `ReglagesIA` et `Codex` portent `role="dialog"` +
  `aria-modal` — assertions présentes dans `tests/ui/p7.test.tsx`.
- **Lot DA parallèle : aucun delta livré** (résumé nul) — rien à vérifier au-delà des passes
  déjà consignées ([0.8.1]).
- **LIMITES.md** : périmètre du test d'intégration P7 ajouté à la section « Couche IA
  branchée » (matelas de trésorerie, climat et régime TVA patchés VIA L'ÉTAT, stubs
  réseau/stockage) — aucun nouvel APPROX moteur.

### P8 — achievements + tutoriel (lead-dev) — 2026-07-10

- **Achievements — `src/data/achievements.ts` (nouveau)** : **33 succès réels** (≥ 25 exigés),
  ids stables kebab-case, descriptions pince-sans-rire SANS chiffre légal (R2, testé), 3
  secrets (`taxe-doffice`, `forteresse`, `raye-de-la-carte`) ; les 5 ids RÉSERVÉS de
  GUICHET-REEL §5.4 présents tels quels (`premier-cerfa`, `annee-blanche`, `taxe-doffice`,
  `larnaque-ne-prend-pas`, `mandat-de-confiance`) ; conditions TYPÉES (union fermée
  `ConditionAchievement`, couverture 1:1 testée) ; paramètres de design exportés
  (`ACHIEVEMENTS_DESIGN` : 5 pièges, 12 mois de mandat, climat 90) + `DUREE_SPRINT_MOIS` (60)
  déplacé ici comme POINT DE VÉRITÉ unique (le store l'importe, sa constante locale supprimée).
- **Détection — `src/engine/sim/achievements.ts` (nouveau, patron saviezVous)** : prédicats
  PURS dérivés de (avant, après, rapport), ZÉRO RNG (R6), Record exhaustif par typage ;
  seuils 11/50 via `seuilEffectif` (R1), 9 pays dérivés de `COUNTRIES_2026`, année blanche
  alignée sur `GUICHET_DESIGN.moisSansManquementPourMandat` (§5.3/§5.4 liés par design) ;
  héberge les libellés partagés `LIBELLE_REDRESSEMENT_URSSAF` (importé par eventEngine) et
  `LIBELLE_TOP_UP_PILIER2` (importé par turnResolver) — dépendance à sens unique ;
  `achievementsDuMois(entrees, dejaDebloques)` retourne TOUS les nouveaux du mois, ordre du
  fichier de données. Moteur : compteur optionnel `mandatEC.moisConsecutifsActifs` incrémenté
  à chaque clôture sous mandat (turnResolver — compat sauvegardes) ; champ
  `rapport.achievements?: string[]` posé par le STORE, jamais par le moteur, absent de
  l'historique persisté.
- **Méta-progression — `src/store/meta.ts` (nouveau)** : `MetaProfil` (succès + tutorielFait)
  persisté IndexedDB clé `kbis:meta` (idb-keyval, HORS EtatPartie et hors slots), chargement
  tolérant (corrompu → défauts, patron reglages IA), `fusionnerMetaProfil` (union des succès,
  OR tutoriel — jamais perdu, jamais re-débloqué) ; l'enveloppe d'export JSON embarque
  `metaProfil?` (optionnel — exports antérieurs valides), `deserialiserEnveloppe` ajouté à
  saves.ts ; gameStore : `initialiserMetaProfil()` (idempotent, attendu par finDuMois AVANT
  la détection), déblocage à la clôture → `rapport.achievements` + méta persistée, import =
  fusion + persistance, `quitterVersAccueil` préserve la méta.
- **Tutoriel — `src/data/tutoriel.ts` (nouveau)** : séquence typée de **9 étapes** (union
  fermée de déclencheurs, tous les imposés servis : PHASE0_VOLET_1, PREMIER_TOUR,
  PREMIERE_BANNETTE, PREMIER_PARAPHEUR, PREMIERE_ECHEANCE_URSSAF, PREMIERE_FIN_DE_MOIS,
  PREMIER_RAPPORT, PREMIER_EVENEMENT, PREMIER_SAVIEZ_VOUS), ancres UI SYMBOLIQUES
  (`CibleTutoriel` — mapping composant = lot da-ui), textes courts au tutoiement, renvois
  codex par codexId (R-P, existence testée). Store : `tutorielIndex`/`tutorielEtapeAffichee`
  (session, jamais persistés par étape) + dérivations PURES exportées `tutorielActif` /
  `etapeTutorielCourante` ; avancement en « SAUT AVANT » (`signalerTutoriel` — un déclencheur
  tardif saute les étapes dépassées, jamais de recul, l'étape affichée prime sur un signal
  concurrent) ; auto-signaux store : PREMIER_TOUR (nouvellePartie), PREMIER_RAPPORT /
  PREMIER_EVENEMENT / PREMIER_SAVIEZ_VOUS (post-clôture) — le reste vient de l'UI ; JAMAIS
  hors DECOUVERTE (phase 0 comprise via écran CREATION) ; `passerTutoriel` = skip DÉFINITIF
  persisté ; dernière étape refermée = tutoriel fait. `mandatECDebloquable` : vérifié —
  `GUICHET_DESIGN.moisSansManquementPourMandatSiAnneeBlanche` (6) référencé, câblage du
  raccourci vers la méta reporté (LIMITES.md).
- **Tests : 1498 verts / 0 rouge (+56, 111 fichiers)** ; typecheck, audit-legal, build verts.
  Nouveaux : `tests/data/achievements.test.ts` (9 — comptage, ids réservés, 1:1, R2),
  `tests/data/tutoriel.test.ts` (7 — imposés, tutoiement, codex, R2),
  `tests/engine/sim/achievements.test.ts` (21 — conditions unitaires sur états FORGÉS des 5
  actes + fins de run, filtre « jamais re-débloqué », plusieurs succès le même mois, pureté
  entrées gelées), `tests/store/meta.test.ts` (9 — primitives idb, méta entre 2
  nouvellePartie, redémarrage simulé, export/import avec fusion, export antérieur sans méta),
  `tests/store/tutoriel.test.ts` (10 — activation phase 0/DECOUVERTE, jamais en
  REALISTE/CAUCHEMAR, saut avant, étape non écrasée, auto-signal post-clôture, séquence
  complète → tutorielFait, skip définitif persisté, retour phase 0). **4 tests d'intégration
  existants ajustés d'une ligne** (acte3/4/5/p7 : `await clear()` en tête de driver — deux
  runs « identiques » partent du même profil méta, sans quoi le second ne re-débloque pas les
  succès du rapport ; déterminisme R6 re-vérifié octet à octet). Goldens T1-T22 intouchés.
- **LIMITES.md** : section « Achievements & tutoriel (P8) ».

### P8 — UI succès + tutoriel (da-ui) + pass DA focal — 2026-07-10 (constaté par la QA)

- **`CoachTutoriel.tsx`** (nouveau) : bulle « papier » non bloquante (zéro overlay,
  `role="status"`, focusable) ancrée sur `[data-tutoriel="<CibleTutoriel>"]` — position fixe
  sous/au-dessus de la cible, repli bas d'écran si cible absente, recalage scroll/resize,
  `scrollIntoView` doux coupé en reduced-motion — compteur x/9, « Compris », « Passer le
  tutoriel » (confirmation en deux temps → `passerTutoriel`, définitif persisté), lien codex
  quand l'étape en porte. Montée dans App : suit le joueur en phase 0 et au cockpit.
- **Signaux tutoriel câblés** : `AssistantCreation` (PHASE0_VOLET_1 au volet 1), effet de
  montage du `Cockpit` (PREMIERE_BANNETTE, PREMIER_PARAPHEUR si plis affichés,
  PREMIERE_ECHEANCE_URSSAF, PREMIERE_FIN_DE_MOIS, et rattrapages PREMIER_RAPPORT /
  PREMIER_EVENEMENT / PREMIER_SAVIEZ_VOUS) — la note LIMITES « auto-signaux partiels » est
  corrigée en conséquence.
- **Succès à l'écran** : `ToastsSucces.tsx` (déblocages du rapport publié),
  `VitrineSucces.tsx` (vitrine 33 succès, secrets masqués tant que non débloqués),
  `succes.ts` (helpers de présentation) ; `tests/ui/p8.test.tsx`.
- **Pass DA focal (lot DA parallèle)** : cadres secondaires du cockpit repliables à pastilles
  (Rapport, Échéancier, Relevé tréso ; PolitiquesDelegation ; ConsolidationVue), onglets non
  actifs reculés, bannières procédure/OPA gardent le rouge (crises réelles) — 1 échec
  transitoire `acte5.test.tsx` corrigé CÔTÉ COMPOSANT (la Carte repliable garde son enveloppe
  `<section>`), aucune assertion de test modifiée.

### P8 — QA finale — 2026-07-10

- **Suite complète : 1519 verts / 0 rouge** (113 fichiers) ; 6 portes vertes : `npm test`,
  `typecheck`, `audit-legal`, `build`, `verifier-dist` (entrée 234 kB gzip, budget 400 tenu),
  `bench` (médiane **0,78 ms/tour**, p95 1,69 ms, max 2,38 ms — marge ×250 sur R9). Aucun bug
  moteur détecté — zéro correctif `src/engine` ; goldens T1-T22 intouchés, zéro test existant
  modifié.
- **Critère de sortie « MÉTA-PROGRESSION & TUTORIEL » vérifié** : nouveau
  `tests/integration/p8.test.ts` (+5 tests), piloté UNIQUEMENT via `useGameStore.getState()`
  sur une run DECOUVERTE réelle (food-truck MICRO, seed 20260710, EC virtuel au parapheur) —
  (a) tutoriel sur les VRAIS déclencheurs : PREMIER_TOUR auto à la création, 4 signaux UI,
  auto-signaux post-clôture (rapport T1, événement au tour exact du premier tirage, codex sur
  une carte saviez-vous), ordre strictement AVANT, dernière étape refermée ⇒ `tutorielFait`
  persisté, plus aucune étape ensuite ; (b) `premier-cerfa` débloqué au tour EXACT de la
  première signature à l'heure (pas avant), `premier-euro` au tour 1, méta persistée
  (IndexedDB `kbis:meta`), ids tous connus du fichier de données ; l'état de partie ne porte
  AUCUNE trace de méta (ni `metaProfil`, ni `tutorielFait`, ni `achievements` — l'historique
  persisté non plus) ; (c) méta entre 2 runs : succès conservé, JAMAIS re-débloqué (la run 2
  signe et compte « à l'heure » sans re-déblocage), tutoriel non rejoué, redémarrage simulé
  (store remis à zéro → `initialiserMetaProfil` recharge tout) ; (d) export/import JSON :
  l'enveloppe porte la méta (l'état embarqué non), l'import FUSIONNE (union des succès —
  le profil local ne perd rien —, OR du tutoriel) et persiste, la partie importée continue
  réconciliée sans re-débloquer ; (e) déterminisme R6 : 2 runs même seed + même méta octet à
  octet (rapports et `rapport.achievements` compris) ET méta déjà PLEINE ⇒ état final
  IDENTIQUE au profil vierge — preuve comportementale que la détection est en lecture seule
  (zéro RNG consommé) ; (f) réconciliation tréso EXACTE et chaînée sur les 12 tours.
- **Couverture moteur : 97,47 % lignes / 100 % fonctions / 92,89 % branches** (`src/engine/`,
  @vitest/coverage-v8 à la volée via `npm i --no-save`, package.json/lock INTACTS) — seuil
  ≥ 90 % tenu.
- **Hygiène re-vérifiée** : zéro `rng`/`Math.random`/`Date.now`/`fork(` dans
  `engine/sim/achievements.ts`, `store/meta.ts`, `data/achievements.ts`, `data/tutoriel.ts`
  (grep) ; méta JAMAIS dans `src/engine` (grep `MetaProfil`/`tutorielFait`/`idb-keyval` :
  néant) ; zéro TODO/FIXME/placeholder dans `src/` et `scripts/` ; audit-legal vert (aucun
  littéral légal hors src/data/).
- **Contenu P8 constaté complet** : 206 événements (EVENTS_TOUS actes I-V ≥ 200 exigés),
  codex 24 fiches (P7), 33 succès (≥ 25), tutoriel 9 étapes, PWA + code-split ([0.9.1]).
- **LIMITES.md** : note « auto-signaux du tutoriel partiels » PÉRIMÉE corrigée (ancres UI
  livrées) + périmètre du test d'intégration P8 — aucun nouvel APPROX moteur.

### P9 — campagne d'équilibrage 1.0 (balance-bot) — 2026-07-10

- **Campagne : 12 archétypes × 3 difficultés × 100 seeds × 60 mois (3 600 parties, seeds
  1000-1099)** — rapports régénérés (`docs/balance/simulate-*-100.{json,md}`, `RAPPORT.md`)
  + nouveau **`docs/balance/RAPPORT-1.0.md`** (rapport de release : survie, tréso p10/p50/p90,
  scores, causes de game over, atteinte des actes, morts injustes, avant/après).
- **Anomalie `marketplace-services` corrigée à la RACINE** (LIMITES.md levée) : la politique
  headless (`scripts/simulate.ts`) n'embauche plus que si la masse salariale projetée est
  SOUTENABLE — marge nette d'un salarié à pleine capacité (− prélèvements micro proportionnels
  au CA en IR_MICRO, via `calcMicroSocial`) ≥ 1,1 × coût employeur (`coutEmployeur`) ;
  licenciement symétrique à 1,0 (hystérésis 10 %) sur la marge nette facturée 3 mois vs coût
  chargé de l'équipe (l'ancien critère « CA < masse brute » ne se déclenchait jamais).
  Effets : marketplace 37→100 % DEC, saas 46→100 % REA / 24→100 % CAU, studio 60→100 % DEC,
  greentech (inversion REA<CAU) résorbée, conseil-b2b 72/17/0 → 100/100/100 (sa mortalité
  venait EXCLUSIVEMENT de l'embauche micro déficitaire : un essai 2 850→2 300 € de coûts
  fixes a été ANNULÉ après contre-test — à 2 850 avec la politique corrigée, 100 % partout).
- **Cibles de release** : DECOUVERTE ≥ 95 % TENUE (100 % × 12 archétypes, 0 game over sur
  1 200 parties) ; DECOUVERTE jamais plus mortelle que CAUCHEMAR TENUE partout ; zéro mort
  précoce ≤ 12 mois sur 3 600 parties (première mort : M36) ; REALISTE/CAUCHEMAR dans les
  fourchettes 70-90/40-70 pour les archétypes à variance (agro-bio 100/78/60, food-truck,
  ecom, plombier), au-dessus pour les autres — documenté dans RAPPORT-1.0 §Anomalies : le
  bot défensif quasi optimal sur-performe le joueur moyen visé par la spec, et l'effet
  falaise du break-even solo (100 %→17 % sur ±150 €/mois de coûts fixes) rend un durcissement
  aveugle injuste. `DIFFICULTES` verrouillé « cahier des charges » par test : non touché.
- **Bot P5bis+ vérifié** : signe toutes les déclarations (`signerToutParapheur`, pièges
  CAUCHEMAR exclus moteur), ne peut pas mourir d'un mandat EC impayé (jamais souscrit —
  `mandatEC.actif` posé uniquement par décision explicite), CFE/1447-C/CA12/solde IS armés
  et payés : zéro radiation par manquement déclaratif sur la campagne.
- **`scripts/simulate.ts`** : + métriques `acteMax`/`atteinteActes` (acte ≥ II : plombier
  100 %, ecom 91 % DEC ; acte III 0 % par construction — la politique ne joue ni levées ni
  pools, noté LIMITES.md). **Aucun fichier de `src/` modifié** (archetypes.ts intact après
  contre-test, SIM_DESIGN/DIFFICULTES/paramètres légaux intouchés — R1).
- **Portes : `npm test` 1519/1519 ✓ (goldens T1-T22 intacts, zéro attendu recalibré),
  typecheck ✓, audit-legal ✓.**

### P9 — audit Lighthouse local de release (devops) — 2026-07-10

- **Mesure locale** (build servi par `vite preview`, Chrome headless, mobile) — avant :
  perf 78 / a11y 97 / best-practices 100 (FCP 3,9 s, LCP 4,1 s : rien ne peint avant le
  montage React ; CLS 0). Après correctifs : **perf 88 / a11y 97 / bp 100** en throttling
  simulé sur localhost, **90 / 97 / 100** en `--throttling-method=devtools`, **99 / 97 / 100**
  contre un serveur local gzip à débit fini (~13 Mbit/s — l'ordre des peintures observé y est
  celui de la production). CLS final 0, TBT 0 ms.
- **Artefact documenté (pourquoi 88 en simulé sur localhost)** : Lantern ancre sa simulation
  sur le run observé ; sur localhost, `index.js` finit de charger (~65 ms) AVANT la première
  peinture observée (~80 ms), donc le simulateur enchaîne tout le JS dans le chemin critique
  du FCP/LCP. Mesure fidèle dès que la CSS gagne la course (Pages, ou serveur à débit fini).
  **La mesure de release reste à refaire sur l'URL GitHub Pages réelle au déploiement.**
- **Correctifs (faible risque, zéro refonte)** :
  1. `index.html` — splash statique dans `#root` : réplique exacte de l'en-tête de l'Accueil
     (kicker, h1, intro — mêmes métriques typographiques), peinte dès HTML+CSS, remplacée
     telle quelle par React au montage ; + `@font-face` de repli `size-adjust: 104 %`
     (Public Sans est ~2 % plus large qu'Helvetica — mesuré : sans ajustement, la repeinture
     React « plus grande » reprenait le LCP tardivement, la taille LCP étant figée à la
     première peinture de chaque élément).
  2. `vite.config.ts` — plugin `kbis:preload-polices` : injecte au build les `<link
     rel="preload">` des woff2 hashés (Bricolage display + Public Sans corps, subsets latins).
  3. `Accueil.tsx` — `key` du `<main>` basculée quand les dossiers arrivent d'IndexedDB :
     remontage complet du sous-arbre = nœuds neufs = zéro layout shift compté (le CLS observé
     0,186 venait de la Carte « Dossiers enregistrés » passant de 1 ligne à 4 dans la colonne
     centrée — décalage réel que le splash rendait visible).
  4. `Cockpit.tsx` — `GraphiqueTreso` en `React.lazy` + `Suspense` (gabarit = même Carte) :
     le chunk `graphiques` (recharts/d3, ~106 kB gzip) sort du chemin critique de la première
     peinture de TOUS les écrans ; toujours précaché par la PWA (hors-ligne intact).
     1 test adapté (`cockpit.test.tsx` : `getBy` → `await findBy`, même contrat).
- **Portes** : `npm test` 1519/1519 ✓ (3 runs, exit 0 — goldens intacts), typecheck ✓,
  audit-legal ✓, build ✓, verifier-dist ✓ (dist autonome, sw.js + manifest servis, WebLLM
  hors precache). Aucun commit (mission d'audit).

### P9 — QA de release 1.0.0 — 2026-07-10

- **Definition of done vérifiée point par point** (preuves consignées au rapport de mission) :
  T1-T22 verts tels quels (24 fichiers `tests/golden/`, zéro attendu recalibré) ; property
  tests fast-check systématiques (18 fichiers, 49 `fc.assert` — bilans/réconciliation tréso
  exacte, Σ capital = 1, monotonies et continuités fiscales, déterminisme) ; audit-legal
  vert ; Sprint ET Empire jouables prouvés via le store (`tests/integration/` : sprint 60
  mois + acte3/acte4/acte5/guichet/p7/p8 en EMPIRE) ; couche IA complète (WebLLM + 4 APIs
  Groq/Gemini/OpenRouter/Ollama + rules, fallback transparent jaugé, 11 personas Zod) ;
  bench R9 médiane 0,80 ms/tour acte V (budget < 200 ms, marge ×250) ; saves IndexedDB
  3 slots + autosave + export/import JSON (méta fusionnée) ; PWA hors-ligne (precache 28
  entrées, WebLLM exclu, `verifier-dist` vert) ; zéro chiffre légal hors `src/data/` ;
  Lighthouse 90-99/97/100 en local (conditions fidèles) avec RÉSERVE : confirmation sur
  l'URL Pages réelle au déploiement ; 1519 tests ≥ 300 exigés.
- **6 portes repassées le même jour** : `npm test` 1519/1519 (113 fichiers), `typecheck`,
  `audit-legal`, `build`, `verifier-dist` (entrée 233 kB gzip, budget 400), `bench`
  (médiane 0,80 ms, p95 1,53 ms, max 2,07 ms) — toutes vertes, zéro correctif moteur.
- **Docs de release** : ETAT.md (P9 coché, projet TERMINÉ), CHANGELOG [1.0.0], LIMITES.md
  relu — 9 entrées périmées corrigées au patron « ~~…~~ LEVÉE » (alertes d'événements
  consommées depuis P4, codex branché depuis P7, coût de cotation décaissé depuis P6,
  bornes de négociation moteur livrées en P7, seuil OPA porté par `GROWTH_2026.opa`, acte V
  réel dérivé depuis P6, champs P5bis du codex, échéances « P8/P9 » reformulées post-1.0)
  — AUCUNE entrée moteur nouvelle (zéro APPROX ajouté) ; README.md réécrit (pitch, portes,
  captures textuelles, crédits). Rien commité (mission QA).

## Déploiement — FAIT le 2026-07-11

- Repo public : https://github.com/clemcube/kbis-empire (tag v1.0.0), Pages en mode workflow.
- URL du jeu : **https://clemcube.github.io/kbis-empire/** — CI verte (tests + bench + deploy).
- Lighthouse sur l'URL réelle (throttling devtools, mobile) : **perf 90 / a11y 97 / BP 100**
  (FCP 0,9 s, TBT 0 ms, CLS 0,017). Deux correctifs de release : CSS du bundle non bloquant
  (transformIndexHtml) + marge/interlignage du body dans les styles critiques inline (CLS).
  Mesure « simulée » localhost 88 = artefact Lantern documenté (delta P9).
- Fumée : index/sw.js/manifest en 200, zéro requête Google Fonts, verifier-dist vert.
- PWA hors-ligne : vérifiée par construction (precache 100 % du build) — test terrain conseillé :
  installer depuis Chrome/Safari mobile, couper le réseau, jouer.

## Reste à faire au déploiement (HISTORIQUE — traité ci-dessus) (seuls actes restants — le code est terminé)

1. **Push GitHub** : publier main (la CI `ci.yml` enchaîne check → bench → deploy).
2. **Activer GitHub Pages** sur le dépôt (source : workflow) et vérifier l'URL publiée.
3. **Lighthouse sur l'URL RÉELLE** : confirmer perf ≥ 90 / a11y ≥ 90 (mesure locale déjà à
   90-99/97 en conditions fidèles ; l'artefact localhost 88 est documenté au delta P9 audit).
4. **Fumée PWA publiée** : première visite en ligne → coupure réseau → rechargement : le jeu
   doit rester jouable (precache), WebLLM restant opt-in en ligne.
- **Mineurs connus (non bloquants)** : `heading-order` (un `h3` sous `h1` sans `h2`, a11y
  déjà 97), source maps absentes (best-practices déjà 100), piège de focus complet des
  modales (backlog DA).
- **Reports assumés post-1.0** : décision de cession des titres apportés (déchéance
  150-0 B ter + PFU), événements `groupeRequis` hors tirage (rupture de seed à assumer),
  branchement OSS/export UE pour rendre `PREMIER_EXPORT_UE` détectable, raccourci « année
  blanche » → mandat EC à 6 mois (méta → moteur, LIMITES P8), plafond du versement mobilité
  non branché (LIMITES P4), politique de bot actes III-V (mesure d'atteinte d'acte III),
  identifiants de modèles IA gratuits à re-vérifier périodiquement. Docs de conception :
  `docs/PEDAGOGIE.md`, `docs/GUICHET-REEL.md`.
