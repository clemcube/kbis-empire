# LIMITES.md — approximations assumées et périmètre simplifié

Règle R8 : tout paramètre incertain est marqué `// APPROX` dans `src/data/` et documenté ici.
On simplifie le **périmètre**, jamais les **valeurs** légales connues.

## Fiscal / social (P1)

- **CFP & taxes consulaires micro** : fourchettes officielles (0,1-0,3 % / 0,015-0,48 %) encodées
  par profil (commerçant / artisan / libéral) — valeurs point par profil, pas de variation
  départementale.
- **Versement libératoire** : seuil RFR N-2 ≈ 28 800 €/part (paramètre `// APPROX`).
- **Barème IR 2026** (revenus 2025, indexation +0,9 %) : seuils ≈ arrondis (11 600 / 29 580 /
  84 580 / 181 920). Décote : paramètres 2025 reconduits `// APPROX`. Plafonnement du quotient
  familial non modélisé (le fondateur est imposé à 1-2 parts dans le jeu).
- **Meublé de tourisme non classé** : abattement 30 % (hors annexe A1, valeur LF 2024 reconduite
  `// APPROX`) ; cotisations alignées sur SERVICES_BIC.
- **TNS 2026** : modèle détaillé par cotisation (maladie, retraite base/complémentaire,
  invalidité-décès, AF, CSG-CRDS sur revenu + cotisations) avec la réforme d'assiette 01/01/2026
  (abattement 26 % borné). Taux calibrés `// APPROX` : le total atterrit à ~41-45 % du revenu net
  selon le niveau, légèrement sous la fourchette indicative 44-46 % de l'annexe A5 (qui date
  d'avant réforme). Cotisations minimales forfaitisées à ≈ 1 200 €/an.
- **Charges salariales** : 22 % flat `// APPROX` (le SMIC net officiel 1 443,11 € est stocké en
  donnée d'affichage ; le modèle flat donne ≈ 1 422 € — écart assumé).
- **Courbe patronale** : points calibrés (SMIC ≈ 10,5 % → 1,6 SMIC ≈ 42 %) interpolés
  linéairement, réduction générale réformée 2026 incluse dans la calibration.
- **Apprenti** : grille de rémunération simplifiée par année de contrat (43/53/67 % SMIC),
  sans dimension âge.
- **CFE** : base minimale communale = paramètre borné 240-7 700 € tiré par seed, pas de taux
  communal réel.
- **Taux BCE (pénalités de retard)** : 2,15 % `// APPROX`, paramètre semestriel.
- **CA3** : jour d'échéance par défaut 20 (fourchette légale 15-24 selon situation).
- **ARE cumul partiel** : règle des 70 % simplifiée (jours non indemnisables = 0,7 × rému / AJ).
- **Relance impayés** : seuils 15/30/60 jours calibrés `// APPROX` (pratique, pas de délai légal).
- **Option barème dividendes** : CSG déductible 6,8 % non modélisée.
- **CAC (seuils 2 des 3)** : 5 M€ bilan / 10 M€ CA / 50 salariés `// APPROX à vérifier décret 2024`.
- **CSRD** : seuils Omnibus UE en cours de réforme → config `{ employés: 1000, ca: 450 M€ }`.
- **International (countries2026.ts)** : tout le fichier est `// APPROX config` par nature
  (IS moyens, charges moyennes, retenues conventionnelles, volatilités de change, bornes de prix
  de transfert, intensités carbone CBAM).

## Périmètre

- Année légale figée : 2026 (pas d'évolution des barèmes en cours de partie, sauf trajectoires
  déjà votées : CVAE 2027/2028, facturation électronique 2027).
- Impôts non modélisés à ce stade : taxe foncière, TVS/TAVS, C3S — à évaluer en P4-P5.
