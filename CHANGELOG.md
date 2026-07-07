# CHANGELOG — KBIS : EMPIRE

## [0.3.0] — 2026-07-07 — P3 : le jeu est jouable (Phase 0 + cockpit)

- **Simulateur de statut au € près** (cœur pédagogique) : micro / micro-VL / EI réel / EURL-IR /
  EURL-IS / SASU comparés (cotisations, IR/IS, dividendes, net en poche, compat ARE) via les
  modules P1 exclusivement — point fixe TNS, ventilation gérant majoritaire, stratégie ARE 0 rému.
- **Wizard de création en 7 volets Cerfa** : profil fondateur → archétype → étude de marché →
  simulateur de statut → BP 3 curseurs → financement (ARCE vs ARE, prêt d'honneur, banque) →
  immatriculation aux vrais coûts (soi-même/legaltech/avocat).
- **Cockpit** : bandeau KPI (tréso + projection, réputation ★, énergie, Score Légalité), bannette
  de courriers (événements à choix), rapport mensuel ligne à ligne, échéancier, graphique de
  trésorerie (Recharts v3), panneau décisions, bouton massif « FIN DU MOIS ».
- **Charte « paperasse française gamifiée »** : palette Marianne/tampon/surligneur, Bricolage
  Grotesque + Public Sans + IBM Plex Mono, tampon encreur animé (DÉPOSÉ/PAYÉ/EMBAUCHÉ/REDRESSÉ),
  dark « encre de nuit » par défaut, mobile-first 360 px, AA, prefers-reduced-motion.
- **Store Zustand** : nouvellePartie/finDuMois/réponses aux événements, autosave IndexedDB,
  3 slots + export/import JSON, routage Accueil → Création → Cockpit → Fin.
- **Sprint finissable prouvé** : test d'intégration 60 mois via le store (seed 4242 → « Patron »),
  déterminisme de bout en bout, game over routé.
- **528 tests verts**, typecheck, audit légal, build OK.

## [0.2.0] — 2026-07-07 — P2 : simulation actes I-II

- **Archétypes** : les 12 business de l'annexe C calibrés (segments, concurrents typés,
  saisonnalité, coûts fixes, chemins de scale) + 3 difficultés + paramètres SIM_DESIGN.
- **Marché** : demande par segment (prix relatif, réputation, marketing, saisonnalité,
  macro-cycle), concurrents heuristiques (agressif prix / premium / suiveur / plateforme).
- **Trésorerie** : échéancier aux vraies dates (URSSAF le 5, TVA le 20, acomptes IS 15/03-06-09-12,
  CFE 15/12), encaissements avec retards clients seedés et pénalités, BFR, prêts (annuité
  constante, prêt d'honneur 0 %).
- **Événements** : moteur pondéré (0-2/mois, tags acte/archétype/légalité/date) + 72 événements
  réels actes I-II (contrôle URSSAF, facturation électronique 09/2026, taxe petits colis…).
- **Boucle mensuelle** (turnResolver pur, déterministe) : décisions → marché → échéances →
  événements → clôture ; franchise TVA et plafonds micro surveillés ; game over réels :
  liquidation judiciaire (assignation URSSAF après 3 mois d'impayés fiscaux, boule de neige des
  majorations) et radiation (Score Légalité à 0). Score v1 + titres.
- **Sauvegardes** : IndexedDB 3 slots + autosave + export/import JSON.
- **Auto-play** : `/simulate` (politique heuristique) + `/balance-report` — 3 600 parties
  simulées, gradient de difficulté validé (survie 96-100 %, morts par RADIATION/LJ).
- **414 tests verts** (golden T1-T10 intouchés), typecheck, audit légal, build OK.

## [0.1.0] — 2026-07-07 — P0 + P1

### P0 — Scaffold
- Vite + React 18 + TypeScript strict + Tailwind 4 + Vitest + fast-check.
- CI GitHub Actions : typecheck + audit-legal + tests + build + déploiement GitHub Pages.
- `scripts/audit-legal.mjs` : détection de tout littéral légal hors `src/data/`.
- 10 sous-agents studio (`.claude/agents/`) + commande `/audit-legal`.
- Docs de pilotage : CLAUDE.md, docs/ETAT.md, LIMITES.md.

### P1 — Moteur fiscal & social FR 2026
- `src/data/legalFR2026.ts` (annexes A1-A10), `src/data/growth2026.ts` (A11-A14, A16),
  `src/data/countries2026.ts` (A15) — sources uniques de vérité légale.
- `src/engine/rng.ts` — RNG seedé déterministe (mulberry32 + forks nommés).
- Moteur pur : micro-social (ACRE, VL, CFP), TVA (franchise, bascules, régimes), IS (PME 15/25 %,
  acomptes), IR (barème 2026, décote), dividendes (PFU, barème, gérant majoritaire TNS), CFE,
  cotisations TNS (réforme d'assiette 2026), coût employeur (courbe patronale, apprenti, CDD, HS),
  ARE/ARCE/ACRE, pénalités de retard client.
- Golden tests annexe B **T1-T10 verts** + tests unitaires + tests de propriétés (fast-check).
