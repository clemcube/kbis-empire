---
description: Simule N parties headless par archétype (politique heuristique jouable) et écrit docs/balance/simulate-<difficulte>-<n>.md + .json
---

Exécute la simulation d'équilibrage headless :

```bash
npm run simulate -- --n 100 --mois 60 --difficulte REALISTE --archetype all --seed 1000
```

Options (toutes facultatives) :
- `--n` : parties par archétype (défaut 20 ; **≥ 100 avant toute release**)
- `--mois` : horizon en mois (défaut 60)
- `--difficulte` : `DECOUVERTE`, `REALISTE` (défaut) ou `CAUCHEMAR`
- `--archetype` : un id de `src/data/archetypes.ts` ou `all` (défaut)
- `--seed` : seed de base, la partie i joue avec seed + i (défaut 1000)

La politique d'auto-play est `politiqueHeuristique` dans `scripts/simulate.ts` (prix suivant la
part de marché, marketing 4 % du CA moyen, embauche/licenciement sur carnet et masse salariale,
rémunération 0 tant que l'ARE court, relances systématiques, jamais de choix créant une
irrégularité). Ses paramètres de design sont dans `POLITIQUE_DESIGN`.

Interprétation du tableau console et du `.md` produit :
1. **S@12/24/36/48/60** : taux de survie au jalon. Cible REALISTE à 60 mois : entre 30 % et 98 %
   par archétype. En dessous : archétype trop punitif (demande des segments, coûts fixes, apport) ;
   au-dessus de 98 % : aucun enjeu, durcir.
2. **Tréso méd. (p10/p90)** : une p10 très négative avec une bonne survie signale des parties qui
   agonisent sous découvert — vérifier le découvert autorisé et les échéances.
3. **Game over** : ventilation des causes (LJ = liquidation judiciaire). Croiser avec les
   « morts précoces » (≤ 12 mois) : chacune est une candidate « mort injuste » à rejouer seed
   par seed (`--archetype <id> --seed <seed> --n 1`).
4. Tout ajustement se fait UNIQUEMENT dans les paramètres de DESIGN (`src/data/archetypes.ts`,
   `src/data/events.ts`) — JAMAIS dans `legalFR2026.ts`/`growth2026.ts`/`countries2026.ts`.

Après un run par difficulté, agréger avec `/balance-report`.
