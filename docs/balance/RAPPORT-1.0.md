# RAPPORT D'ÉQUILIBRAGE 1.0 — campagne de release (P9)

Campagne : **12 archétypes × 3 difficultés × 100 seeds** (seeds 1000-1099), horizon **60 mois**
(mode SPRINT), politique heuristique jouable de `scripts/simulate.ts` — soit **3 600 parties**
et 216 000 tours résolus. Scénario : créateur avec ARE (40 €/j, 24 mois de droits), statut de
départ recommandé par archétype. Générée le 2026-07-10, moteur à 1 519 tests verts.

Sources brutes : `simulate-{decouverte,realiste,cauchemar}-100.{json,md}` (régénérées),
agrégat : `RAPPORT.md`.

## Cibles de design (spec)

- DECOUVERTE ≥ 95 % de survie à M60 — **tenue : 100 % sur les 12 archétypes** ;
- DECOUVERTE jamais plus mortelle que CAUCHEMAR pour un même archétype — **tenue partout**
  (l'anomalie `marketplace-services` 37 % DEC vs 100 % CAU est corrigée à la racine) ;
- REALISTE 70-90 %, CAUCHEMAR 40-70 % — tenues pour les archétypes à forte variance
  (agro-bio 78/60), dépassées vers le haut ailleurs : le bot est un joueur défensif quasi
  optimal (voir « Anomalies restantes »).

## Survie à M60 par archétype × difficulté (S@60, n=100)

| Archétype | DECOUVERTE | REALISTE | CAUCHEMAR | Verdict |
|---|---|---|---|---|
| Food-truck | 100 % | 98 % | 93 % | ordonné, mortalité tardive réelle |
| E-commerce de niche | 100 % | 95 % | 87 % | ordonné, BFR de stock mordant |
| SaaS B2B | 100 % | 100 % | 100 % | solo sûr — croissance = acte III (levée) |
| Atelier de découpe laser | 100 % | 100 % | 99 % | sûr, tréso sous pression (60 j) |
| Conseil B2B | 100 % | 100 % | 100 % | corrigé (était 72/17/0) |
| Salon de coiffure | 100 % | 100 % | 100 % | archétype « facile » assumé (comptant) |
| Plombier-chauffagiste | 100 % | 100 % | 93 % | ordonné, radiations CAUCHEMAR |
| Boulangerie artisanale | 100 % | 100 % | 100 % | archétype « facile » assumé (comptant) |
| Marketplace de services | 100 % | 100 % | 100 % | **anomalie d'inversion corrigée** (était 37/90/100) |
| Greentech — efficacité énergétique | 100 % | 100 % | 100 % | corrigé (était 96/88/92, inversé REA/CAU) |
| Maraîchage bio & circuits courts | 100 % | 78 % | 60 % | **dans les fourchettes spec — référence** |
| Studio de jeu vidéo | 100 % | 100 % | 100 % | corrigé (était 60/67/58, quasi inversé) |

Survie médiane tous archétypes à M60 : 100 % / 100 % / 100 %.

## Trésorerie à M60 — médiane (p10 / p90), difficulté REALISTE

| Archétype | Tréso M60 méd. | p10 | p90 | CA annuel méd. |
|---|---|---|---|---|
| Food-truck | 37 758 € | 7 279 € | 70 475 € | 140 289 € |
| E-commerce de niche | 24 426 € | −2 577 € | 57 946 € | 167 893 € |
| SaaS B2B | 81 398 € | 72 410 € | 88 204 € | 66 861 € |
| Atelier de découpe laser | 108 397 € | 26 600 € | 144 408 € | 274 987 € |
| Conseil B2B | 22 254 € | 11 988 € | 34 198 € | 65 812 € |
| Salon de coiffure | 224 803 € | 184 747 € | 271 595 € | 187 207 € |
| Plombier-chauffagiste | 56 134 € | 24 906 € | 84 799 € | 228 394 € |
| Boulangerie artisanale | 115 004 € | 95 182 € | 130 015 € | 132 351 € |
| Marketplace de services | 76 869 € | 63 383 € | 91 799 € | 67 853 € |
| Greentech | 94 235 € | 83 083 € | 102 921 € | 131 362 € |
| Maraîchage bio | 1 215 € | −3 799 € | 27 622 € | 153 832 € |
| Studio de jeu vidéo | 80 993 € | 73 005 € | 88 054 € | 74 547 € |

(p10/p90 complets par difficulté dans les JSON. En CAUCHEMAR les p10 de food-truck, ecom,
plombier et agro passent sous zéro : le découvert autorisé travaille — voulu.)

## Distribution des scores Empire (médiane, p90 entre parenthèses — REALISTE)

SaaS 113 757 € (129 308) · Coiffure 361 304 € (447 678) · Boulangerie 132 349 € (167 078) ·
Marketplace 85 897 € (115 933) · Greentech 81 927 € (98 790) · Studio 108 452 € (122 101) ·
Laser 38 409 € (109 108) · Plombier 25 934 € (98 217) · Conseil 10 943 € (35 143) ·
Food-truck 0 € (37 144) · E-commerce 0 € (0) · Agro 0 € (0).

Le score V1 (valorisation 4 × EBITDA annualisé, plancher 0) écrase à 0 les archétypes dont
le résultat de l'année en cours est déficitaire au moment de la photo (saisonnalité de fin
d'année pour ecom/agro) : lecture à croiser avec la trésorerie, pas un indicateur seul.

## Causes de game over (3 600 parties)

- DECOUVERTE : **0 game over** (1 200/1 200 vivantes).
- REALISTE : 29 morts — LJ 27 (food-truck 2, ecom 5, agro 20), RADIATION 2 (agro).
- CAUCHEMAR : 68 morts — LJ 55 (food-truck 7, ecom 11, plombier 2, agro 35),
  RADIATION 13 (ecom 2, laser 1, plombier 5, agro 5).
- Zéro ABANDON, zéro assignation non méritée : toutes les LJ passent par ≥ 2 mois de
  cessation de paiements documentée dans l'échéancier.

## Morts injustes (game over sans décision évitable)

**Aucune détectée** : 0 mort ≤ 12 mois sur 3 600 parties (seuil `SEUIL_MORT_PRECOCE_MOIS`) ;
la première mort de toute la campagne tombe à M36 (agro CAUCHEMAR). Seeds aberrantes
rejouées à la sonde (agro 1004 CAU, agro 1035 DEC, conseil 1001 REA avant correctif) : les
morts tardives sont des spirales lisibles de 12-20 mois (sous-activité hivernale × masse
salariale, BFR de stock, retards B2B 60 j) avec plusieurs contre-mesures jouables (prix,
licenciement, CDD saisonnier, prêt de trésorerie, relances) — le bot défensif n'en joue
qu'une partie.

## Atteinte des actes

| Archétype | Acte ≥ II (DEC / REA / CAU) | Acte ≥ III |
|---|---|---|
| Plombier | 100 % / 100 % / 100 % (sortie micro, CA > plafond) | 0 % |
| E-commerce | 91 % / 32 % / 0 % (plafond ventes 188,7 k€) | 0 % |
| Agro-bio | 9 % / 0 % / 0 % | 0 % |
| Food-truck | 3 % / 0 % / 0 % | 0 % |
| Les 8 autres | 0 % (SASU au réel : l'acte II exige 10 salariés ; solo plafonné) | 0 % |

L'acte II n'est atteint que par dépassement du plafond micro. **0 % d'acte III par
construction** : la politique headless ne joue ni les levées de fonds ni les embauches en
pool — c'est une limite du BOT (documentée dans LIMITES.md), pas du jeu (les tests
d'intégration acte III-V couvrent ces mécaniques par ailleurs).

## Ajustements faits (avant → après)

1. **Politique d'embauche du bot** (`scripts/simulate.ts`, POLITIQUE_DESIGN — paramètre de
   BOT/DESIGN, aucun paramètre légal) : embauche seulement si la marge NETTE d'un salarié à
   pleine capacité (capacité × prix × marge brute, − prélèvements micro proportionnels au CA
   en IR_MICRO via `calcMicroSocial`) couvre **1,1 × son coût employeur** projeté
   (`coutEmployeur`, fonction moteur). Licenciement symétrique à 1,0 (hystérésis de 10 %) :
   marge nette facturée 3 mois < coût chargé de l'équipe 3 mois (l'ancien critère « CA <
   masse brute » ne se déclenchait jamais).
   - Effet : marketplace 37→100 DEC, saas 46→100 REA / 24→100 CAU, greentech 88→100 REA,
     studio 60→100 DEC, conseil 17→100 REA / 0→100 CAU, plombier 64→93 CAU.
