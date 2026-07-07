# ÉTAT DU PROJET — KBIS : EMPIRE

Dernière mise à jour : 2026-07-07 — P0 et P1 terminés, portes vertes.

## Phases

- [x] **P0** Scaffold (Vite/TS strict/Vitest/Tailwind, CI Pages, agents, /audit-legal)
- [x] **P1** Moteur fiscal/social FR : legalFR2026.ts + engine/fiscal|social + golden T1-T10 verts
- [ ] P2 Simulation actes I-II (marché, concurrents heuristiques, tréso/BFR, saves IndexedDB)
- [ ] P3 Phase 0 + simulateur de statut + cockpit jouable (mode Sprint finissable)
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

## Prochaine étape : P2

Simulation actes I-II — `engine/market/` (demande, concurrents heuristiques, saisonnalité),
`engine/finance/` cashflow + bfr + loans, `engine/sim/turnResolver.ts` (boucle mensuelle,
échéancier aux vraies dates : URSSAF le 5, TVA le 15-24, acomptes IS, CFE 15/12),
`engine/events/eventEngine.ts`, saves IndexedDB, archétypes (volet économique).
Puis commandes `/simulate` et `/balance-report`.
