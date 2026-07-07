# Simulation d'équilibrage — CAUCHEMAR

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 96 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Game over |
|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 100 % | 99 % | 50 144 € (22 214 € / 66 849 €) | 114 770 € | 18 528 € (0 € / 58 130 €) | radiation×1 |
| E-commerce de niche | 100 % | 100 % | 100 % | 100 % | 98 % | 39 503 € (10 682 € / 58 661 €) | 136 594 € | 0 € (0 € / 9 329 €) | radiation×1, LJ×1 |
| SaaS B2B | 100 % | 100 % | 96 % | 46 % | 23 % | -1 176 € (-1 900 € / 454 €) | 77 110 € | 0 € (0 € / 0 €) | radiation×71, LJ×6 |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 100 % | 62 481 € (29 392 € / 87 671 €) | 225 178 € | 0 € (0 € / 26 053 €) | aucune |
| Conseil B2B | 100 % | 100 % | 100 % | 86 % | 41 % | -653 € (-1 882 € / 17 479 €) | 97 354 € | 0 € (0 € / 4 495 €) | radiation×58, LJ×1 |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 153 152 € (115 101 € / 186 357 €) | 154 560 € | 229 667 € (148 524 € / 304 218 €) | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 98 % | 86 % | 46 784 € (-2 404 € / 82 461 €) | 173 601 € | 17 583 € (0 € / 87 114 €) | radiation×14 |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 72 220 € (50 382 € / 98 735 €) | 111 818 € | 72 124 € (20 973 € / 117 176 €) | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 100 % | 100 % | 49 338 € (32 156 € / 64 470 €) | 55 820 € | 40 250 € (1 032 € / 68 280 €) | aucune |
| Greentech — efficacité énergétique | 100 % | 100 % | 99 % | 96 % | 83 % | 8 066 € (-4 722 € / 32 386 €) | 167 953 € | 0 € (0 € / 0 €) | radiation×12, LJ×5 |
| Maraîchage bio & circuits courts | 100 % | 100 % | 100 % | 98 % | 93 % | 15 706 € (-3 597 € / 40 123 €) | 128 689 € | 0 € (0 € / 12 340 €) | radiation×7 |
| Studio de jeu vidéo | 100 % | 100 % | 100 % | 83 % | 58 % | -676 € (-1 908 € / 19 980 €) | 103 800 € | 0 € (0 € / 0 €) | radiation×42 |

## Seeds aberrantes à rejouer

- **Food-truck** : 1037 (mort mois 58, RADIATION)
- **E-commerce de niche** : 1034 (mort mois 57, RADIATION), 1035 (mort mois 52, LIQUIDATION_JUDICIAIRE)
- **SaaS B2B** : 1022 (mort mois 35, RADIATION), 1034 (mort mois 38, RADIATION), 1041 (mort mois 36, RADIATION), 1042 (mort mois 36, RADIATION), 1068 (mort mois 35, RADIATION)
- **Conseil B2B** : 1008 (mort mois 43, RADIATION), 1037 (mort mois 38, RADIATION), 1049 (mort mois 45, RADIATION), 1052 (mort mois 43, RADIATION), 1056 (mort mois 45, RADIATION)
- **Plombier-chauffagiste** : 1004 (mort mois 51, RADIATION), 1008 (mort mois 39, RADIATION), 1034 (mort mois 48, RADIATION), 1041 (mort mois 51, RADIATION), 1067 (mort mois 50, RADIATION)
- **Greentech — efficacité énergétique** : 1021 (mort mois 51, RADIATION), 1034 (mort mois 33, RADIATION), 1037 (mort mois 48, LIQUIDATION_JUDICIAIRE), 1052 (mort mois 48, LIQUIDATION_JUDICIAIRE), 1077 (mort mois 48, LIQUIDATION_JUDICIAIRE)
- **Maraîchage bio & circuits courts** : 1015 (mort mois 47, RADIATION), 1034 (mort mois 58, RADIATION), 1035 (mort mois 46, RADIATION), 1047 (mort mois 52, RADIATION), 1094 (mort mois 51, RADIATION)
- **Studio de jeu vidéo** : 1008 (mort mois 44, RADIATION), 1037 (mort mois 39, RADIATION), 1040 (mort mois 43, RADIATION), 1049 (mort mois 41, RADIATION), 1052 (mort mois 42, RADIATION)

## Morts précoces (candidates « morts injustes »)

Morts avant le mois 12 inclus — à rejouer seed par seed pour vérifier qu'une décision évitable existait :

- Food-truck : 0
- E-commerce de niche : 0
- SaaS B2B : 0
- Atelier de découpe laser : 0
- Conseil B2B : 0
- Salon de coiffure : 0
- Plombier-chauffagiste : 0
- Boulangerie artisanale : 0
- Marketplace de services : 0
- Greentech — efficacité énergétique : 0
- Maraîchage bio & circuits courts : 0
- Studio de jeu vidéo : 0