2. **Métrique `acteMax`/`atteinteActes`** ajoutée au runner et au markdown généré.
3. **`src/data/archetypes.ts` : AUCUN changement net.** Un ajustement des coûts fixes du
   conseil-b2b (2 850 → 2 300/2 500/2 650/2 750) a été essayé puis ANNULÉ : la mortalité
   venait à 100 % de l'embauche micro déficitaire, pas des coûts fixes (à 2 850 avec la
   politique corrigée : 100 % de survie partout). SIM_DESIGN, DIFFICULTES, segments,
   élasticités : intouchés. Goldens T1-T22 et paramètres légaux : intouchés (R1).

## Anomalies restantes (documentées, non bloquantes)

1. **Survie REALISTE/CAUCHEMAR au-dessus des fourchettes spec pour 9-10 archétypes.** Le bot
   corrigé est un joueur défensif quasi optimal (signe toutes ses déclarations, ne fraude
   jamais, n'embauche que rentable, rémunération prudente 60 % du flux net). Les fourchettes
   70-90/40-70 visent un joueur moyen : le même bot AVEC l'erreur classique (embauche
   insoutenable, la politique d'avant) retombe dedans ou en dessous — le jeu punit les
   erreurs, pas la prudence. Vouloir 40-70 % de survie CAUCHEMAR pour le bot défensif
   exigerait de déplacer le break-even structurel du solo : la survie d'une cohorte bascule
   alors de ~100 % à ~0-20 % sur une plage de coûts de ±150 €/mois (effet falaise mesuré sur
   conseil-b2b : 2 750 → 100 %, 2 850 + embauche → 17 %) — morts de cohorte « injustes »,
   contraires à la philosophie (« la conjoncture n'est jamais une excuse »).
2. **Leviers non utilisés volontairement** : `DIFFICULTES` est verrouillé par
   `tests/data/archetypes.test.ts` comme « valeurs exactes du cahier des charges » (hors
   périmètre balance-bot) ; les pondérations d'événements et SIM_DESIGN durciraient
   DECOUVERTE avec le reste.
3. **Archétypes « faciles » assumés** (coiffure, boulangerie) : encaissement comptant, faible
   saisonnalité — 100 % partout, tréso médiane 75-284 k€. Une difficulté par la variance
   (événements dédiés plus mordants) serait le bon levier post-1.0 si souhaité.
4. **Croissance salariale non rentable en actes I-II pour saas/marketplace/studio/greentech**
   (capacité/salarié × prix × marge < coût employeur au brut par défaut) : cohérent avec leur
   chemin de scale (SASU → levée → acte III), mais un joueur qui embauche en CDI au brut par
   défaut y perd structurellement — matière à pédagogie (événement/codex) plutôt qu'à
   recalibrage.
5. **Mandat EC / échéances nouvelles** : le bot ne souscrit jamais le mandat (`mandatEC.actif`
   n'est posé que par décision explicite — aucune mort par honoraires impayés possible) et
   signe tous les plis au pré-rempli (`signerToutParapheur`), pièges CAUCHEMAR exclus par le
   moteur ; CFE/1447-C/CA12/solde IS sont armés et payés via l'échéancier. Vérifié sur les
   3 600 parties : zéro radiation par manquement déclaratif.

## Reproduction

```bash
npm run simulate -- --n 100 --mois 60 --difficulte DECOUVERTE --seed 1000
npm run simulate -- --n 100 --mois 60 --difficulte REALISTE   --seed 1000
npm run simulate -- --n 100 --mois 60 --difficulte CAUCHEMAR  --seed 1000
npm run balance-report
```
