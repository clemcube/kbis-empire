---
description: Agrège tous les docs/balance/simulate-*.json en un rapport comparatif difficultés × archétypes (docs/balance/RAPPORT.md)
---

Exécute l'agrégation des simulations d'équilibrage :

```bash
npm run balance-report
```

Prérequis : au moins un fichier `docs/balance/simulate-*.json` produit par `/simulate`. Pour un
rapport complet, lancer d'abord les trois difficultés :

```bash
npm run simulate -- --n 100 --mois 60 --difficulte DECOUVERTE
npm run simulate -- --n 100 --mois 60 --difficulte REALISTE
npm run simulate -- --n 100 --mois 60 --difficulte CAUCHEMAR
```

Le rapport `docs/balance/RAPPORT.md` contient :
1. **Survie à l'horizon par archétype × difficulté** — vérifier l'ordre attendu
   DECOUVERTE ≥ REALISTE ≥ CAUCHEMAR pour chaque archétype ; une inversion est un bug
   d'équilibrage (multiplicateurs de difficulté ou événements).
2. **Score Empire médian** — les écarts entre archétypes doivent rester dans un ordre de
   grandeur raisonnable : un archétype qui score 10× les autres écrase le leaderboard.
3. **Causes de game over** — en actes I-II, la liquidation judiciaire doit dominer ;
   d'autres causes massives signalent un problème de boucle de jeu.
4. **Seeds aberrantes et morts précoces (≤ 12 mois)** — chaque seed listée est à rejouer
   (`npm run simulate -- --archetype <id> --seed <seed> --n 1 --mois 12`) pour vérifier
   qu'une décision évitable existait ; sinon c'est une « mort injuste » à corriger par les
   paramètres de DESIGN uniquement (`src/data/archetypes.ts`, `src/data/events.ts` —
   jamais les fichiers légaux).
