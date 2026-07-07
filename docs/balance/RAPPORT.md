# RAPPORT D'ÉQUILIBRAGE — agrégat des simulations

Runs agrégés : 3 (source : `docs/balance/simulate-*.json`, générés par `npm run simulate`).

## Runs

- `simulate-cauchemar-100.json` — CAUCHEMAR (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **96 %**
- `simulate-decouverte-100.json` — DECOUVERTE (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **100 %**
- `simulate-realiste-100.json` — REALISTE (n=100, 60 mois), seeds 1000+, survie médiane à l'horizon : **99 %**

## Survie à l'horizon par archétype × difficulté

| Archétype | CAUCHEMAR (n=100, 60 mois) | DECOUVERTE (n=100, 60 mois) | REALISTE (n=100, 60 mois) |
|---|---|---|---|
| Maraîchage bio & circuits courts | 93 % | 100 % | 99 % |
| Atelier de découpe laser | 100 % | 100 % | 99 % |
| Boulangerie artisanale | 100 % | 100 % | 100 % |
| Conseil B2B | 41 % | 92 % | 97 % |
| E-commerce de niche | 98 % | 100 % | 100 % |
| Food-truck | 99 % | 100 % | 100 % |
| Greentech — efficacité énergétique | 83 % | 97 % | 85 % |
| Marketplace de services | 100 % | 33 % | 90 % |
| Plombier-chauffagiste | 86 % | 100 % | 99 % |
| SaaS B2B | 23 % | 93 % | 47 % |
| Salon de coiffure | 100 % | 100 % | 100 % |
| Studio de jeu vidéo | 58 % | 63 % | 74 % |

## Score Empire médian par archétype × difficulté

| Archétype | CAUCHEMAR (n=100, 60 mois) | DECOUVERTE (n=100, 60 mois) | REALISTE (n=100, 60 mois) |
|---|---|---|---|
| Maraîchage bio & circuits courts | 0 € | 43 836 € | 0 € |
| Atelier de découpe laser | 0 € | 0 € | 31 575 € |
| Boulangerie artisanale | 72 124 € | 138 582 € | 136 216 € |
| Conseil B2B | 0 € | 104 074 € | 51 569 € |
| E-commerce de niche | 0 € | 105 588 € | 0 € |
| Food-truck | 18 528 € | 140 243 € | 39 615 € |
| Greentech — efficacité énergétique | 0 € | 0 € | 0 € |
| Marketplace de services | 40 250 € | 0 € | 70 113 € |
| Plombier-chauffagiste | 17 583 € | 115 759 € | 3 649 € |
| SaaS B2B | 0 € | 14 037 € | 0 € |
| Salon de coiffure | 229 667 € | 472 059 € | 372 874 € |
| Studio de jeu vidéo | 0 € | 0 € | 15 003 € |

## Causes de game over

- **CAUCHEMAR (n=100, 60 mois)** — 1200 parties, vivantes : 981, RADIATION: 206, LIQUIDATION_JUDICIAIRE: 13
- **DECOUVERTE (n=100, 60 mois)** — 1200 parties, vivantes : 1078, RADIATION: 117, LIQUIDATION_JUDICIAIRE: 5
- **REALISTE (n=100, 60 mois)** — 1200 parties, vivantes : 1090, RADIATION: 103, LIQUIDATION_JUDICIAIRE: 7

## Seeds aberrantes et morts précoces (≤ 12 mois)

- CAUCHEMAR (n=100, 60 mois) / **Food-truck** : morts précoces 0, seeds à rejouer : 1037
- CAUCHEMAR (n=100, 60 mois) / **E-commerce de niche** : morts précoces 0, seeds à rejouer : 1035, 1034
- CAUCHEMAR (n=100, 60 mois) / **SaaS B2B** : morts précoces 0, seeds à rejouer : 1022, 1068, 1041, 1042, 1034
- CAUCHEMAR (n=100, 60 mois) / **Conseil B2B** : morts précoces 0, seeds à rejouer : 1037, 1008, 1052, 1049, 1056
- CAUCHEMAR (n=100, 60 mois) / **Plombier-chauffagiste** : morts précoces 0, seeds à rejouer : 1008, 1034, 1067, 1004, 1041
- CAUCHEMAR (n=100, 60 mois) / **Greentech — efficacité énergétique** : morts précoces 0, seeds à rejouer : 1034, 1037, 1052, 1077, 1021
- CAUCHEMAR (n=100, 60 mois) / **Maraîchage bio & circuits courts** : morts précoces 0, seeds à rejouer : 1035, 1015, 1094, 1047, 1034
- CAUCHEMAR (n=100, 60 mois) / **Studio de jeu vidéo** : morts précoces 0, seeds à rejouer : 1037, 1049, 1052, 1040, 1008
- DECOUVERTE (n=100, 60 mois) / **SaaS B2B** : morts précoces 0, seeds à rejouer : 1061, 1037, 1012, 1057, 1028
- DECOUVERTE (n=100, 60 mois) / **Conseil B2B** : morts précoces 0, seeds à rejouer : 1068, 1055, 1090, 1070, 1097
- DECOUVERTE (n=100, 60 mois) / **Marketplace de services** : morts précoces 0, seeds à rejouer : 1005, 1023, 1035, 1041, 1037
- DECOUVERTE (n=100, 60 mois) / **Greentech — efficacité énergétique** : morts précoces 0, seeds à rejouer : 1092, 1005, 1086
- DECOUVERTE (n=100, 60 mois) / **Studio de jeu vidéo** : morts précoces 0, seeds à rejouer : 1042, 1069, 1084, 1088, 1056
- REALISTE (n=100, 60 mois) / **SaaS B2B** : morts précoces 0, seeds à rejouer : 1035, 1037, 1015, 1021, 1054
- REALISTE (n=100, 60 mois) / **Atelier de découpe laser** : morts précoces 0, seeds à rejouer : 1037
- REALISTE (n=100, 60 mois) / **Conseil B2B** : morts précoces 0, seeds à rejouer : 1037, 1049, 1015
- REALISTE (n=100, 60 mois) / **Plombier-chauffagiste** : morts précoces 0, seeds à rejouer : 1037
- REALISTE (n=100, 60 mois) / **Marketplace de services** : morts précoces 0, seeds à rejouer : 1069, 1042, 1086, 1064, 1019
- REALISTE (n=100, 60 mois) / **Greentech — efficacité énergétique** : morts précoces 0, seeds à rejouer : 1066, 1009, 1001, 1034, 1002
- REALISTE (n=100, 60 mois) / **Maraîchage bio & circuits courts** : morts précoces 0, seeds à rejouer : 1037
- REALISTE (n=100, 60 mois) / **Studio de jeu vidéo** : morts précoces 0, seeds à rejouer : 1023, 1050, 1094, 1031, 1060
