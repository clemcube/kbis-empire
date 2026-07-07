# Simulation d'équilibrage — DECOUVERTE

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 100 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Game over |
|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 100 % | 100 % | 126 160 € (91 615 € / 153 304 €) | 169 583 € | 140 243 € (73 016 € / 199 573 €) | aucune |
| E-commerce de niche | 100 % | 100 % | 100 % | 100 % | 100 % | 131 883 € (78 827 € / 179 505 €) | 202 106 € | 105 588 € (9 469 € / 182 115 €) | aucune |
| SaaS B2B | 100 % | 100 % | 99 % | 98 % | 93 % | 26 693 € (-247 € / 48 588 €) | 120 471 € | 14 037 € (0 € / 52 904 €) | radiation×7 |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 100 % | 111 375 € (58 366 € / 158 774 €) | 330 281 € | 0 € (0 € / 105 177 €) | aucune |
| Conseil B2B | 100 % | 100 % | 100 % | 99 % | 92 % | 74 297 € (734 € / 98 953 €) | 144 007 € | 104 074 € (0 € / 163 043 €) | radiation×8 |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 301 933 € (256 948 € / 336 022 €) | 236 247 € | 472 059 € (382 702 € / 578 225 €) | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 100 % | 100 % | 113 414 € (76 183 € / 158 295 €) | 257 119 € | 115 759 € (55 667 € / 184 217 €) | aucune |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 123 103 € (92 402 € / 150 231 €) | 167 867 € | 138 582 € (65 926 € / 187 532 €) | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 79 % | 33 % | -2 196 € (-2 837 € / 3 266 €) | 83 091 € | 0 € (0 € / 0 €) | radiation×63, LJ×4 |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | 99 % | 97 % | 62 271 € (2 601 € / 97 325 €) | 243 957 € | 0 € (0 € / 49 542 €) | radiation×3 |
| Maraîchage bio & circuits courts | 100 % | 100 % | 100 % | 100 % | 100 % | 67 215 € (28 943 € / 99 189 €) | 188 321 € | 43 836 € (0 € / 103 968 €) | aucune |
| Studio de jeu vidéo | 100 % | 100 % | 96 % | 72 % | 63 % | 9 181 € (-1 765 € / 67 657 €) | 154 673 € | 0 € (0 € / 75 054 €) | radiation×36, LJ×1 |

## Seeds aberrantes à rejouer

- **SaaS B2B** : 1012 (mort mois 54, RADIATION), 1028 (mort mois 56, RADIATION), 1037 (mort mois 46, RADIATION), 1057 (mort mois 54, RADIATION), 1061 (mort mois 35, RADIATION)
- **Conseil B2B** : 1055 (mort mois 49, RADIATION), 1068 (mort mois 46, RADIATION), 1070 (mort mois 53, RADIATION), 1090 (mort mois 49, RADIATION), 1097 (mort mois 54, RADIATION)
- **Marketplace de services** : 1005 (mort mois 41, RADIATION), 1023 (mort mois 43, RADIATION), 1035 (mort mois 43, RADIATION), 1037 (mort mois 44, RADIATION), 1041 (mort mois 43, RADIATION)
- **Greentech — efficacité énergétique** : 1005 (mort mois 52, RADIATION), 1086 (mort mois 60, RADIATION), 1092 (mort mois 39, RADIATION)
- **Studio de jeu vidéo** : 1042 (mort mois 29, RADIATION), 1056 (mort mois 37, RADIATION), 1069 (mort mois 30, RADIATION), 1084 (mort mois 35, RADIATION), 1088 (mort mois 35, RADIATION)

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
