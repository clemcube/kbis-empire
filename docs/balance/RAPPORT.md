# RAPPORT D'ÉQUILIBRAGE — agrégat des simulations

Runs agrégés : 3 (source : `docs/balance/simulate-*.json`, générés par `npm run simulate`).

## Runs

- `simulate-cauchemar-100.json` — CAUCHEMAR (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **100 %**
- `simulate-decouverte-100.json` — DECOUVERTE (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **100 %**
- `simulate-realiste-100.json` — REALISTE (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **100 %**

## Survie à l'horizon par archétype × difficulté

| Archétype | CAUCHEMAR (n=100, 60 mois) | DECOUVERTE (n=100, 60 mois) | REALISTE (n=100, 60 mois) |
|---|---|---|---|
| Maraîchage bio & circuits courts | 60 % | 100 % | 78 % |
| Atelier de découpe laser | 99 % | 100 % | 100 % |
| Boulangerie artisanale | 100 % | 100 % | 100 % |
| Conseil B2B | 100 % | 100 % | 100 % |
| E-commerce de niche | 87 % | 100 % | 95 % |
| Food-truck | 93 % | 100 % | 98 % |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % |
| Marketplace de services | 100 % | 100 % | 100 % |
| Plombier-chauffagiste | 93 % | 100 % | 100 % |
| SaaS B2B | 100 % | 100 % | 100 % |
| Salon de coiffure | 100 % | 100 % | 100 % |
| Studio de jeu vidéo | 100 % | 100 % | 100 % |

## Score Empire médian par archétype × difficulté

| Archétype | CAUCHEMAR (n=100, 60 mois) | DECOUVERTE (n=100, 60 mois) | REALISTE (n=100, 60 mois) |
|---|---|---|---|
| Maraîchage bio & circuits courts | 0 € | 4 092 € | 0 € |
| Atelier de découpe laser | 0 € | 16 472 € | 38 409 € |
| Boulangerie artisanale | 74 119 € | 120 602 € | 132 349 € |
| Conseil B2B | 10 479 € | 16 914 € | 10 943 € |
| E-commerce de niche | 0 € | 107 737 € | 0 € |
| Food-truck | 0 € | 80 094 € | 0 € |
| Greentech — efficacité énergétique | 75 336 € | 87 542 € | 81 927 € |
| Marketplace de services | 36 686 € | 114 253 € | 85 897 € |
| Plombier-chauffagiste | 0 € | 111 789 € | 25 934 € |
| SaaS B2B | 111 179 € | 118 369 € | 113 757 € |
| Salon de coiffure | 217 442 € | 455 478 € | 361 304 € |
| Studio de jeu vidéo | 106 805 € | 113 074 € | 108 452 € |

## Causes de game over

- **CAUCHEMAR (n=100, 60 mois)** — 1200 parties, vivantes : 1132, LIQUIDATION_JUDICIAIRE: 55, RADIATION: 13
- **DECOUVERTE (n=100, 60 mois)** — 1200 parties, vivantes : 1200, aucun game over
- **REALISTE (n=100, 60 mois)** — 1200 parties, vivantes : 1171, LIQUIDATION_JUDICIAIRE: 27, RADIATION: 2

## Seeds aberrantes et morts précoces (≤ 12 mois)

- CAUCHEMAR (n=100, 60 mois) / **Food-truck** : morts précoces 0, seeds à rejouer : 1041, 1009, 1034, 1014, 1030
- CAUCHEMAR (n=100, 60 mois) / **E-commerce de niche** : morts précoces 0, seeds à rejouer : 1074, 1008, 1056, 1047, 1002
- CAUCHEMAR (n=100, 60 mois) / **Atelier de découpe laser** : morts précoces 0, seeds à rejouer : 1064
- CAUCHEMAR (n=100, 60 mois) / **Plombier-chauffagiste** : morts précoces 0, seeds à rejouer : 1078, 1052, 1015, 1040, 1064
- CAUCHEMAR (n=100, 60 mois) / **Maraîchage bio & circuits courts** : morts précoces 0, seeds à rejouer : 1017, 1068, 1097, 1009, 1016
- REALISTE (n=100, 60 mois) / **Food-truck** : morts précoces 0, seeds à rejouer : 1067, 1037
- REALISTE (n=100, 60 mois) / **E-commerce de niche** : morts précoces 0, seeds à rejouer : 1068, 1052, 1035, 1037, 1094
- REALISTE (n=100, 60 mois) / **Maraîchage bio & circuits courts** : morts précoces 0, seeds à rejouer : 1052, 1021, 1005, 1015, 1035
