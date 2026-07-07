# CHANGELOG — KBIS : EMPIRE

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
