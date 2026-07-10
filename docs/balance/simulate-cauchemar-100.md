# Simulation d'équilibrage — CAUCHEMAR

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 100 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Acte ≥ II | Acte ≥ III | Game over |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 99 % | 93 % | 37 675 € (-2 272 € / 65 059 €) | 113 915 € | 0 € (0 € / 57 927 €) | 0 % | 0 % | LJ×7 |
| E-commerce de niche | 100 % | 100 % | 100 % | 97 % | 87 % | 37 573 € (-3 421 € / 61 498 €) | 134 398 € | 0 € (0 € / 15 792 €) | 0 % | 0 % | LJ×11, radiation×2 |
| SaaS B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 80 070 € (70 705 € / 88 004 €) | 66 369 € | 111 179 € (93 675 € / 126 119 €) | 0 % | 0 % | aucune |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 99 % | 64 685 € (36 548 € / 86 628 €) | 220 369 € | 0 € (0 € / 29 476 €) | 0 % | 0 % | radiation×1 |
| Conseil B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 22 181 € (11 317 € / 32 982 €) | 65 384 € | 10 479 € (0 € / 31 658 €) | 0 % | 0 % | aucune |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 146 985 € (111 149 € / 184 948 €) | 151 539 € | 217 442 € (140 182 € / 282 411 €) | 0 % | 0 % | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 100 % | 93 % | 40 247 € (-2 126 € / 73 163 €) | 179 266 € | 0 € (0 € / 74 879 €) | 100 % | 0 % | radiation×5, LJ×2 |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 74 624 € (49 012 € / 94 671 €) | 111 100 € | 74 119 € (17 821 € / 107 523 €) | 0 % | 0 % | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 100 % | 100 % | 48 251 € (33 885 € / 64 604 €) | 54 737 € | 36 686 € (5 866 € / 70 787 €) | 0 % | 0 % | aucune |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | 100 % | 100 % | 92 165 € (80 626 € / 100 808 €) | 130 493 € | 75 336 € (54 350 € / 95 227 €) | 0 % | 0 % | aucune |
| Maraîchage bio & circuits courts | 100 % | 100 % | 99 % | 76 % | 60 % | 1 585 € (-3 740 € / 40 093 €) | 122 458 € | 0 € (0 € / 14 628 €) | 0 % | 0 % | LJ×35, radiation×5 |
| Studio de jeu vidéo | 100 % | 100 % | 100 % | 100 % | 100 % | 80 574 € (71 347 € / 87 463 €) | 74 343 € | 106 805 € (88 655 € / 120 175 €) | 0 % | 0 % | aucune |

## Seeds aberrantes à rejouer

- **Food-truck** : 1009 (mort mois 49, LIQUIDATION_JUDICIAIRE), 1014 (mort mois 52, LIQUIDATION_JUDICIAIRE), 1030 (mort mois 52, LIQUIDATION_JUDICIAIRE), 1034 (mort mois 51, LIQUIDATION_JUDICIAIRE), 1041 (mort mois 45, LIQUIDATION_JUDICIAIRE)
- **E-commerce de niche** : 1002 (mort mois 51, LIQUIDATION_JUDICIAIRE), 1008 (mort mois 46, LIQUIDATION_JUDICIAIRE), 1047 (mort mois 49, LIQUIDATION_JUDICIAIRE), 1056 (mort mois 48, RADIATION), 1074 (mort mois 45, LIQUIDATION_JUDICIAIRE)
- **Atelier de découpe laser** : 1064 (mort mois 60, RADIATION)
- **Plombier-chauffagiste** : 1015 (mort mois 57, RADIATION), 1040 (mort mois 59, LIQUIDATION_JUDICIAIRE), 1052 (mort mois 56, RADIATION), 1064 (mort mois 59, RADIATION), 1078 (mort mois 52, LIQUIDATION_JUDICIAIRE)
- **Maraîchage bio & circuits courts** : 1009 (mort mois 40, LIQUIDATION_JUDICIAIRE), 1016 (mort mois 40, LIQUIDATION_JUDICIAIRE), 1017 (mort mois 36, LIQUIDATION_JUDICIAIRE), 1068 (mort mois 38, LIQUIDATION_JUDICIAIRE), 1097 (mort mois 38, LIQUIDATION_JUDICIAIRE)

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
