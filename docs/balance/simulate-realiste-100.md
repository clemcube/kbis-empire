# Simulation d'équilibrage — REALISTE

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 100 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Acte ≥ II | Acte ≥ III | Game over |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 100 % | 98 % | 37 758 € (7 279 € / 70 475 €) | 140 289 € | 0 € (0 € / 37 144 €) | 0 % | 0 % | LJ×2 |
| E-commerce de niche | 100 % | 100 % | 100 % | 100 % | 95 % | 24 426 € (-2 577 € / 57 946 €) | 167 893 € | 0 € (0 € / 0 €) | 32 % | 0 % | LJ×5 |
| SaaS B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 81 398 € (72 410 € / 88 204 €) | 66 861 € | 113 757 € (96 538 € / 129 308 €) | 0 % | 0 % | aucune |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 100 % | 108 397 € (26 600 € / 144 408 €) | 274 987 € | 38 409 € (0 € / 109 108 €) | 0 % | 0 % | aucune |
| Conseil B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 22 254 € (11 988 € / 34 198 €) | 65 812 € | 10 943 € (0 € / 35 143 €) | 0 % | 0 % | aucune |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 224 803 € (184 747 € / 271 595 €) | 187 207 € | 361 304 € (259 669 € / 447 678 €) | 0 % | 0 % | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 100 % | 100 % | 56 134 € (24 906 € / 84 799 €) | 228 394 € | 25 934 € (0 € / 98 217 €) | 100 % | 0 % | aucune |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 115 004 € (95 182 € / 130 015 €) | 132 351 € | 132 349 € (69 471 € / 167 078 €) | 0 % | 0 % | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 100 % | 100 % | 76 869 € (63 383 € / 91 799 €) | 67 853 € | 85 897 € (60 276 € / 115 933 €) | 0 % | 0 % | aucune |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | 100 % | 100 % | 94 235 € (83 083 € / 102 921 €) | 131 362 € | 81 927 € (63 840 € / 98 790 €) | 0 % | 0 % | aucune |
| Maraîchage bio & circuits courts | 100 % | 100 % | 100 % | 98 % | 78 % | 1 215 € (-3 799 € / 27 622 €) | 153 832 € | 0 € (0 € / 0 €) | 0 % | 0 % | LJ×20, radiation×2 |
| Studio de jeu vidéo | 100 % | 100 % | 100 % | 100 % | 100 % | 80 993 € (73 005 € / 88 054 €) | 74 547 € | 108 452 € (92 614 € / 122 101 €) | 0 % | 0 % | aucune |

## Seeds aberrantes à rejouer

- **Food-truck** : 1037 (mort mois 60, LIQUIDATION_JUDICIAIRE), 1067 (mort mois 52, LIQUIDATION_JUDICIAIRE)
- **E-commerce de niche** : 1035 (mort mois 57, LIQUIDATION_JUDICIAIRE), 1037 (mort mois 60, LIQUIDATION_JUDICIAIRE), 1052 (mort mois 55, LIQUIDATION_JUDICIAIRE), 1068 (mort mois 54, LIQUIDATION_JUDICIAIRE), 1094 (mort mois 60, LIQUIDATION_JUDICIAIRE)
- **Maraîchage bio & circuits courts** : 1005 (mort mois 50, LIQUIDATION_JUDICIAIRE), 1015 (mort mois 52, LIQUIDATION_JUDICIAIRE), 1021 (mort mois 43, LIQUIDATION_JUDICIAIRE), 1035 (mort mois 52, LIQUIDATION_JUDICIAIRE), 1052 (mort mois 40, LIQUIDATION_JUDICIAIRE)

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
