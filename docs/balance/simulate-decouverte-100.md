# Simulation d'équilibrage — DECOUVERTE

- Parties : **100 par archétype** (archetype = all), horizon **60 mois**, seeds 1000 à 1099.
- Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de départ recommandé par archétype.
- Politique : heuristique jouable documentée dans `scripts/simulate.ts` (POLITIQUE_DESIGN).
- **Survie médiane tous archétypes à 60 mois : 100 %**

## Synthèse par archétype

| Archétype | S@12 | S@24 | S@36 | S@48 | S@60 | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Acte ≥ II | Acte ≥ III | Game over |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Food-truck | 100 % | 100 % | 100 % | 100 % | 100 % | 92 986 € (67 603 € / 130 283 €) | 166 396 € | 80 094 € (17 600 € / 146 127 €) | 3 % | 0 % | aucune |
| E-commerce de niche | 100 % | 100 % | 100 % | 100 % | 100 % | 128 303 € (56 100 € / 168 452 €) | 207 113 € | 107 737 € (0 € / 174 157 €) | 91 % | 0 % | aucune |
| SaaS B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 87 008 € (80 120 € / 93 627 €) | 67 157 € | 118 369 € (106 407 € / 133 162 €) | 0 % | 0 % | aucune |
| Atelier de découpe laser | 100 % | 100 % | 100 % | 100 % | 100 % | 116 585 € (59 335 € / 162 015 €) | 327 127 € | 16 472 € (0 € / 123 788 €) | 0 % | 0 % | aucune |
| Conseil B2B | 100 % | 100 % | 100 % | 100 % | 100 % | 28 345 € (17 974 € / 38 909 €) | 65 881 € | 16 914 € (0 € / 38 655 €) | 0 % | 0 % | aucune |
| Salon de coiffure | 100 % | 100 % | 100 % | 100 % | 100 % | 284 167 € (251 496 € / 326 600 €) | 229 542 € | 455 478 € (365 993 € / 574 160 €) | 0 % | 0 % | aucune |
| Plombier-chauffagiste | 100 % | 100 % | 100 % | 100 % | 100 % | 99 920 € (71 729 € / 124 073 €) | 272 831 € | 111 789 € (21 850 € / 169 523 €) | 100 % | 0 % | aucune |
| Boulangerie artisanale | 100 % | 100 % | 100 % | 100 % | 100 % | 117 643 € (84 068 € / 147 172 €) | 160 803 € | 120 602 € (51 930 € / 183 505 €) | 0 % | 0 % | aucune |
| Marketplace de services | 100 % | 100 % | 100 % | 100 % | 100 % | 93 979 € (84 809 € / 101 732 €) | 76 969 € | 114 253 € (93 776 € / 129 350 €) | 0 % | 0 % | aucune |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | 100 % | 100 % | 101 349 € (91 707 € / 109 728 €) | 131 818 € | 87 542 € (70 240 € / 103 528 €) | 0 % | 0 % | aucune |
| Maraîchage bio & circuits courts | 100 % | 100 % | 100 % | 100 % | 100 % | 46 837 € (16 530 € / 77 092 €) | 186 071 € | 4 092 € (0 € / 62 218 €) | 9 % | 0 % | aucune |
| Studio de jeu vidéo | 100 % | 100 % | 100 % | 100 % | 100 % | 86 999 € (78 887 € / 93 738 €) | 74 861 € | 113 074 € (99 022 € / 128 091 €) | 0 % | 0 % | aucune |

## Seeds aberrantes à rejouer

- Aucune partie perdue sur cet horizon.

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
