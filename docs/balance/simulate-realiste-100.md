# Simulation d'équilibrage — REALISTE

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 99 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Game over |
|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 100 % | 100 % | 65 654 € (39 245 € / 95 225 €) | 143 303 € | 39 615 € (0 € / 107 275 €) | aucune |
| E-commerce de niche | 100 % | 100 % | 100 % | 100 % | 100 % | 47 724 € (21 308 € / 91 258 €) | 166 560 € | 0 € (0 € / 31 987 €) | aucune |
| SaaS B2B | 100 % | 100 % | 100 % | 73 % | 47 % | -668 € (-1 913 € / 12 255 €) | 96 221 € | 0 € (0 € / 968 €) | radiation×52, LJ×1 |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 99 % | 103 443 € (11 020 € / 142 259 €) | 268 898 € | 31 575 € (0 € / 98 688 €) | radiation×1 |
| Conseil B2B | 100 % | 100 % | 100 % | 100 % | 97 % | 36 338 € (2 362 € / 67 866 €) | 124 191 € | 51 569 € (0 € / 118 492 €) | radiation×3 |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 231 862 € (191 625 € / 270 646 €) | 192 856 € | 372 874 € (275 095 € / 445 182 €) | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 100 % | 99 % | 46 774 € (13 628 € / 84 826 €) | 211 708 € | 3 649 € (0 € / 84 079 €) | radiation×1 |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 117 257 € (94 361 € / 132 149 €) | 134 479 € | 136 216 € (81 082 € / 164 917 €) | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 96 % | 90 % | 72 842 € (-2 168 € / 88 872 €) | 67 494 € | 70 113 € (0 € / 101 442 €) | radiation×9, LJ×1 |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | 89 % | 85 % | 48 732 € (-4 465 € / 80 344 €) | 199 173 € | 0 € (0 € / 28 173 €) | radiation×10, LJ×5 |
| Maraîchage bio & circuits courts | 100 % | 100 % | 100 % | 100 % | 99 % | 28 297 € (2 160 € / 60 089 €) | 154 800 € | 0 € (0 € / 38 557 €) | radiation×1 |
| Studio de jeu vidéo | 100 % | 100 % | 81 % | 74 % | 74 % | 33 083 € (-1 105 € / 54 154 €) | 125 568 € | 15 003 € (0 € / 63 817 €) | radiation×26 |

## Seeds aberrantes à rejouer

- **SaaS B2B** : 1015 (mort mois 41, LIQUIDATION_JUDICIAIRE), 1021 (mort mois 42, RADIATION), 1035 (mort mois 39, RADIATION), 1037 (mort mois 39, RADIATION), 1054 (mort mois 42, RADIATION)
- **Atelier de découpe laser** : 1037 (mort mois 54, RADIATION)
- **Conseil B2B** : 1015 (mort mois 60, RADIATION), 1037 (mort mois 50, RADIATION), 1049 (mort mois 56, RADIATION)
- **Plombier-chauffagiste** : 1037 (mort mois 56, RADIATION)
- **Marketplace de services** : 1019 (mort mois 50, RADIATION), 1042 (mort mois 42, RADIATION), 1064 (mort mois 45, RADIATION), 1069 (mort mois 41, RADIATION), 1086 (mort mois 43, LIQUIDATION_JUDICIAIRE)
- **Greentech — efficacité énergétique** : 1001 (mort mois 42, RADIATION), 1002 (mort mois 43, RADIATION), 1009 (mort mois 41, RADIATION), 1034 (mort mois 42, RADIATION), 1066 (mort mois 37, LIQUIDATION_JUDICIAIRE)
- **Maraîchage bio & circuits courts** : 1037 (mort mois 57, RADIATION)
- **Studio de jeu vidéo** : 1023 (mort mois 25, RADIATION), 1031 (mort mois 27, RADIATION), 1050 (mort mois 26, RADIATION), 1060 (mort mois 27, RADIATION), 1094 (mort mois 26, RADIATION)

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
