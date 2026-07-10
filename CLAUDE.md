# CLAUDE.md — KBIS : EMPIRE

Jeu web tycoon par tours : de l'auto-entreprise française à la multinationale cotée, sur les
vraies règles juridiques, fiscales et sociales 2026. 100 % gratuit (GitHub Pages, IA locale ou
fallback déterministe). Toujours répondre et coder l'UI en français.

## Règles absolues (résumé — la spec complète fait foi)

- **R1** — Trois fichiers de vérité légale, rien d'autre : `src/data/legalFR2026.ts` (annexes
  A1-A10), `src/data/growth2026.ts` (A11-A14, A16), `src/data/countries2026.ts` (A15). Aucun
  taux/seuil/montant légal en dur ailleurs. `npm run audit-legal` doit rester vert.
- **R2** — Le moteur calcule, l'IA raconte. L'IA ne produit jamais un montant légal et ne modifie
  l'état que via des actions whitelistées et bornées par le moteur.
- **R5** — `src/engine/` = fonctions pures, zéro import React, testé Vitest. Golden tests
  (annexe B, `tests/golden/`) verts avant toute UI de l'acte concerné.
- **R6** — RNG seedé partout (`src/engine/rng.ts`). Même seed ⇒ même empire.
- **R8** — Chiffre incertain ⇒ `// APPROX` + paramètre isolé dans src/data/ + entrée LIMITES.md.
  Jamais d'invention silencieuse.
- **R9** — Individus aux actes I-II, pools/segments aux actes III-V. < 200 ms/tour à l'acte V.
- **R-P** — Pédagogie (docs/PEDAGOGIE.md) : en REALISTE+, aucune obligation déclarative n'est
  exécutée silencieusement à la place du joueur — chaque déclaration (URSSAF micro, TVA, IS,
  CFE, DSN) est une action du joueur avec les vraies conséquences 2026 en cas d'oubli. Le but
  premier du jeu est de préparer à posséder une vraie entreprise ; le fun est le véhicule.

## Conventions

- Noms de domaine en français (`calcMicroSocial`, `penalitesRetard`), types stricts,
  `import type` (verbatimModuleSyntax actif).
- Pas d'arrondi dans le moteur (tolérance ±1 € dans les tests) sauf règle légale explicite.
- Commits atomiques `feat:` / `fix:` / `test:` / `chore:`.
- État du projet : `docs/ETAT.md` (à lire en début de tâche, à mettre à jour en fin).
  Approximations : `LIMITES.md`. Historique : `CHANGELOG.md`.

## Commandes

- `npm test` — suite Vitest complète (golden + unitaires + propriétés).
- `npm run typecheck` — TypeScript strict.
- `npm run audit-legal` — détecte tout littéral légal hors `src/data/` (échec CI si trouvé).
- `npm run build` — typecheck + build Vite (base `./`, déployé sur GitHub Pages par la CI).

## Sous-agents studio

`.claude/agents/` : fiscal-fr, fiscal-groupe, eco-designer, game-designer, lead-dev, da-ui,
auteur-events, qa, balance-bot, devops. Chacun a un périmètre de fichiers strict.
