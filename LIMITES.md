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

## Précisions moteur (P1) — comportements aux bornes et simplifications

- **micro-social** : le flag `acre` s'applique à tout le CA passé à `calcMicroSocial` — c'est la
  boucle de jeu qui découpe la période d'exonération (4 trimestres). Modalités d'option du
  versement libératoire (date limite 30/09, majoration par demi-part) non modélisées.
- **franchise TVA** : la bascule immédiate exige que l'appelant fournisse la date de
  franchissement du seuil majoré (contrat annexe B/T6). Comparaisons strictes aux seuils :
  CA exactement égal au seuil = franchise maintenue. CA12/solde du réel simplifié non modélisés.
- **IS** : montant de chaque acompte = IS N-1 / nombre d'échéances (4 dates ⇒ 25 %).
- **IR** : CEHR et contribution différentielle hauts revenus non modélisées.
- **dividendes au barème** : TMI unique fourni en entrée (pas de recalcul du barème complet) ;
  mode BAREME sans TMI ⇒ 0 % IR (prélèvements sociaux seuls).
- **CFE** : l'exonération CA ≤ 5 000 € prime sur la réduction de première année ; pas de prorata
  temporis.
- **TNS** : la CSG est assise sur les cotisations après réduction ACRE (l'exonération réduit donc
  la CSG — simplification) ; cotisation minimale globale unique, pas de minimales par branche.
- **coût employeur** : courbe patronale unique quelle que soit la taille (pas de FNAL/versement
  mobilité différenciés — versement mobilité arrive avec les seuils P4) ; apprenti : pas
  d'exonération patronale spécifique (courbe générale appliquée).
- **ARCE** : deux versements égaux, sans la déduction de 3 % retraite complémentaire ni le
  décalage de 6 mois du second versement. **ARE cumul** : pas de plafond au salaire de référence.
- **pénalités de retard** : indemnité forfaitaire renvoyée dès j ≥ 0 (contrat T10) ; intérêts
  linéaires sans capitalisation ; le plafonnement d'un délai négocié illégal est silencieux
  (pas d'amende administrative modélisée).

## Précisions moteur (P2) — trésorerie, BFR, prêts (engine/finance/)

- **Jour URSSAF** : `LEGAL_FR_2026.echeancesSociales.jourUrssaf` (= 5, `// APPROX`) — le jour
  légal d'exigibilité URSSAF/DSN est le 5 ou le 15 selon l'effectif et la périodicité de paie ;
  le 5 est retenu sans différenciation.
- **Jours de convention de jeu** (pas des dates légales) : loyer + charges fixes le 1er,
  mensualités de prêt le 10, pénalités le 25, salaires + rémunération du fondateur le 28,
  assurance annuelle payée en janvier. Les dates LÉGALES (acomptes IS le 15 des mois 3/6/9/12,
  CFE le 15/12, TVA le 20) sont lues depuis `LEGAL_FR_2026`.
- **Charges sociales « du mois précédent »** : calculées sur l'effectif COURANT (APPROX effectif
  stable d'un mois sur l'autre) ; au mois 1 elles portent donc sur l'effectif initial.
- **SARL** : gérance majoritaire supposée en actes I-II → fondateur traité en TNS.
- **Cotisations TNS mensuelles** : lissage rému × 12 → total ÷ 12, sans régularisation N+1 ;
  à rémunération nulle, la cotisation minimale annuelle s'applique (÷ 12).
- **Assimilé salarié** : rému stockée = net versé, cotisations = net × `chargesSurNetDefaut`
  (paramètre APPROX de A5) ; 0 rému = 0 cotisation.
- **Apprenti** : charges URSSAF = cotisations salariales (au-delà du plafond d'exonération)
  + courbe patronale générale ; l'aide à l'embauche n'apparaît pas dans l'échéancier
  (c'est un encaissement, géré par la boucle de jeu).
- **TVA réel normal** : crédit de TVA (déductible > collectée) non reporté — échéance omise,
  pas de créance sur l'État. Solde annuel du réel simplifié et solde d'IS (4 mois après
  clôture) non émis par `echeancesDuMois` — à brancher dans le turnResolver.
- **Encaissements clients** : mois de 30 jours (retard += 30 j/tour) ; pénalités de retard
  assises sur le TTC ; probabilité de retard par segment, défaut 0,1 (design) si segment
  introuvable ; `totalTTC` = total encaissé du mois, pénalités incluses.
- **BFR** : fournisseurs payés comptant en P2 (APPROX) → BFR = stocks + créances clients TTC,
  sans dettes fournisseurs ni dettes fiscales/sociales courantes.
- **Projection de trésorerie** : naïve — flux net moyen des 3 derniers rapports appliqué n fois.
- **Prêts** : ratio prudentiel d'octroi montant ≤ 1,5 × CA annualisé (`// APPROX` design, pas
  une règle légale) ; un seul prêt bancaire à la fois ; prêt d'honneur borné aux 1 000-90 000 €
  légaux et taux 0 ; taux bancaire par défaut = milieu de la fourchette légale 3,5-4,5 %.

## Précisions moteur (P2) — événements (engine/events/ + data/events.ts)

- **Acte dérivé de l'effectif** : < 10 salariés → acte 1, sinon acte 2 (approximation P2,
  seuil de design `TIRAGE_EVENEMENTS.seuilEffectifActe2`) — remplacé par la vraie progression
  d'actes dès qu'elle existera.
- **Redressements (contrôles URSSAF/fiscal)** : majoration unique « manquement délibéré » 40 %
  + intérêts `interetRetardMensuel` × 12 mois `// APPROX` (ancienneté moyenne des sommes
  éludées) ; pas de distinction retard simple / manœuvres frauduleuses selon l'historique.
- **CA dissimulé** : cotisations éludées estimées au taux micro-social de la catégorie
  (proxy SERVICES_BIC hors micro) ; TVA éludée au taux de vente courant, montant traité
  comme du HT — `// APPROX`.
- **Contrôle fiscal** : impôt éludé sur le CA dissimulé approximé au taux normal d'IS quel
  que soit le régime réel d'imposition (`// APPROX`).
- **CLIENT_RETARD** : conversion 30 jours ≈ 1 mois de jeu (granularité mensuelle) ; factures
  visées choisies par le RNG parmi les impayées.
- **TRESO_DELTA_PCT_CA_ANNUEL** : assis sur le CA facturé de l'année en cours, à défaut N-1.
- **Archétypes ↔ événements** : les `tags.archetypes` des événements utilisent les clés réelles
  de `ARCHETYPES` (cohérence garantie par `tests/data/coherence.test.ts`). Les ids d'événements
  historiques `freelance-dev-*` sont conservés (ids stables) et retagués vers `conseil-b2b`,
  `saas-b2b` et `studio-jeu-video`.
- **Gratification de stage** : `LEGAL_FR_2026.salaries.gratificationStageMensuelle`
  (= 660 €/mois, `// APPROX` — 4,35 €/h × 151,67 h, minimum légal 2026).

## Précisions moteur (P2) — boucle mensuelle, score, saves (engine/sim/, store/, scripts/)

- **Sortie du régime micro** : `LEGAL_FR_2026.micro.sortieRegimeApresAnneesDepassement` (= 2) —
  deux années civiles consécutives de dépassement du plafond. La bascule se fait en EI au réel
  (IR), la catégorie micro est conservée à titre descriptif (nature d'activité, franchise TVA).
- **Cessation des paiements & liquidation** (paramètres de design `SIM_DESIGN`,
  `src/data/archetypes.ts`) : les 45 j de déclaration + ouverture de la procédure sont ramenés
  à la granularité mensuelle. Deux portes d'entrée en cessation : trésorerie sous le découvert
  autorisé, ou **assignation des créanciers publics** après
  `moisImpayesFiscauxAvantAssignation` (= 3) mois consécutifs avec au moins une échéance
  URSSAF/TVA/IS/CFE impayée (même trésorerie positive). La liquidation tombe après
  `moisCessationAvantLJ` (= 2) mois de cessation ininterrompue SI la situation reste
  insoutenable : sous l'eau, ou encours de pénalités reportées >
  `encoursPenalitesEnMoisDeCharges` (= 3) × (loyer + coûts fixes + salaires nets). La cessation
  se lève seulement quand trésorerie, impayés fiscaux et encours de pénalités sont tous
  redressés.
- **Boule de neige des impayés** : chaque report d'une PENALITE impayée ré-applique la
  majoration de retard déclaratif (`controles.majorationRetardDeclaratif`) — approximation :
  la majoration légale unique devient composée mensuellement, en tenant lieu aussi des
  intérêts de retard (0,20 %/mois réels non modélisés séparément dans l'échéancier).
- **Radiation** : score de légalité à 0 ⇒ game over `RADIATION` (interdiction de gérer —
  `controles.travailDissimule.interdictionDeGerer`). L'érosion vient des impayés
  (−2 par échéance impayée, chaque ligne de pénalité reportée comptant chaque mois) : la
  radiation est donc la mort dominante des spirales d'impayés, avant même la liquidation.
- ~~**Équilibrage observé (simulate 100×60)** : `marketplace-services` meurt PLUS en
  DECOUVERTE (33 %) qu'en CAUCHEMAR (100 %) — politique d'embauche du bot déficitaire quand
  la demande est dopée.~~ **Levée en P9 (campagne 1.0)** : la politique headless n'embauche
  plus que si la masse salariale projetée est soutenable (marge nette d'un salarié à pleine
  capacité ≥ 1,1 × coût employeur, prélèvements micro proportionnels au CA déduits en
  IR_MICRO — `scripts/simulate.ts`, fonctions moteur `coutEmployeur`/`calcMicroSocial`).
  Plus aucune inversion DECOUVERTE/CAUCHEMAR ni mort précoce ≤ 12 mois sur 3 600 parties ;
  voir `docs/balance/RAPPORT-1.0.md`.
- **Campagne d'équilibrage 1.0 (P9)** : le bot headless est un joueur DÉFENSIF quasi optimal
  (signe tout, ne fraude jamais, n'embauche que rentable, rémunération prudente) — sa survie
  REALISTE/CAUCHEMAR (10-12 archétypes à ≥ 93 %) dépasse donc les fourchettes spec pensées
  pour un joueur moyen (70-90 % / 40-70 %). Les fourchettes restent vérifiées « en creux » :
  le même bot AVEC l'erreur classique (embauche insoutenable) retombe dedans ou en dessous
  (conseil-b2b 17 % REALISTE, saas 46 %...). La mortalité résiduelle vient de la variance
  réelle (saisonnalité, BFR, retards B2B) : agro-bio 100/78/60 est la référence de
  calibration. Le bot ne joue pas la croissance d'acte III+ (ni levées ni pools) : l'atteinte
  d'acte III est de 0 % par construction de la politique, pas du jeu.
- **Licenciement** : indemnités de licenciement / préavis non modélisés en P2.
- **Octroi de prêt** : CA annualisé estimé par la banque = dernier mois encaissé × 12.
- ~~**Solde d'IS** : l'IS de l'exercice clos est provisionné dans `isN1` et décaissé via les
  quatre acomptes de l'année suivante — pas de ligne « solde IS » distincte en P2.~~ **Levée
  en P5bis (Guichet réel)** : le solde 2065/2572 est un vrai flux (pli d'avril = IS de
  l'exercice clos − acomptes échus, excédent remboursé) ; `isN1` reste l'assiette des acomptes.
- **TVA déductible** : estimée sur les coûts variables au taux normal (nulle en franchise).
- **Résultat fiscal approché** : CA facturé − coûts variables − marketing − charges
  d'exploitation DUES (même impayées) − intérêts d'emprunt ; les flux exceptionnels
  d'événements ne sont pas retraités.
- **Bascule de franchise TVA** : la TVA ne s'applique qu'aux facturations des mois suivants
  (pas de rétroaction sur les factures du mois de bascule) ; date de franchissement du seuil
  majoré conventionnellement fixée au 15 du mois.
- **Carnet de commandes** : suit le mix segments de la demande du mois, plafonné à 3 mois de
  capacité (demande excédentaire perdue avec alerte).
- **Score V1** : multiple de valorisation design 4 × EBITDA annuel estimé (annualisation du
  résultat cumulé de l'année en cours) ; en janvier, le cumul reflète l'année civile clôturée.
- **Saves (IndexedDB)** : validation structurelle superficielle au chargement (présence des
  clés racines uniquement), pas de schéma complet.
- **simulate (headless)** : la politique n'utilise que des fenêtres ≤ 12 mois d'historique ;
  capacité estimée avec la même formule que le moteur (dupliquée côté script).
- **Taux de TVA par archétype** : taux unique par archétype `// APPROX` — restauration à 10 %
  (alcool à 20 % non ventilé), travaux logement > 2 ans à 10 % (neuf non ventilé), alimentaire
  à 5,5 % (snacking à 10 % non ventilé), rénovation énergétique à 20 % (taux réduit particuliers
  non ventilé) ; le micro-BA agricole est modélisé comme micro-BIC ventes.

## Simulateur de statut & immatriculation (P3 — engine/legal/)

- **Comparatif annuel « année 1 »** : les six lignes simulent le premier exercice complet ;
  l'ACRE couvre donc toute la période simulée (12 mois légaux en société/EI, 4 trimestres en
  micro) — pas de prorata infra-annuel.
- **Versement libératoire** : le RFR N-2 est approximé par le revenu imposable micro du
  scénario ÷ parts (signalé dans les alertes de la ligne MICRO_VL).
- **EI réel / EURL-IR** : point fixe amorti `revenu = bénéfice − cotisationsTNS(revenu)`
  (convergence < 1 €, 60 itérations max — l'amortissement couvre la zone de dégressivité ACRE
  0,75 → 1 PASS où la pente dépasse 1). IR assis sur le bénéfice net de la TOTALITÉ des
  cotisations : la part de CSG non déductible n'est pas réintégrée.
- **EURL-IS** : rémunération nette du gérant par défaut = 50 % du bénéfice (paramètre de
  simulation `// APPROX`, pas une règle légale) ; capital social par défaut 1 000 € ;
  cotisations TNS additionnelles sur la fraction de dividendes > 10 % calculées AU MARGINAL
  (cotis(rému + fraction) − cotis(rému)) et supportées par l'associé (non déduites du résultat
  IS — la boucle circulaire cotisations déductibles ↔ résultat n'est pas modélisée) ; IR au
  barème marginal sur cette fraction, sans abattement de 40 % ni option PFU sur la part IR.
- **SASU** : cotisations = rémunération nette × `chargesSurNetDefaut` (paramètre APPROX A5,
  pas de fiche de paie détaillée) ; IR sur la rémunération nette sans l'abattement forfaitaire
  pour frais professionnels des salariés ; exonération ACRE de l'assimilé salarié non
  modélisée ; dividendes 100 % PFU.
- **Taux réduit d'IS** : supposé acquis pour EURL-IS et SASU (capital entièrement libéré,
  détention personnes physiques) — signalé dans les alertes.
- **tauxPrelevementGlobal** = 1 − net en poche / max(CA − charges, 1) ; les lignes inéligibles
  restent chiffrées à titre informatif (drapeau `eligible` + motif).
- **Seuil d'alerte « plafond micro approché »** : 90 % du plafond (`// APPROX` design).
- **Immatriculation** : fourchettes légales (annonce légale, greffe, honoraires de statuts)
  restituées par leur MILIEU, ligne par ligne ; l'EI au réel est alignée sur la gratuité micro
  du guichet unique.
- **formalites()** : checklist qualitative sans échéancier ; la garantie décennale est
  mentionnée conditionnellement (« pour les activités du bâtiment ») car la fonction ne reçoit
  que le statut, pas l'activité.

## Phase 0, cockpit et store (P3 — src/ui/, src/store/, src/App.tsx)

- **Durée du Sprint** : 60 mois — constante de DESIGN du store (`DUREE_SPRINT_MOIS`,
  `src/store/gameStore.ts`) ; la partie bascule sur l'écran FIN une fois le 60e mois résolu.
  Critère « sprint finissable » vérifié de bout en bout (store uniquement) par
  `tests/integration/sprint.test.ts` (run 60 mois seed 4242 + game over forcé).
- **Reliquat ARE → capital ARCE (volet 6)** : conversion d'AFFICHAGE 30 jours indemnisables
  par mois de droits (`APPROX DESIGN`, `src/ui/creation/brouillon.ts`) — le moteur, lui,
  indemnise mois par mois via `areMaintien`.
- **Curseurs de création (volets 1-6)** : toutes les bornes de saisie (allocation ARE
  15-150 €/j, droits 3-36 mois, CA prévisionnel 10-100 % de la capacité annuelle du fondateur,
  charges 0,6-2 × charges réelles de l'archétype, prix ± 20 % du prix de référence, marketing
  ≤ 25 % du CA mensuel, apport = facteurs du profil, prêt bancaire 5 000-200 000 €) sont des
  ordres de grandeur de DESIGN, pas des barèmes — seules les bornes du prêt d'honneur viennent
  de `LEGAL_FR_2026.aidesCreateur` ; la décision d'octroi bancaire vient du moteur.
- **Trésorerie de départ affichée (volet 7)** : Σ de flux moteur/joueur (apport + 1er versement
  ARCE + prêt − frais d'immatriculation) + bonus de difficulté — aucun barème appliqué par
  l'UI (R2), le dépôt réel est recalculé par `creerPartie`.
- **Tampon « REDRESSÉ »** : détection des contrôles par marqueur d'identifiant d'événement
  (`ctrl`/`controle`) — heuristique d'affichage du store, sans effet sur le moteur.
- **Sauvegarde automatique** : non bloquante — un échec IndexedDB est logué (console.warn),
  jamais propagé ; la partie continue sans filet.
- **Pas du prix (cockpit)** : boutons ± = 5 % du prix de référence arrondi à l'euro (design
  UI, `PanneauDecisions`) ; la saisie libre reste possible.
- **Défauts du formulaire d'embauche** : poste « Employé polyvalent » et brut de secours
  2 000 € si l'archétype est introuvable — pré-remplissage modifiable, jamais un barème.
- **Graphique de trésorerie** : 12 derniers rapports affichés ; la projection du bandeau KPI
  vient de `projectionTreso` (3 mois, moyenne naïve — voir section P2).
- **dateExport** : stampée par l'UI au moment de l'export JSON — jamais par le moteur ni par
  `saves.ts` (R5/R6).

## TVA intracommunautaire & OSS (P4 — engine/intl/vatIntracom.ts)

- **Droit à déduction binaire** : `autoliquidationAcquisition` modélise le droit à déduction
  en tout-ou-rien (plein droit → déductible = collectée, sinon 0) — le coefficient de
  déduction des assujettis mixtes (art. 271 CGI) n'est pas modélisé (`// APPROX`).
- **OSS au taux standard uniquement** : la TVA du pays de destination est calculée au
  `tvaStandard` de `COUNTRIES_2026` — les taux réduits locaux (livres, alimentaire…) ne sont
  pas modélisés, faute de grille par pays dans les données (`// APPROX`).
- **Seuil acquisitions intracom mutualisé** : `numeroTVAIntracomRequis` réutilise
  `INTL_2026.tvaIntracom.oss.seuilVentesB2CUE` comme seuil d'acquisitions (art. 256 bis CGI,
  même montant en 2026) — `countries2026.ts` est en lecture seule pour ce chantier et ne
  porte pas de paramètre dédié (`// APPROX`). À scinder si le paramètre est ajouté aux data.
- **OSS annuel, pas trimestriel** : le module raisonne en flux annuels agrégés — pas de
  modélisation des déclarations OSS trimestrielles ni du basculement en cours d'année (le
  seuil réel s'apprécie sur N et N−1).
- **État récapitulatif simplifié** : `etatRecapitulatif` ne distingue pas le volet fiscal
  (état récapitulatif TVA, dès le 1er euro — modélisé) du volet statistique EMEBI sur
  enquête ; pas de codes régime/nature de flux.
- **Champ géographique** : seuls les 9 pays de `COUNTRIES_2026` existent ; les ventes B2C
  vers FR (domestiques) et hors UE (exports) sont hors champ OSS par construction.

## Événements acte III (P4 — engine/events/ + data/events.ts)

- **Acte 3 dérivé de l'effectif** : ≥ 50 salariés → acte 3 (seuil de design
  `TIRAGE_EVENEMENTS.seuilEffectifActe3`, aligné sur le seuil social des 50 —
  `GROWTH_2026.seuils.s50`). Même approximation provisoire que le seuil d'acte 2 (P2).
- **GREVE → CAPACITE_MULT** : les jours de grève sont traduits en effet actif
  `CAPACITE_MULT` de facteur `1 − jours/30`, borné [0, 1], pendant `moisDuree`
  (`// APPROX` — granularité mensuelle du moteur, pas de modélisation jour par jour).
- **Climat social optionnel** : `climatSocial` absent de l'état ⇒ défaut 70 (design) ;
  l'intégration turnResolver (évolution mensuelle via `evolutionClimatSocial`, effets du
  climat sur la productivité) relève du lot d'intégration P4, pas du pool d'événements.
- **AUDIT_CAC** : résolution de design — réserves si score de légalité < 60 OU irrégularités
  traçables > 0 (score −5 + alerte), sinon certification (score +2). Le CAC ne redresse pas :
  les compteurs d'irrégularités restent intacts (seuls les contrôles URSSAF/fiscaux purgent).
  Les honoraires récurrents du CAC relèvent de l'échéancier (`cacObligatoire`), pas du pool.
- **DEPART_DIRECTEUR** : no-op silencieux si l'état ne porte pas d'organigramme
  (`directeurs` optionnel — compatibilité sauvegardes P2/P3).
- **Alertes d'événements** : `appliquerEffets` retourne désormais `alertes: string[]`
  (réserves d'audit) — ~~le turnResolver P2/P3 ne les consomme pas encore~~ consommées et
  remontées au rapport depuis l'intégration acte III (P4).
- **Pool acte III hors tirage P2/P3** : le turnResolver tire toujours dans
  `EVENTS_ACTES_1_2` ; le branchement de `EVENTS_TOUS` (et du paramètre `effectif` du tirage)
  arrive avec l'intégration acte III. Conséquence assumée : au-delà de 49 salariés, l'acte
  dérivé passe à 3 et le pool actes I-II se tarit — état inatteignable dans les runs P2/P3.
- **France 2030** : subvention versée à la borne basse
  `LEGAL_FR_2026.aidesCreateur.france2030.subventionMin` (`// APPROX` data — l'instruction
  réelle des dossiers module le montant dans la fourchette).
- ~~Pool acte III hors tirage~~ : branché par l'intégration P4 (voir section suivante) —
  le turnResolver tire désormais dans `EVENTS_TOUS` avec l'effectif réel et l'acte réel.

## Intégration acte III dans la boucle mensuelle (P4 — sim/acte.ts, turnResolver)

- **Jalons d'acte 10/50** : constantes de DESIGN de la spec (`sim/acte.ts`), pas des valeurs
  légales — volontairement alignées sur `TIRAGE_EVENEMENTS` et sur l'esprit du seuil s50.
  L'acte 3 s'ouvre aussi dès qu'un INVESTISSEUR entre au capital, quel que soit l'effectif.
- **Migration en pools (R9)** : à l'entrée en acte 3, les salariés individuels sont agrégés
  en pools ETP par service (heuristique lexicale poste → service, brut moyen pondéré, masse
  brute strictement conservée). `// APPROX` — contrats (CDD/apprenti au brut stocké) et
  productivités individuelles sont absorbés ; il n'y a pas de chemin retour vers l'individuel.
- **Capacité des pools** : tous les ETP (production, commercial, admin) portent la même
  capacité unitaire (`capaciteUnitesParSalarie`) — la distinction de service est un levier de
  délégation, pas de rendement (`// APPROX`). Les `CAPACITE_MULT` (grèves comprises) frappent
  le fondateur et les pools, PAS les salariés individuels historiques (sémantique P2 conservée).
- **Seuils sociaux dès l'acte 2 au régime réel** : contribution formation (0,55 %/1 %) et
  taxe d'apprentissage (≥ 250) ne sont décaissées qu'à partir de l'acte 2 hors micro — en
  acte 1 et en micro, elles sont éludées (design : la CFP micro vit déjà dans le micro-social).
- **OETH** : bénéficiaires déjà employés tirés seedés dans [0, 2 %] de l'effectif chaque
  décembre (design) — pas de politique d'emploi OETH jouable à ce stade.
- **Index égalité** : score retiré chaque année en mars (60-99 seedé, +5 si couverture RH
  > 0,5, plafonné 100) — pas de calcul réel des 5 indicateurs ; pénalité assise sur la masse
  du mois annualisée (`// APPROX`), au taux plafond dès le premier score insuffisant.
- **CAC** : total de bilan approché = trésorerie positive + stocks + créances clients TTC
  (`// APPROX`) ; CA de référence = max(exercice clos, cumul en cours) ; honoraires en juin,
  typés CHARGES_FIXES (déductibles du résultat approché).
- **Participation** : B = résultat fiscal approché positif AVANT IS (`// APPROX`),
  C = capitaux propres approchés (capital + levées + résultats accumulés, plancher 0, sans
  dividendes ni pertes reportables), S = masse brute cumulée (pools + directeurs),
  VA = CA facturé − coûts variables cumulés (`// APPROX`). Décaissée en avril (+ forfait
  social au taux de l'effectif) ; la participation versée n'est PAS retraitée du résultat
  fiscal approché ; climat +5 uniquement si l'échéance est effectivement payée.
- **NAO** : inflation de référence 0,02 (`// APPROX` macro design) ; croissance CA annualisée
  sur l'année en cours rapportée à l'exercice clos. Une seule NAO par année civile ; un refus
  « poli » clôt la négociation (PV de désaccord). Sans réponse du joueur pendant 3 mois,
  résolution FORCÉE à la borne haute (design assumé : l'inaction coûte le maximum) ; la prime
  NAO est décaissée comptant et n'entre pas dans le résultat fiscal approché.
- **Délégation** : un override = un champ (prix, marketing, embauches ETP) où le joueur
  fournit une valeur différente de la décision déléguée du mois (3 pts d'énergie chacun) ;
  les embauches déléguées vont au pool PRODUCTION au brut d'embauche de l'archétype (design).
- **Levée de fonds** : montant net = montant brut (frais non modélisés avant l'IPO, P6) ;
  la pré-money du joueur est clampée dans la fourchette de marché sans négociation ; les
  capitaux propres approchés s'incrémentent du montant levé.
- **Directeurs** : payés via `coutEmployeur` mais HORS effectif des seuils sociaux (design) ;
  le vivier de candidats est régénéré chaque mois (les candidats non recrutés disparaissent).
- **Événements** : le tirage reçoit l'effectif réel (pools compris, arrondi) et l'acte réel —
  un événement `effectifMin: 50` reste donc inaccessible à une startup financée de 5 personnes
  (acte 3 par levée), c'est voulu.

## Seuils & modules sociaux (P4 — engine/social/) — compléments QA finale

- **Versement mobilité** : `GROWTH_2026.seuils.s11.versementMobilite` ne porte que
  `'PARAM_COMMUNE'` (le taux est un paramètre de partie) — le plafond du taux (3,2 %,
  plafond francilien 2026) vit donc en dur dans `thresholds.ts`, isolé et marqué `// APPROX`.
  La fonction `versementMobilite` n'est PAS branchée dans l'échéancier du turnResolver :
  aucune partie ne porte de taux de commune à ce stade (à câbler quand le paramètre existera).
- **Barème OETH** : le barème AGEFIPH réel compte trois tranches (400/500/600 SMIC horaires
  par bénéficiaire manquant selon l'effectif 20-249 / 250-749 / ≥ 750) ; la donnée ne portant
  qu'une fourchette, le moteur applique la borne basse sous s250 et la borne haute au-delà
  (`// APPROX`, `calculContributionOETH`).
- **Honoraires CAC estimés** : interpolation linéaire de DESIGN dans la fourchette
  `honorairesAnnuels` — milieu de fourchette quand bilan et CA égalent exactement les seuils,
  borne haute à partir du double (`// APPROX`, `cacObligatoire`) ; « dépassement » des seuils
  apprécié en « atteint » (≥).
- **Répartition de la participation** : `repartitionParticipation` répartit la RSP
  uniformément (`// APPROX` — proportionnalité au salaire/temps de présence et plafond
  individuel en fraction de PASS non modélisés) ; le turnResolver ne décaisse que la RSP
  agrégée, la répartition individuelle est purement informative.
- **Test « ACTE III JOUABLE »** (`tests/integration/acte3.test.ts`) : la trajectoire de
  référence (atelier-laser, seed 7777, 60 ETP) joue avec un matelas de trésorerie de TEST
  (30 M€) et force un exercice clos bénéficiaire via l'état si l'exercice naturel est
  déficitaire — il valide la MÉCANIQUE de l'acte III (seuils, NAO, participation,
  réconciliation, déterminisme), pas l'équilibrage économique (chantier P9).

## UI acte III (P4 — src/ui/cockpit/ : onglet Direction, KPI, parapheur)

- **Parapheur de direction (UI)** : les décisions d'acte III (embaucheDirecteur, politiques,
  delegationActive, propositionNAO, leveeDeFonds) s'empilent dans un état LOCAL du cockpit et
  partent fusionnées avec la clôture du mois — elles ne survivent ni à un changement d'écran
  ni à un rechargement (design : rien n'est signé avant la clôture, R2).
- **Climat social affiché** : `etat.climatSocial ?? 70` — le défaut 70 est celui documenté du
  contrat d'état (`state.ts`, aligné eventEngine), constante de design d'affichage, pas légale.
- **KPI « Masse sal. / CA »** : ratio de présentation des deux cumuls annuels du moteur
  (`compteurs.masseSalarialeAnnee / compteurs.caFactureAnnee`) — « — (exercice vierge) » tant
  que le CA cumulé de l'année est nul ; aucun calcul légal côté UI.
- **Délai NAO affiché** : compte à rebours calé sur la constante de design du turnResolver
  (3 mois d'inaction avant résolution forcée) — dupliquée côté UI pour l'affichage uniquement.
- **Bornes de curseurs (Direction)** : NAO strictement bornée par `naoEnCours.bornes` (moteur) ;
  pré-money bornée par `bornesTermSheet` (moteur) ; marketing 0-20 % aligné sur le clamp design
  de `policies.ts` ; pas des curseurs (0,1 pt, 10 €, ~1 % de la fourchette de valo) = design UI.
- **Prévisualisation de dilution** : `leveeDeFonds` (pure) appelée sur une COPIE
  (`structuredClone`) de la cap table — l'application réelle passe par la décision
  `leveeDeFonds` à la clôture ; le CA de référence affiché reprend le choix du turnResolver
  (max(exercice clos, cumul en cours)), pure présentation.
- **Politiques par défaut (affichage)** : pricing MARCHÉ, cible = effectif actuel arrondi,
  marketing 5 % du CA, aucune distribution — pré-remplissage modifiable, envoyé seulement si
  le joueur touche un contrôle.
- **Compétence en étoiles** : compétence moteur 0-1 rendue sur 5 étoiles (× 5, demi-point) —
  conversion d'affichage.
- **Bannette** : indexe désormais `EVENTS_TOUS` (actes I-III) — un pli d'acte III trouvé dans
  `evenementsEnAttente` se rend comme les autres.

## Régimes fiscaux de groupe (P5 — engine/group/ : holding, mereFille, integrationFiscale)

- **Mère-fille — condition de durée** : en droit, l'engagement de conservation de 2 ans suffit
  (l'exonération s'applique dès la première distribution, sous condition résolutoire) —
  `eligibleMereFille` la modélise comme une ancienneté de détention ACQUISE (≥ 24 mois révolus).
- **Mère-fille — taux sur la QPFC** : la quote-part de 5 % est toujours imposée au taux normal
  de l'IS (aligné golden T14), même si la mère est éligible au taux réduit PME sur cette fraction.
  Cette convention ne vaut que pour le MODULE (`dividendeMereFille.isDu`) et le golden T14 : en
  boucle de jeu (turnResolver), la QPFC rejoint le résultat imposable de la mère et suit le
  barème IS de celle-ci — elle peut donc être effectivement taxée à 15 % dans la tranche PME
  (comportement plus proche du droit, la simple réintégration).
- **Intégration fiscale — éligibilité** : seuil de détention (95 %) seul — détention
  directe/indirecte, exercices coïncidents et accord de la filiale non modélisés.
- **Résultat d'ensemble** : somme algébrique pure des résultats fiscaux — les retraitements de
  l'intégration (neutralisation des abandons de créances, subventions intragroupes, plus-values
  de cessions internes, amendement Charasse) ne sont pas modélisés ; le déficit d'ensemble
  résiduel (report en avant du groupe) est à porter par l'intégrateur (turnResolver P5).
- **Option d'intégration** : en droit, tacite reconduction par périodes de 5 exercices —
  modélisée comme EXPIRANT au terme (le joueur renouvelle explicitement) ; l'année d'option
  compte comme premier exercice couvert ; inactive avant l'année d'option.
- **150-0 B ter — prix de revient** : supposé nul (société créée au nominal symbolique) —
  la PV en report de `creerHolding` égale la valorisation d'apport entière.
- **150-0 B ter — causes de fin de report** : seule la cession < 3 ans sans réinvestissement
  ≥ 60 % dans les 2 ans est modélisée — donation, transfert de domicile fiscal, remboursement
  d'apports non couverts ; tant que le délai de réinvestissement court, le report est
  provisoirement maintenu (la déchéance n'est constatée qu'à son expiration) ; l'imposition de
  la PV déchue (PFU) est appliquée par l'intégrateur, la fonction retourne le montant.
- **Pacte Dutreil** : abattement de 75 % appliqué sans vérifier les engagements de conservation
  (2 ans collectif + 4 ans individuel, suivis par l'intégrateur) ; le barème des DMTG et la
  réduction de droits éventuelle ne sont pas appliqués ici.
- **Management fees** : la jurisprudence de l'acte anormal de gestion est réduite à trois causes
  binaires (convention écrite, prestations réelles, prix de marché — exigences A13) ; le seuil
  de surfacturation (1,5× le prix de marché, strict) et les coefficients de risque de
  redressement (0,05 / 0,6 / 0,7 / 0,9, combinés par max) sont des paramètres de DESIGN,
  pas des règles chiffrées.

## LBO & M&A (P5 — engine/finance/lbo.ts, engine/finance/valuation.ts, engine/group/manda.ts)

- **Amortissement LBO annuel** : annuités constantes A = D × r / (1 − (1 + r)^−n) sur un
  tableau ANNUEL ; la mensualité est l'annuité / 12 (`// APPROX` — pas de capitalisation
  mensuelle, le tableau reste la référence). Taux nul → amortissement linéaire. Le taux
  d'intérêt n'est PAS clampé aux bornes de marché `GROWTH_2026.lbo.tauxDetteSenior`
  (seul le levier l'est, aux bornes `levierEbitda`) : le taux négocié est fourni par
  l'appelant. Pas de tranche mezzanine ni de cash sweep — dette senior unique.
- **Covenant** : cas dégénérés de DESIGN, harmonisés avec `ratioDetteNetteEbitda`
  (consolidation.ts) — dette nette ≤ 0 (trésorerie nette de dette) → ratio 0 ; EBITDA ≤ 0 avec
  dette nette positive → +∞ (bris certain) ; les contrats réels traitent ces cas par des
  clauses ad hoc. Coût du waiver 0,5-1 % de la dette restante, croissant linéairement avec
  le dépassement relatif du seuil (plein à +50 %) — pur DESIGN, pas une grille de place.
- **Multiples sectoriels** (`valuation.ts`) : table de DESIGN 4-8× par archétype (SaaS 8×,
  fonds de commerce locaux 4×), défaut 6× hors table — conventions de marché, pas des
  valeurs légales ; prime de contrôle / décote de minorité fournies par l'appelant, non
  bornées par le moteur ; plancher de valorisation à 0 (EBITDA négatif → invendable).
- **Génération de cibles M&A** : prix demandé = valorisation sectorielle ± 20 % seedée ;
  deux squelettes possibles seulement (passif fiscal, litige prud'homal), chacun présent à
  30 % pour 5-25 % du prix — paramètres de DESIGN. L'EBITDA de la cible est exactement
  celui transmis (`ebitdaVendeur`), sans retraitement de due diligence financière.
- **Due diligence** : fiabilité linéaire de 40 % (budget nul) à 90 % (budget ≥ 1,5 % du
  prix), chaque squelette révélé indépendamment — DESIGN ; même un audit gratuit « entend
  des rumeurs » (40 %), et un budget illimité laisse ~10 % de squelettes indétectables.
- **Négociation** : seuil d'acceptation unique à 90 % du prix demandé, sans contre-offre ni
  aléa de négociation (le rng ne sert qu'à la durée de l'earn-out, 12-24 mois DESIGN) ;
  earn-out plafonné à 50 % du prix, modélisé comme simple différé de cash (`cashUpfront`) —
  les conditions de performance et la comptabilisation IFRS du complément de prix ne sont
  pas modélisées ; refus → `prixFinal` 0 (l'offre est simplement perdue).
- **GAP** : la durée négociée est clampée dans la fenêtre de place
  `GROWTH_2026.ma.gapActivationFenetreMois` (12-36 mois) ; indemnisation = min(passif,
  plafond % × prix), sans franchise ni seuil de déclenchement (« de minimis ») ni
  dégressivité dans le temps ; garantie inerte si aucun passif n'est révélé.
- **Contrôle des concentrations** : seuls les seuils français de droit commun (L430-2 :
  150 M€ mondial cumulé ET ≥ 2 parties > 50 M€ en France, stricts) sont testés — pas les
  seuils UE (règlement 139/2004), ni le régime distribution/outre-mer, ni le renvoi
  article 22 ; la notification est un booléen, l'instruction (phase 1/2, remèdes) relève
  de la boucle de jeu.
- **Intégration post-acquisition** : facteur d'EBITDA combiné = 1 + synergies (clampées à
  +30 %) − choc de culture × 20 % max, borné de fait à [0,8 ; 1,3] — pur DESIGN, appliqué
  en une fois (pas de montée en charge progressive des synergies).

## Consolidation & procédures collectives (P5 — engine/finance/consolidation.ts, engine/legal/collectiveProcedures.ts)

- **Modèle de flux intragroupe à écriture unique** (`// APPROX`) : chaque flux n'existe qu'une
  fois dans les comptes d'entrée, porté par l'ÉMETTEUR (produit dans son CA/EBITDA pour
  VENTES/MANAGEMENT_FEES) — la contrepartie ne porte pas la charge miroir. L'élimination
  retranche donc le montant du CA ET de l'EBITDA consolidés, là où une consolidation réelle
  (produit + charge en doublon) laisserait l'EBITDA de somme inchangé hors marge en stock.
- **Mise en équivalence non modélisée** (`// APPROX`) : détention ≤ 50 % (seuil strict,
  constante de design) → filiale exclue du périmètre et listée dans
  `exclusionsMiseEnEquivalence` ; ses dividendes versés au groupe restent des produits (non
  éliminés), sa quote-part de résultat n'apparaît nulle part.
- **Intérêts minoritaires sur le seul résultat** : Σ résultat filiale × (1 − détention) ;
  tréso et dette agrégées à 100 % sans partage des capitaux propres au bilan (pas de poste
  « participations ne donnant pas le contrôle »). Un seul étage de détention (pas de
  sous-filiales en cascade ni de pourcentages d'intérêt indirects).
- **`ratioDetteNetteEbitda` — cas dégénérés de DESIGN** : dette nette ≤ 0 → 0 (covenant
  trivialement respecté) ; EBITDA ≤ 0 avec dette → +Infinity (bris certain) — même convention
  que `verifierCovenant` (lbo.ts). Valeur dérivée à consommer immédiatement, à ne PAS
  persister (Infinity non sérialisable JSON) : le turnResolver stocke le booléen de covenant.
- **Conciliation simplifiée** (`// APPROX`) : en droit, ouverte jusqu'à 45 jours de cessation
  des paiements ; ici les procédures amiables (mandat ad hoc, conciliation) ne sont proposées
  qu'AVANT la cessation — après, le jeu force RJ/LJ (dilemme voulu de l'acte IV).
- **Sanction du dirigeant** : `sanctionDirigeantEncourue` est un simple flag (> 45 j légaux
  sans déclaration) — comblement de passif, interdiction de gérer et faillite personnelle
  sont à traduire par l'intégrateur/les événements.
- **Résolution du redressement — DESIGN déterministe** : l'excédent d'observation désendette
  avant jugement (dette − EBITDA mensuel × mois, `// APPROX`) ; EBITDA ≤ 0 → liquidation ;
  ratio ≤ 10 ans → plan de continuation sans abandon de créances (⌈ratio⌉ années, min 1) ;
  sinon cession avec abandon = fraction de dette insoutenable sur un plan à durée maximale.
  Pas de comité de créanciers, de classes de parties affectées ni de vote.
- **Reprise à la barre** : décote 30-60 % seedée (design), poussée au moins au milieu de
  fourchette si l'EBITDA cible ≤ 0 ; `conditions` sont des libellés informatifs (le passif
  social repris et le maintien de l'emploi sont câblés par l'intégrateur) ; la restriction à
  l'acte IV+ (`LEGAL_FR_2026.procedures.repriseALaBarreActeMin`) est vérifiée par l'appelant.

## Événements acte IV (P5 — engine/events/ + data/events.ts)

- **Acte 4 dérivé de l'effectif** : ≥ 250 salariés → acte 4 en FALLBACK
  (`TIRAGE_EVENEMENTS.seuilEffectifActe4`, design aligné sur le jalon ETI
  `GROWTH_2026.seuils.s250`) — l'acte RÉEL (holding/première acquisition) vient de
  `sim/acte.ts` et se passe via le paramètre `acte` du tirage, comme en P4.
- **Tag `groupeRequis`** : filtré par le paramètre optionnel `groupe` du tirage ; à défaut,
  dérivé de l'état (`filiales` non vide — vue structurelle minimale `{ id }`). L'intégrateur
  P5 doit passer la valeur réelle (holding sans filiale, détention indirecte…).
- **`CIBLE_MA_SURGIT` / `BRIS_COVENANT_TEST` — effets « signaux »** : ils posent des flags
  optionnels (`cibleMASignalee`, `covenantTestForce`) consommés par l'intégrateur
  (génération du dossier de cible, test de covenant forcé à la clôture) ET remontent une
  alerte — sans intégrateur, seul le retour narratif est visible (aucun effet mécanique).
- **`GAP_ACTIVEE`** : marque la DERNIÈRE entrée de `acquisitions` (`passifRevelePct` cumulé,
  fraction du prix) ; l'indemnisation, la fenêtre `GROWTH_2026.ma.gapActivationFenetreMois`
  et le plafond contractuel sont résolus par le module M&A. Sans acquisition au bilan :
  no-op comptable + alerte (état P2-P4 valide).
- **`GUERRE_DES_PRIX`** : multiplicateur sur les prix des CONCURRENTS, stocké dans
  `guerreDesPrix` (un seul actif : la plus récente REMPLACE la précédente — design, pas de
  cumul) ; lu par `facteurGuerreDesPrix`, purgé par `purgerEffetsExpires`. Le branchement
  dans le modèle de marché (prix concurrents effectifs) relève de l'intégrateur P5.
- **Montants d'effets acte IV** : design à l'échelle ETI (25 k€ à 500 k€) — notamment les
  rectifications fiscales narratives (`management-fees-contestees`) qui NE passent PAS par la
  mécanique `montantRedressement` (réservée aux irrégularités traçables du joueur).
- **`integration-fiscale-option`** : l'économie d'IS du choix « opter » est un proxy de design
  (`TRESO_DELTA_PCT_CA_ANNUEL` 0,4 % du CA) — le régime réel (QPFC 1 %, résultat d'ensemble)
  est calculé par `engine/group` quand l'intégrateur branche l'option.

## Intégration acte IV dans la boucle mensuelle (P5 — turnResolver)

- **Guard global** : TOUTE la mécanique acte IV (pipeline, covenant, IS de groupe, procédures,
  consolidation) est guée sur l'existence du groupe/LBO/procédure et sur des forks rng NOMMÉS
  (`a4-pipeline`, `a4-rj`…) — les runs des actes I-III restent identiques à l'octet
  (aucun champ posé, aucun tirage consommé), vérifié par `tests/engine/sim/acte4.test.ts`.
- **EBITDA annuel consolidé approché** (`ebitdaAnnuelConsolide`) : EBITDA approché de la mère
  (`ebitdaAnnuelApproche`) + EBITDA MOYEN annualisé des filiales (pas les tirages du mois) ;
  les management fees n'y sont pas ajoutés (ils s'élimineraient en consolidation). Sert au
  covenant, au pipeline M&A et au jugement des procédures — jamais au fiscal (`// APPROX`).
  L'annualisation du CA de l'exercice en cours divise par les mois EFFECTIVEMENT couverts par
  le cumul selon la phase du tour (`moisCouvertsCaAnnee` : M − 1 en phase décisions, M à la
  clôture — covenant, pipeline et jugement du RJ sont calés à la clôture, la valorisation de
  la holding et la reprise à la barre en décisions).
- **Covenant LBO** : dette nette = prêts de la mère + dette senior LBO + dettes financières
  des filiales − (trésorerie mère + trésoreries filiales) ; testé à CHAQUE clôture tant que la
  dette senior court (le flag `covenantTestForce` ne fait qu'ajouter un retour narratif quand
  le ratio est dans les clous, et il est consommé même sans LBO — no-op). Le ratio n'est
  JAMAIS persisté (Infinity non sérialisable) : seuls `brisConsecutifs`/`waiversUtilises`
  vivent dans l'état. Le waiver est décaissé comptant HORS échéancier (il peut creuser le
  découvert) — et comme l'ordre de clôture teste la cessation des paiements AVANT de décaisser
  le waiver, un découvert creusé par le waiver n'est constaté qu'à la clôture SUIVANTE (décalage
  d'un tour assumé) ; perte de contrôle au 2e bris consécutif sans waiver
  (`BRIS_CONSECUTIFS_PERTE_CONTROLE`, design).
- **Dette senior LBO plafonnée au closing (design anti-exploit)** : la dette TIRÉE au montage
  vaut min(EBITDA cible × levier, `cashUpfront` du closing) — un levier supérieur au multiple
  effectivement payé ne crée jamais de cash gratuit, et l'earn-out (différé de prix) n'est pas
  préfinancé ; la mensualité est proratisée (l'annuité constante de `structurerLBO` est
  linéaire au principal — le module et le golden T17 sont intouchés, seul le tirage du
  turnResolver est clampé).
- **Pipeline M&A spontané** : proba mensuelle 1/6, plafond 3 dossiers vivants, pas de
  péremption des cibles (elles restent à l'étude jusqu'à l'offre) — design. EBITDA de la
  cible = fraction seedée [0,2 ; 0,8] de l'EBITDA annuel approché du joueur, plancher 200 k€ ;
  `cibleMASignalee` force la génération du mois et est consommé même à pipeline plein
  (le dossier est alors perdu, avec une alerte).
- **Consolidation mensuelle** : agrégat de REPORTING (`rapport.consolidation`), aucun flux.
  EBITDA mensuel de la mère approché (CA facturé − coûts variables − marketing − structure) ;
  résultat net mère ≈ EBITDA + dividendes reçus − intérêts d'emprunt (pas d'IS mensuel) ;
  résultat net filiale ≈ EBITDA tiré du mois (modèle à flux uniques : la charge des fees vit
  chez la mère en produit) ; une filiale acquise dans le mois entre au périmètre avec des flux
  nuls (ses agrégats démarrent au tour suivant) — `// APPROX`.
- **Résultat fiscal de la mère** : les management fees encaissés et la QPFC des dividendes
  remontés rejoignent le résultat fiscal approché à la clôture (après la bascule d'année :
  les produits de janvier n'entrent pas dans l'exercice qui se ferme).
- **Résultat fiscal des filiales** (`resultatFiscalAnnee`, `// APPROX`) : Σ (EBITDA tiré −
  fees versés) sur l'année civile, cumulé À LA CLÔTURE après la bascule d'année — même
  convention que les produits de groupe de la mère : les flux de janvier ouvrent le nouvel
  exercice, l'exercice d'une filiale couvre donc janvier → décembre sans décalage (sous
  intégration, la charge de fees et son produit miroir chez la mère tombent dans le même
  exercice). Hors périmètre intégré, l'IS individuel de la filiale est décaissé COMPTANT à la
  bascule sur SA trésorerie (pas d'acomptes, aucune ligne au rapport de la mère, la trésorerie
  de la filiale peut passer négative) ; taux réduit PME refusé (capital détenu par une
  personne morale).
- **Contrôle des management fees** : tirage annuel seedé à la bascule d'année (fork
  `a4-fees-controle`) contre le DERNIER risque évalué par `managementFees` (`// APPROX` —
  celui du mois de janvier, pas une moyenne de l'exercice). En cas de redressement, seule la
  fraction des fees excédant 1,5× le prix de marché (fees et prix de marché ANNUALISÉS depuis
  le forfait mensuel courant, `// APPROX`) est réintégrée au résultat de l'exercice clos de la
  filiale — le produit reste imposé chez la mère (double imposition = la sanction). La
  majoration « manquement délibéré » (`LEGAL_FR_2026.controles.majorations`) est assise sur un
  rappel d'IS approché au régime individuel de la filiale (taux plein, même sous intégration)
  et décaissée comptant sur SA trésorerie ; les intérêts de retard ne sont pas modélisés.
  Les causes « absence de convention » et « prestations fictives » restent inatteignables
  (conventions écrites et prestations réelles codées vraies pour le joueur).
- **GAP événementielle** (`GAP_ACTIVEE` / `gap-passif-revele`) : le flag `passifRevelePct`
  est consommé à la clôture — passif = fraction × prix d'acquisition du protocole, avancé par
  la MÈRE (comme les squelettes), indemnisation via `activerGarantieActifPassif` (fenêtre
  12-36 mois depuis le closing, plafond du protocole), hors fenêtre perte sèche. Filiale sans
  protocole (reprise à la barre, filiale sortie) : flag consommé sans flux (`// APPROX`).
- **150-0 B ter — report perpétuel de fait** : aucune décision de cession des titres apportés
  (ni d'une filiale) n'est jouable en P5 — `verifierReport150OBTer` n'est PAS branché dans le
  turnResolver et la PV en report (`plusValueEnReport`) ne devient jamais imposable. En
  l'absence de cession, le maintien indéfini du report est le comportement légal ; la
  déchéance (cession < 3 ans sans réinvestissement ≥ 60 % sous 2 ans) et l'imposition PFU de
  la PV déchue seront câblées avec la décision de cession (lot cession/UI acte IV ou P6).
- **Intégration fiscale** : option exerçable seulement si ≥ 1 filiale ≥ 95 % existe AU MOMENT
  de l'option (opter le tour même du closing est impossible — l'ordre des décisions place
  l'option avant l'offre) ; le périmètre intégré est réapprécié à chaque clôture d'exercice ;
  l'IS de groupe passe par `resultatEnsemble` avec `pmeEligible: true` (même convention que
  l'IS individuel de la mère, P2) ; l'option expire au terme des 5 exercices (non tacite) et
  se désactive à la bascule suivante avec alerte — le dernier exercice couvert garde le régime.
  Le déficit d'ensemble résiduel n'est PAS reporté en avant (comme le résultat mère négatif
  en P2 : IS nul, pas de carry-forward).
- **Dividendes intragroupes — premier exercice d'appartenance (art. 223 B)** : la QPFC de 1 %
  est réservée aux distributions d'une filiale membre du groupe intégré « depuis plus d'un
  exercice » — proxy du jeu (exercices = années civiles) : année d'entrée = max(année civile
  de l'acquisition, année de l'option), strictement antérieure à l'exercice courant. Le
  premier exercice retombe sur le régime mère-fille — dont la durée de détention est modélisée
  comme ACQUISE (≥ 24 mois, voir section groupe) : les dividendes d'une filiale fraîchement
  acquise sont donc imposés en intégralité, plus sévère que le droit (l'engagement de
  conservation n'est pas modélisé).
- **Procédures collectives (acte IV)** : seule la voie « cessation → redressement judiciaire »
  est jouable (`ouvrirProcedure`) — mandat ad hoc, conciliation et sauvegarde restent hors
  périmètre (proposés par `optionsDisponibles` mais sans décision câblée). L'ancienneté de la
  cessation se compte en mois de jeu × 30 jours ; la déclaration au-delà des 45 jours légaux
  coûte `SANCTION_LEGALITE_DECLARATION_TARDIVE` (5 pts, design). Pendant l'observation, seules
  les échéances PENALITE sont gelées (prêts, LBO et paie continuent) et la liquidation
  AUTOMATIQUE est suspendue (le tribunal a la main) — actes I-III inchangés.
- **Jugement du RJ** : EBITDA soumis au tribunal = consolidé approché (le groupe paie pour la
  mère, design) ; dette à juger = encours de pénalités gelées AU jugement (impayés
  d'observation compris). Le désendettement fictif de l'observation (`resoudreRedressement`)
  ne joue que sur la DÉCISION : le plan de continuation apure l'encours gelé RÉEL en
  mensualités constantes (type AUTRE, décrémentées à l'émission comme l'earn-out — une
  mensualité impayée repart dans les impayés reportés) ; la cession abandonne
  `abandonCreancesPct` de chaque ligne, le solde redevient exigible. Dans les deux issues
  non fatales, la cessation est réinitialisée (elle se ré-enclenche au tour même si la
  situation reste insoutenable).
- **Issue CESSION — abandon de créances non imposé** : la fraction du passif gelé abandonnée
  par les créanciers n'est PAS réintégrée au résultat imposable de la mère, alors qu'en droit
  une remise de dette est en principe un produit imposable chez le débiteur (avec régimes
  particuliers en plan arrêté). Périmètre assumé : l'exercice de sortie de RJ est en pratique
  lourdement déficitaire (et le jeu ne modélise pas le déficit reportable qui l'absorberait),
  et l'encours gelé mêle principal fiscal/social et majorations au traitement hétérogène —
  réintégration renvoyée au lot qui modélisera le report des déficits.
- **Reprise à la barre — fenêtre consommable** : chaque tirage de l'événement
  `reprise-a-la-barre` ouvre UNE fenêtre (`repriseALaBarreDisponible`), consommée par la
  décision `reprendreALaBarre` — une seule reprise par jugement du tribunal ; le gating
  historique sur `evenementsVus` (qui rendait la reprise répétable à l'infini après une seule
  vue) est supprimé. Les sauvegardes P5 antérieures qui avaient vu l'événement sans reprendre
  perdent l'opportunité en cours (l'événement n'est pas unique : un prochain tirage la rouvre).
- **Test « ACTE IV JOUABLE »** (`tests/integration/acte4.test.ts`) : la trajectoire de
  référence (saas-b2b, seed 4242, 60 ETP puis holding) joue avec un matelas de trésorerie de
  TEST (30 M€), pose le flag `cibleMASignalee` via l'état (même convention que l'événement
  `banquier-affaires-cible`) et force le bris de covenant en portant la dette senior à 500 M€
  VIA L'ÉTAT (la trésorerie n'est jamais patchée en cours de run : la réconciliation reste
  chaînée sur les 10 tours) — il valide la MÉCANIQUE de l'acte IV (holding, M&A/LBO, conso,
  covenant/waiver, perte de contrôle, déterminisme), pas l'équilibrage économique (P9).

## UI acte IV (P5 — src/ui/cockpit/ : onglet Groupe, création de holding, procédure)

- **Jauge de covenant** (`CovenantLBO.tsx`) : seuils de teinte (vert < 80 % du seuil, jaune
  < 100 %, rouge au-delà) = présentation pure (design UI) ; un ratio infini est affiché « ∞ »
  et borné à l'échelle de la jauge — le ratio lui-même vient du moteur et n'est jamais
  persisté.
- **Plafond d'earn-out affiché** (`PipelineMA.tsx`) : 50 % du prix, dupliqué pour brider la
  saisie — aligné sur le clamp moteur de `negocierAcquisition` (au-delà, le moteur rognerait
  de toute façon).
- **Ancienneté de cessation affichée** (`BanniereProcedure.tsx`) : convention de jeu
  30 jours/mois dupliquée pour l'AFFICHAGE du compte à rebours des 45 jours (comme le délai
  NAO) — la sanction réelle est calculée par le moteur.
- **Parapheur** : comme en acte III, les décisions d'acte IV (créer la holding, due diligence,
  offre/LBO, fees, dividende, waiver, dépôt de bilan) s'empilent en local et partent fusionnées
  à la clôture — rien n'est signé avant FIN DU MOIS (R2).

## Guichet réel — données (P5bis — src/data/legalFR2026.ts)

Paramètres légaux du lot GUICHET-REEL.md, sourcés par le rapport fiscal vérifié
(Légifrance/URSSAF/BOFiP, 2026-07-10). Valeurs CERTAINES non listées ici ; ci-dessous les
APPROX/PROBABLE et les conventions de périmètre.

- **Taxation d'office micro — base légale (arbitrage)** : la base par déclaration manquante est
  la fraction (1/12 mensuel, 1/4 trimestriel) des seuils MAJORÉS de franchise TVA de
  l'art. 293 B CGI (`tva.franchise[categorie].majore`, référencés via
  `micro.taxationOffice.baseRef` — zéro duplication), conformément à l'art. R613-10 CSS — et
  NON le « plafond micro proratisé » esquissé dans GUICHET-REEL.md §4.3 (le rapport fiscal
  prime, noté en commentaire du champ).
- **Taxation d'office micro — majorations** (`micro.taxationOffice.majorationParDeclarationManquante`,
  `// APPROX`) : +5 % (mensuel) / +15 % (trimestriel) de la base PAR déclaration manquante de
  l'année civile — le CUMUL par manquement est une lecture PROBABLE de R613-10.
- **Taxation d'office micro — régularisation** (`regularisationDelaiMois: 3`, `// APPROX`) :
  fenêtre de ~3 mois pour déclarer le CA réel après notification — délai non chiffré au texte.
- **Jours limites micro** (`micro.declarationCA.jourLimite*` = 30) : la règle légale est « le
  dernier jour du mois suivant la période » (R613-7/R613-8 CSS) — encodée jour 30 par la
  convention de jeu 30 j/mois (ce n'est pas une approximation de valeur, mais une convention
  de calendrier).
- **CA nul répété** (`micro.sortieRegimeApresMoisCANulConsecutifs: 24`) : la règle réelle
  distingue 24 mois civils (mensuel) et 8 trimestres (trimestriel) consécutifs — même fenêtre
  de 24 mois, le moteur compte en mois (pas de champ trimestriel dédié).
- **Changement de périodicité micro** : la vraie règle (demande au plus tard le 31/10 de N,
  date pivot PROBABLE, effet au 01/01 N+1) est simplifiée en décision disponible au tour de
  décembre (GUICHET-REEL.md §2.1, périmètre arbitré) — aucun paramètre data dédié.
- **CA12 — jour limite** (`tva.reelSimplifie.ca12.jourLimite: 5`) : « 2e jour ouvré après le
  1er mai » résolu pour le calendrier 2026 (5 mai) — millésime calendaire, pas un jour fixe
  légal. Liasse 2065 : même règle + 15 j de tolérance télédéclaration (⇒ 20 mai 2026 en EDI).
- **Suppression du régime simplifié TVA** (`tva.reelSimplifie.suppressionRegime: '2027-01-01'`,
  art. 38 LF 2025) : paramètre posé pour la timeline du jeu — non branché tant que l'année
  légale reste figée à 2026 (voir Périmètre).
- **CFE — base minimale corrigée** (`baseMinimaleMin: 250`, `baseMinimaleMax: 7_769`,
  `// APPROX`) : plancher/plafond du barème base minimum 2026 (art. 1647 D, version 07/2026) ;
  une source secondaire divergente donne 7 669 pour le plafond — statut PROBABLE. Le barème
  intermédiaire par CA N-2 (597/1 194/2 509/4 183/5 974) n'est pas modélisé : la base communale
  reste un paramètre seedé borné min-max (modèle P1 conservé).
- **CFE — acompte** (`cfe.acompte`, `// APPROX`) : acompte de 50 % au 15/06 si CFE N-1
  ≥ 3 000 € — PROBABLE (absent des annexes A, non recoupé sur texte primaire).
- **DSN — plafond de pénalité** (`salaries.dsn.plafondPenaliteMensuelPctPMSS: 1.5`,
  `// APPROX`) : le plafonnement légal à 150 % du PMSS par entreprise est CONDITIONNÉ
  (retard ≤ 5 jours, une seule fois par année civile) — appliqué sans condition à la maille
  mensuelle du jeu (un tour = un mois, un retard infra-mensuel n'existe pas).
- **DSN — droit à l'erreur** (`droitALErreurRegularisationJours: 30`, `// APPROX`) :
  annulation de la pénalité si régularisation sous 30 jours — lecture PROBABLE ; l'escalade
  mensuelle du Guichet (relance M+1 régularisable) en tient lieu.
- **DSN — jour d'échéance** (`salaries.dsn.jourEcheance` 5/15, seuil 50 salariés,
  art. R133-14 CSS) : donnée exacte désormais disponible — le lot moteur Guichet (arbitrage
  GUICHET-REEL.md §2.1-2.2 : « le jour 5 reste celui de la DSN ») conserve
  `echeancesSociales.jourUrssaf` (= 5, `// APPROX`) comme jour du pli DSN pour toutes les
  entreprises ; la distinction 5/15 selon l'effectif attend un lot ultérieur.
- **Majoration après mise en demeure** (`controles.majorationApresMiseEnDemeure30j: 0.40`,
  art. 1728 2° CGI) : distincte du 40 % « manquement délibéré » de l'art. 1729 déjà modélisé
  (`controles.majorations.manquementDelibere`) — deux fondements, deux champs.

## Guichet réel — moteur (P5bis — engine/sim/guichet.ts, turnResolver, cashflow)

Hors périmètre arbitré (GUICHET-REEL.md §10) :

- **CA3 trimestrielle au réel normal** (TVA N−1 < 4 000 €) : non modélisée — la CA3 du jeu est
  toujours mensuelle.
- **Modulation à la baisse des acomptes** d'IS et de TVA : les plis d'acompte sont
  valider/ignorer (`sousDeclarable: false`).
- **Cotisations TNS personnelles du dirigeant** : prélèvement automatique conservé (URSSAF
  jour 5) — pas de pli. APPROX étendue : le dirigeant ASSIMILÉ SALARIÉ (SASU/SAS) reste aussi
  prélevé automatiquement, alors qu'en réalité ses cotisations transitent par la DSN.
- **Crédit de TVA reportable** : la CA3 est plancher à 0 (pas de crédit reporté) ; les
  excédents CA12 / solde IS sont remboursés le mois du solde (simplification du sens de la
  trésorerie, pas du montant).
- **Obligations déclaratives des filiales** (actes IV-V) : réputées tenues localement (R9) —
  seule l'entité tête passe par le parapheur.
- **Déclaration de revenus personnelle (2042)** : hors jeu, comme avant.

Approximations et conventions moteur (R8) :

- **Taux du pli micro figés à la génération** : les cotisations pré-remplies sont calculées à
  la clôture de la période déclarée (ACRE de la PÉRIODE respectée — mensuel et trimestriel
  équivalents au centime) ; une correction du CA à la signature applique la proportionnalité
  (calc micro linéaire). Le VFL suit l'état courant de l'entreprise.
- **Acomptes « versés » = acomptes SIGNÉS (échus)** : les compteurs `acomptes*Verses*`
  s'incrémentent à la signature (ou à la taxation d'office), pas au paiement effectif — un
  acompte signé mais impayé vit dans la boule de neige des impayés et le solde annuel ne le
  re-réclame pas (sinon la dette serait comptée deux fois).
- **CA3/CA12/2065 néantes ou déficitaires** : le pli est généré même à 0 € (la liasse se
  dépose toujours) ; taxé d'office, un dû nul n'émet rien (seule la légalité paie) et un
  EXCÉDENT non réclamé est PERDU (l'administration n'établit pas de remboursement d'office).
- **Taxation d'office micro (R613-10)** : base = seuil majoré 293 B × fraction de la
  périodicité × mois couverts, majorée de 5 %/15 % par déclaration micro manquante de l'année
  civile DÉJÀ actée au moment de la taxation (les manquements prononcés dans la même clôture
  ne s'y comptent pas encore) ; cotisations au régime courant (ACRE/VFL compris).
- **Intérêts de retard** : décomptés en mois de jeu entiers (mois courant − mois limite),
  jamais en jours ; ils tombent à la régularisation ou à la taxation, pas en flux continu.
- **Sortie du régime micro** (dépassement 2 ans ou 24 mois de CA nul) : le CA de la période
  micro en cours non encore déclarée s'éteint avec le régime (iso-comportement P2 — pas de
  déclaration de solde de sortie).
- **Avis de CFE arrêté à la génération** (clôture de novembre) : l'exonération ≤ 5 000 € et
  le montant sont figés sur le CA encaissé à fin novembre — décembre n'y entre pas.
- **Résultat fiscal approché et plis ignorés** : les charges URSSAF/TVA déclaratives ne
  rejoignent le résultat approché qu'à la signature (échéances émises) — ne pas déclarer
  gonfle marginalement le résultat imposable du mois ; le principal taxé d'office le corrige
  au mois de son émission.
- **Migration douce (sauvegardes P2-P4)** : amortisseurs anti-double-imposition —
  `acomptesISVersesN1` initialisé à `isN1` (l'ancienne mécanique payait l'IS N−1 via les
  acomptes de l'année N ⇒ premier solde 2572 à 0 €) et `acomptesTVAVersesN1` à Σ parts
  d'acomptes × TVA N−1 (95 % — l'ancien code ne décaissait jamais le solde de 5 %, la
  première CA12 réclame le vrai reliquat) ; convergence exacte en 12 mois.
- **Mandat EC** : honoraires re-barémés chaque mois au régime courant (micro < réel <
  acte III) ; le raccourci de déblocage « Année blanche » (6 mois) attend le système
  d'achievements (P8) — paramètre présent dans `guichetDesign.ts`, non branché.
- **Hors parapheur** (poussés automatiquement comme avant) : contribution OETH (décembre),
  forfait social sur la participation, pénalité d'index égalité, honoraires du CAC — obligations
  annuelles à déclaratif non modélisé ; le parapheur reste à 2-4 lignes/mois (spec §2.3).
- **`signerToutParapheur`** (décision moteur, complément au §7.2 de la spec) : politique
  « tout signer au pré-rempli » des bots headless (avancerNMois, scripts/simulate) — elle ne
  signe JAMAIS les plis pièges ; le bouton UI « Tout signer » de CAUCHEMAR doit passer les
  ids explicites via `declarationsSignees` pour signer aussi les pièges (§1.3).
- **Majoration post-mise en demeure** : assise sur `controles.majorationApresMiseEnDemeure30j`
  (art. 1728 2°, champ dédié livré par le rapport fiscal) — la spec §4.3 citait
  `majorations.manquementDelibere` (même taux, fondement 1729) ; le rapport fiscal prime.
- **DSN élargie** : le pli DSN porte les charges sociales employeur ET les contributions
  mensuelles assises sur la masse (formation, apprentissage — déclarées via la DSN en
  réalité), arrêtées à la clôture du mois de paie (plus exactes que l'ancien « effectif
  courant ») ; sa pénalité de manquement utilise l'effectif arrondi du tour du manquement.

## UI Guichet réel (P5bis — src/ui/cockpit/ParapheurDeclaratif, GardeFouCloture, wizard, FinDeRun)

- **Clamp d'affichage dupliqué** : la saisie de correction est clampée [0, préRempli] côté
  UI (`clampPresentation`) AVANT le buffer — pure présentation du clamp moteur identique
  (`appliquerSignaturesGuichet`), pour qu'aucun montant impossible ne s'affiche « signé ».
- **Badge « N déclarations en attente »** (parapheur + bouton FIN DU MOIS) : il compte TOUS
  les plis signables non signés, plis pièges CAUCHEMAR compris — les exclure trahirait le
  piège par simple comptage des lignes. Le garde-fou REALISTE, lui, les exclut (l'ignorance
  est la bonne réponse — et il n'y a pas de pièges hors CAUCHEMAR). Badge à 0 dès que
  l'auto-signature est active (DECOUVERTE, mandat EC, DAF) : rien n'attend le joueur.
- **Indices des plis pièges** : rendus dans un `<details>` replié « Vérifications d'usage
  avant tout règlement » du détail du pli — toujours présents (spec §1.3) mais il faut
  ouvrir et lire ; les étaler en clair sur la ligne annulerait la compétence anti-arnaque.
  La ligne « En cas d'oubli » (conséquences moteur) est omise pour un piège : l'afficher
  (« aucune conséquence ») serait la réponse donnée d'avance.
- **Lecture seule étendue** : la spec §5.1 ne cite que DECOUVERTE ; l'UI passe aussi en
  lecture seule sous mandat EC et DAF en poste (`sourceAutoSignature` ≠ null) — le moteur
  y ignore les signatures manuelles, afficher des boutons inertes serait mensonger. La
  résiliation du mandat reste accessible (section dédiée du cadre).
- **Pas de retrait de signature** : comme les réponses aux événements, une signature du
  buffer ne se retire pas — elle se remplace (re-signer ou [Corriger…] un autre montant)
  jusqu'à la clôture. Le buffer est vidé à chaque tour par le store.
- **Verdict du relevé FinDeRun** : tampon d'affichage (REDRESSÉ si ≥ 1 taxation d'office,
  sinon EN RETARD si ≥ 1 tardive, sinon VALIDÉ) — hiérarchie de présentation, aucun score ;
  ~~ids codex réservés en `data-codex`, libellé « fiche à venir » jusqu'à P8~~ liens branchés
  sur les fiches du codex depuis l'UI P7.

## Acte V — modules (P6 — engine/intl/ : pillar2, fx, cbam, transferPricing, withholding ; engine/finance/ipo.ts)

- **Pilier 2 — seuil d'assujettissement** : en droit, CA consolidé ≥ 750 M€ sur 2 des
  4 exercices précédents — modélisé sur le seul exercice courant (comparaison large ≥,
  `assujettiPilier2`).
- **Pilier 2 — exclusion de substance simplifiée** (APPROX) : deux taux forfaitaires
  (`INTL_2026.pilier2.exclusionSubstance`, taux transitoires GloBE 2026 : 9,4 % masse
  salariale + 7,4 % VNC des actifs corporels) sur des agrégats fournis par l'appelant. Les
  retraitements GloBE du résultat (impôts différés, crédits d'impôt qualifiés, élections,
  régimes de protection CbCR) ne sont pas modélisés ; le TEI est impôts couverts / profit
  comptable. Profit ⩽ 0 → TEI +∞ et top-up nul (DESIGN) ; impôts couverts négatifs → taux de
  top-up non plafonné (fidèle GloBE). L'agrégation se fait par juridiction avant calcul du TEI
  (`topUpGroupe`) ; la distinction IIR/UTPR/QDMTT (qui perçoit) relève du lot d'intégration.
- **Change — forward parfait** (APPROX) : la couverture verrouille exactement le cours initial
  sur 100 % du notionnel (pas de points de terme, déport/report, appels de marge) ; tout le
  prix de la couverture est le coût annuel paramétré (`FX_2026.couvertureForward`, clampé aux
  bornes), proraté par la durée en mois. Le coût est assis sur |notionnel| (une dette couverte
  coûte autant qu'une créance).
- **Change — exposition nette** : les flux d'une même devise se compensent en amont (le net
  est fourni par l'appelant) ; l'exposition totale est la Σ des |contre-valeurs| hors EUR —
  aucune corrélation entre devises. Le tirage des cours mensuels (volatilité seedée) relève du
  lot d'intégration.
- **CBAM — intensités par défaut** (APPROX) : valeurs forfaitaires de la table
  `INTL_2026.cbam.intensiteCarbone` (pas d'émissions réelles vérifiées ni de déduction du prix
  carbone déjà payé au pays d'origine) ; produit couvert absent de la table (engrais,
  hydrogène, électricité) → coût nul tant que l'appelant ne fournit pas d'intensité. Seuil de
  minimis annuel : exonéré au seuil exactement (assujetti strict >, convention alignée OSS).
  Le calendrier d'achat des certificats (`achatCertificatsApartirDe` 2027) n'est pas consommé
  par le module — lot d'intégration.
- **Prix de transfert — assiette symétrique** (APPROX) : l'assiette de redressement est la
  distance de la marge à la borne de pleine concurrence la plus proche × CA d'assiette, sans
  tenir compte du sens du flux ni de la juridiction qui redresse (en réalité, seule la France
  redresse dans un sens donné selon que le flux appauvrit la base française). Bornes larges
  (aux bornes exactement : conforme). Le tirage du contrôle, les pénalités et l'ajustement
  corrélatif relèvent du lot d'intégration. Documentation : seul le critère de CA consolidé
  ≥ 150 M€ est modélisé (pas l'actif brut ni l'appréciation au niveau du groupe).
- **Retenues à la source — crédit conventionnel simplifié** (APPROX) : butoir apprécié revenu
  par revenu sur un montant d'impôt français fourni par l'appelant (QPFC × IS pour un
  dividende mère-fille), sans report dans le temps ni panier par pays ; l'excédent de retenue
  est définitivement perdu. Taux conventionnels par pays = APPROX config (directives UE à 0,
  conventions FR-US/MA/CN arrondies au cas général — pas de distinction participation/
  portefeuille ni de taux réduits sectoriels).
- **IPO — primaire pur** (APPROX) : l'introduction est une augmentation de capital
  (actions nouvelles), pas de cession secondaire par les actionnaires existants — le flottant
  est exactement la part du marché post-money et, sur Euronext Growth, le flottant en valeur
  égale le montant levé. La décote d'introduction (bornes `decoteIntroduction` — APPROX
  marché) s'applique à la pré-money entière ; défauts de `decote`/`coutsPct` au milieu de leur
  fourchette (DESIGN). Éligibilité réduite à deux critères de données (montant minimal,
  `anneesComptesCertifiesMin` 3 exercices certifiés — APPROX Euronext) ; le coût annuel de
  cotation (milieu de la fourchette de la donnée) est décaissé au mois anniversaire depuis
  l'intégration P6.

## Couche IA (P7 — src/ai/ : providers, orchestrateur, personas, actions)

- **Modèle WebLLM par défaut** : `Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC` (catalogue MLC
  courant) — choix de DESIGN : éditeur français, meilleur compromis français/JSON ≤ 4B ;
  téléchargement ~2 Go one-shot, cache IndexedDB géré par la lib. Réglable par configuration.
- **Modèles API par défaut** (design, réglables) : Groq `llama-3.3-70b-versatile`, Gemini
  `gemini-2.0-flash`, OpenRouter `meta-llama/llama-3.3-70b-instruct:free` (les modèles non
  « :free » sont refusés à la construction), Ollama `llama3.2`. Ces identifiants de modèles
  gratuits peuvent expirer côté fournisseur — à re-vérifier au déploiement puis
  périodiquement (l'échec bascule proprement sur rules, le jeu reste jouable).
- **isAvailable sans réseau** pour les APIs à clé : présence d'une clé non vide, pas un ping —
  une clé invalide n'est détectée qu'au premier chat (échec → bascule rules). Ollama, lui,
  sonde réellement `/api/tags`.
- **Bornes moteur transmises par l'appelant** : les fonctions de `src/ai/actions.ts` clampent
  dans les bornes REÇUES (naoEnCours.bornes, bornesTermSheet…) — LEVÉE (P7) : les sessions du
  store figent à l'ouverture des bornes produites par le moteur, et le turnResolver re-clampe
  de toute façon chaque décision issue d'une négociation (R2, double filet).
- **Bornes de prêt, conditions fournisseur/client, delta de réputation** : les TYPES de bornes
  (BornesPret, BornesFournisseur, BornesClientGrandCompte, BornesReputation) sont définis par
  la couche IA ; ~~le moteur n'expose pas encore de calculateur dédié~~ LEVÉE (P7) :
  `engine/nego/bornes.ts` les produit côté moteur (bornesPret, bornesFournisseur,
  bornesClientGC, bornesInterview + adaptateurs `…DepuisEtat`).
- **Arbres de décision rules** : seuils (acceptation banquier à ratio dettes/CA < 0,6,
  revendication NAO à 55-95 % de la fourchette selon climat, contre-valo VC à 15-45 %…) = pur
  DESIGN de négociation, commentés dans `rules.ts` ; re-clampés par actions.ts de toute façon.
- **dialogues.ts** : chargement tolérant (import.meta.glob) — formes acceptées : exports
  `DIALOGUES`/`DIALOGUES_PERSONAS`/`default`, clés rapprochées par normalisation
  (accents/casse/séparateurs), valeurs chaînes ou objets `{texte|text|replique}` aplatis.
  Si le lot dialogues choisit une autre forme, le fallback dégrade sur 3 répliques neutres
  intégrées par persona (le jeu reste jouable, moins varié).
- **Défauts d'affichage dans les contextes compacts** : climat social 70 (aligné eventEngine),
  arrondis € via Math.round — compaction de PROMPT uniquement, le moteur ne s'arrondit jamais.
- **enFallback** : false quand rules est le provider CHOISI (aucune alternative dispo — mode
  assumé) ; true seulement quand un provider actif a échoué (invalide ×2, timeout, réseau) et
  que rules a pris le relais sur cette réponse.

## Codex « Permis d'entreprendre » (P8 amorcé — src/data/codex.ts)

- **Durées légales citées en toutes lettres** dans certains corps de fiches (90 jours avant la
  première déclaration micro, 24 mois de CA nul avant radiation, DSN au 5 ou au 15, dates
  d'acomptes IS, CA12 au deuxième jour ouvré après le 1er mai, période contrôlable de trois
  ans) : les champs correspondants existent DÉSORMAIS dans `legalFR2026.ts` depuis P5bis
  (`micro.declarationCA.*`, `sortieRegimeApresMoisCANulConsecutifs`, `salaries.dsn.*`,
  `tva.reelSimplifie.*`) — sauf la période contrôlable de trois ans, toujours non portée.
  Toutes ces valeurs sont vérifiées CERTAIN par le rapport fiscal 2026 ; la bascule des corps
  de fiches sur des `{ref:...}` est une amélioration post-1.0 (texte et données déjà
  cohérents). Les montants en € et les taux en % passent, eux, déjà TOUS par `{ref:...}`
  (testé par regex dans `tests/data/codex.test.ts`).
- **Trois racines de références** : `LEGAL_FR_2026`, `GROWTH_2026` et `INTL_2026` (seuil OSS)
  — les trois fichiers de vérité légale, conformément à R1.
- **Fiche `codex/seuils-sociaux`** : le délai de consolidation des seuils (loi Pacte) est
  mentionné sans son chiffre (cinq ans), non porté par les fichiers de vérité à ce stade.
- **Fiche `codex/lbo-covenants`** : levier, taux de dette senior et plafond de covenant sont
  présentés dans le texte même comme des repères de MARCHÉ 2026 (données `GROWTH_2026.lbo`,
  APPROX marché), jamais comme des règles légales.
- **Sources** : URLs vérifiées en ligne le 2026-07-10 (codes HTTP 200) sauf legifrance.gouv.fr
  et economie.gouv.fr qui refusent les clients non-navigateurs (403 anti-bot) — l'URL de la
  section R613 du CSS provient du rapport fiscal sourcé, les autres sont des racines de codes
  Légifrance stables (CGI, code de commerce) et la page DGCCRF canonique.

## Événements acte V (P8 amorce — engine/events/ + data/events.ts)

- **Seuil d'acte 5 du tirage** : fallback effectif ≥ 1 000 (`TIRAGE_EVENEMENTS.seuilEffectifActe5`,
  DESIGN aligné sur le jalon s1000 et le critère d'effectif CSRD de `GROWTH_2026.seuils.csrd`,
  verrouillé par test) — LEVÉE (P6) : l'acte V RÉEL (effectif ≥ 1 000 OU filiale étrangère OU
  cotation) est dérivé par `sim/acte.ts` et transmis au tirage par le turnResolver ; le pool
  acte V (taggé `actes: [5]` uniquement) est tirable dès l'entrée en acte V.
- **Flags « signaux »** : `OPA_HOSTILE_LANCEE`, `PROFIT_WARNING_EXIGE`, `CONTROLE_PILIER2` et
  `CONTROLE_PRIX_TRANSFERT` posent un booléen d'état + une alerte, AUCUN montant n'est calculé
  à l'application : le calcul (top-up sur le TEI minimal, réintégrations aux bornes de pleine
  concurrence, boss OPA — défenses, perte de contrôle) est consommé par l'intégration P6 sur
  `INTL_2026`/`GROWTH_2026` (R2).
- **Seuil de l'offre publique obligatoire (30 %)** : ~~absent des trois fichiers de vérité
  légale~~ LEVÉE (P6) : `GROWTH_2026.opa.seuilControle` (0,30 — L. 433-3 CMF) porte le seuil ;
  les corps d'événements continuent de le désigner sans le chiffrer (« seuil réglementaire
  déclenchant le dépôt obligatoire d'une offre publique », vérifié par test — R2).
- **CHOC_CHANGE / EMBARGO_PAYS** : effets à durée portés par l'état (`chocsChange` /
  `embargos`, champs optionnels JSON purs — compat sauvegardes), purgés par
  `purgerEffetsExpires` ; un nouvel effet sur le MÊME pays REMPLACE le précédent (design,
  pas de cumul), les pays différents coexistent. La sémantique (facteur sur les flux
  convertis du pays, suspension des flux sous embargo) est consommée par le module
  international P6 via `facteurChocChange` / `embargoActif` — sans lui, seuls l'état et
  l'alerte existent.
- **Filtre filiales étrangères** : tag `filialesEtrangeresRequises`, filtré par le paramètre
  optionnel `filialesEtrangeres` du tirage — à défaut, dérivé du champ optionnel `pays` de la
  vue structurelle des filiales (`ExtensionEtatActe4.filiales`). LEVÉE (P6) : le turnResolver
  passe désormais la valeur RÉELLE (`filialeEtrangerePresente`, dérivée de
  `groupe.filiales[].pays`) — sans filiale étrangère elle vaut false, égale au défaut : les
  runs antérieurs restent identiques à l'octet.
- **Montants de design** : dépenses d'événements acte V à l'échelle groupe (60 k€ à 1,2 M€),
  cohérentes avec le pool acte IV ; le dividende marocain est encaissé NET de la retenue à la
  source conventionnelle (`COUNTRIES_2026.MA`), calcul effectué dans le fichier data (R1) ;
  la subvention de relocalisation est bornée par `LEGAL_FR_2026.aidesCreateur.france2030`.

## Intégration acte V (P6 — turnResolver, sim/acte.ts, state.ts)

- **Jalons d'entrée en acte V** (`sim/acte.ts`, DESIGN spec — pas des valeurs légales) :
  effectif ≥ 1 000 (aligné s1000/CSRD) OU filiale hors de France OU cotation en bourse. La
  spec cite « filiale hors-UE » ; le jeu retient hors-FRANCE (toute filiale à l'étranger
  change l'échelle : change, retenues, prix de transfert jouent dès l'UE hors France).
- **Filiales étrangères en EUR de référence** : les agrégats (`ebitdaMensuelMoyen`, `ca`,
  `treso`) restent stockés en contre-valeur EUR au cours de départ `FX_2026.coursDepart` ;
  seuls les FLUX mensuels se convertissent au cours seedé du mois (facteur
  `coursDepart/coursDuMois × facteurChocChange`, via `fx.ts`). Le STOCK de trésorerie locale
  n'est jamais réévalué (pas d'écart de conversion bilanciel) — APPROX. La dotation en
  capital arrive telle quelle dans la caisse locale.
- **Marche des cours (fork `a5-fx`)** : pas mensuel = `FX_2026.volatiliteMensuelle` (donnée),
  cours clampé à ±20 % du cours de départ (`FX_DEVIATION_MAX`, DESIGN : le change bouscule
  les marges sans les anéantir). `coursDevises` n'est posé — et le fork consommé — que si une
  filiale étrangère existe (garde-fou octet). Une devise entre dans la marche au tour qui
  suit la création de la première filiale qui la porte.
- **Greenfield étranger** : EBITDA mensuel initial = capital × 1,5 % × (100 / indice de coût
  salarial du pays) — DESIGN : charges et salaires locaux sont ABSORBÉS dans ce rendement
  (R9 : agrégats, pas de simulation de marché par filiale). Le marché local compose ensuite
  l'EBITDA moyen au rythme de `croissanceMarcheAnnuelle/12` (donnée pays) — appliqué aux
  seules filiales étrangères, les filiales françaises gardent leur agrégat P5 constant.
- **Embargo** : `embargoActif` gèle le CA ET l'EBITDA du mois de la filiale du pays (0 dans
  les flux et la consolidation) — la trésorerie locale et les fees déjà en caisse restent
  accessibles (les mesures visent les flux d'activité, pas la caisse — DESIGN). L'implantation
  dans un pays sous embargo est refusée.
- **Retenues à la source** : uniquement sur les DIVIDENDES remontés (les intérêts/redevances
  intragroupe n'existent pas comme flux dans le modèle). Impôt français « sur ce revenu » du
  butoir approché à `baseImposable × taux normal IS` ; le crédit conventionnel s'impute sur
  `isN1` à la bascule d'année, plancher 0, SANS report ni panier par pays — un exercice
  déficitaire perd le crédit (comportement conforme au butoir, mais sans la temporalité fine).
- **Pilier 2** : vérification à la bascule d'année seulement (l'impôt est annuel) — le flag
  `CONTROLE_PILIER2` y attend et force la vérification sous le seuil (contrôle blanc :
  alerte, aucun flux). CA consolidé apprécié par `caAnnuelConsolideApproche` (jalon d'acte,
  pas la consolidation exacte) — APPROX. Impôts couverts = ceux du modèle : IS local des
  filiales étrangères au taux RÉDUIT du pays quand il existe (DESIGN assumé : la filiale
  optimise localement, c'est précisément le TEI que le top-up rattrape — la Pologne à 9 %
  produit le golden T20 en situation), IS d'ensemble/individuel côté France. Exclusion de
  substance non mobilisée (aucune masse salariale par filiale — top-up conservateur).
  QDMTT / IIR / UTPR non modélisés : le top-up est décaissé par la mère en échéance fiscale
  française (type SOLDE_IS), quel que soit le mécanisme réel de collecte.
- **CBAM** : gué acte V + année ≥ `achatCertificatsApartirDe` (donnée) — les volumes des
  actes I-IV sont réputés sous le seuil de minimis (DESIGN, garde-fou octet). Tonnes du mois
  dérivées des coûts variables (part importée et prix de la tonne par archétype importateur —
  table `CBAM_IMPORTATEURS`, heuristique secteur DESIGN : atelier-laser/plombier → acier,
  greentech → aluminium). Le coût ANNUEL se recalcule sur le cumul (minimis et quotas dans
  `coutCBAM`), le mois règle le delta — un changement de part de quotas gratuits en cours
  d'année (événement `cbam-fin-quotas-gratuits`, permanent une fois vu) rattrape donc
  rétroactivement le cumul dans le mois du changement. Part transitoire 0,5 avant
  l'événement — APPROX phase-out 2026-2034.
- **Prix de transfert** : seuls les management fees vers les filiales ÉTRANGÈRES nourrissent
  l'assiette (écart mensuel aux bornes « services » de la donnée, marge = fees/CA du mois) ;
  l'assiette s'accumule SANS prescription jusqu'au contrôle (pas de fenêtre de 3 ans).
  Contrôle : flag événementiel = immédiat à la clôture du tour ; tirage annuel `a5-pt` à la
  bascule (proba 0,2 DESIGN) seulement si documentation requise (donnée) ET écart > 0.
  Redressement : rappel au taux STANDARD du pays de chaque juridiction + majoration
  « manquement délibéré » (A9) appliquée par toutes les juridictions — APPROX ; décaissé par
  la mère (convention groupe des squelettes). Pas de perte de légalité (différend
  d'évaluation, pas une fraude).
- **Contrôle domestique des fees (a4-fees-controle) vs prix de transfert** : les filiales
  ÉTRANGÈRES sont EXCLUES de la boucle de réintégration AAG à la bascule (revue acte V) —
  leur canal de sanction est exclusivement le contrôle PT ci-dessus ; sans ce filtre, la
  fraction des fees au-delà du prix de marché était redressée deux à trois fois (rappel à
  l'IS français + IS local sur le résultat gonflé + redressement PT). Le filtre est APRÈS le
  tirage : le fork `a4-fees-controle` reste consommé une fois par bascule (R6, garde-fou
  octet actes I-IV). Nuance résiduelle : `risqueRedressementFees` reste évalué sur TOUTES
  les filiales (max) — un groupe dont seules les filiales étrangères surfacturent peut donc
  déclencher un contrôle domestique qui ne trouve rien (tirage blanc sans effet ni alerte,
  fork nommé : aucun impact sur les autres flux aléatoires).
- **IPO** : années de comptes certifiés DÉRIVÉES de l'historique (rapports où les honoraires
  CAC ont été payés — aucun champ d'état, garde-fou octet) ; juste valeur pré-IPO = EBITDA
  consolidé approché × multiple sectoriel ; décote et frais au MILIEU des fourchettes de la
  donnée (le joueur ne les négocie pas — DESIGN) ; flottant non conforme ⇒ l'opération
  échoue sans flux. Frais annuels de cotation au mois calendaire anniversaire, milieu de
  fourchette. Gate d'acte IV sur la décision (une introduction se prépare en groupe — DESIGN).
- **Profondeur de marché de l'IPO (borne R2, revue acte V)** : le montant levé est CLAMPÉ
  par le moteur à `montantLeveMaxIPO` (= valo d'introduction × d/(1−d), d = `DILUTION_IPO_MAX`
  0,49 de equity.ts) — le flottant ne dépasse jamais la dilution IPO max de design, le
  fondateur garde la majorité ; si le plaçable tombe sous le ticket minimal (valorisation
  faible ou nulle), l'introduction est refusée avec alerte. Avant cette borne, un montant
  arbitraire (voire une valorisation nulle) donnait un flottant ≈ 100 % « conforme » et
  créditait la trésorerie sans limite. Même logique côté levées privées : le stade IPO est
  exclu de la décision `leveeDeFonds` (ticket ouvert [10 M€, +∞)) — au-delà du plafond
  série B/C, l'alerte renvoie vers `entrerEnBourse`. La prévisualisation UI (CarteBourse)
  n'applique pas ce clamp (champ libre, préviz indicative) : l'alerte de clôture fait foi.
- **Profit warning** : sans réponse pendant 2 mois, le silence vaut TAIRE (DESIGN, pattern
  NAO). Effets bornés moteur : COMMUNIQUER = demande ×0,95 pendant 3 mois + légalité +2 ;
  TAIRE = réputation −0,3 + légalité −8 — le « risque AMF » passe par les événements
  existants (le score de légalité dégradé les rend éligibles), pas par une amende dédiée.
- **OPA hostile (boss)** : gisement = flottant (cotée) ou parts INVESTISSEUR (non cotée) —
  un chevalier blanc entré au capital d'une précédente OPA redevient visable par la
  suivante (DESIGN : les alliances ne sont pas éternelles). Rafle mensuelle 15-35 % du
  gisement restant (fork `a5-opa`), à partir du tour suivant l'ouverture ; l'initiateur
  retire son offre dès que le seuil de contrôle devient mathématiquement inatteignable
  (acquis + restant < seuil) — le rachat d'actions peut donc TUER l'offre, c'est la défense.
  Rachat au prix d'offre (valorisation approchée × (1 + prime)), titres relués au SEUL
  fondateur (annulation simplifiée — APPROX : la relution réelle profiterait à tous). Les
  achats de l'initiateur se font auprès des porteurs, AUCUN flux chez la société. Cause de
  fin dédiée `PERTE_CONTROLE_OPA` (écran FIN complété).
- **Événements `groupeRequis` toujours hors tirage (préexistant, HORS périmètre P6)** : le
  turnResolver ne passe pas le paramètre `groupe` au tirage et ne pose jamais la vue
  `ExtensionEtatActe4.filiales` — le défaut dérive false même avec un groupe réel. Corriger
  changerait les pools de tirage des runs acte IV existants (garde-fou octet P6 prioritaire) :
  report assumé post-1.0, à traiter par un lot qui assume la rupture de seed.
- **Intégration fiscale** : le périmètre intégrable exclut désormais explicitement les
  filiales étrangères (art. 223 A — IS français requis) ; les filiales FR sans champ `pays`
  gardent le comportement P5 à l'identique.
- **Test « ACTE V JOUABLE »** (`tests/integration/acte5.test.ts`) : la trajectoire de
  référence (saas-b2b, seed 20260712, 60 ETP → holding → filiale US, 18 clôtures sur deux
  bascules d'année) joue avec un matelas de trésorerie de TEST (200 M€), une filiale
  FRANÇAISE de convention injectée via l'état (le pipeline M&A complet vit dans
  acte4.test.ts) qui porte l'EBITDA consolidé de la valorisation d'introduction, des
  exercices forcés VIA L'ÉTAT (résultat 2026 de la mère pour un IS vérifiable à l'euro ;
  profit polonais 2027 + seuil de CA consolidé pour rejouer le golden T20 en situation) et
  une réputation reposée avant l'appel au chevalier blanc (les événements du run peuvent
  l'éroder). Les flags d'événements (`profitWarningExige`, `opaHostileEnCours`) sont posés
  par l'état — même convention que les événements qui les portent. La trésorerie de la MÈRE
  n'est jamais patchée : la réconciliation reste chaînée sur les 18 tours. Le test valide la
  MÉCANIQUE de l'acte V, pas l'équilibrage économique (P9).

## UI acte V (P6 — src/ui/cockpit/ : onglet Monde, carte Bourse, bannière OPA, conformité mondiale)

Duplications d'affichage et partis pris DA — l'UI ne calcule rien, mais quelques conventions
du moteur sont RECOPIÉES côté présentation (le moteur reste seul juge à la clôture) :

- **Carte du monde = grille de vignettes-pays** (pas de SVG cartographique) : parti pris DA
  documenté — la mappemonde du guichet est un classeur de fiches Cerfa, la grille dégrade
  naturellement en liste sous 640 px (mission « la carte dégrade en liste »).
- **Facteur de conversion d'affichage** (`CarteMonde.facteurConversionAffichage`) : miroir du
  helper interne du turnResolver, composé exclusivement de fonctions PURES du moteur
  (`versEuros`/`depuisEuros`/`coursDepart` de fx.ts, `facteurChocChange` d'eventEngine) sur le
  cours du mois porté par l'état — si la convention moteur change, ce miroir doit suivre.
- **« TEI local (taux appliqué) »** : lu dans `COUNTRIES_2026[pays].is` (réduit s'il existe,
  sinon standard) — c'est le taux que le turnResolver applique aux filiales étrangères, pas un
  TEI GloBE recalculé (le vrai TEI vit dans les alertes Pilier 2 du rapport, reprises telles
  quelles).
- **Libellés pivots dupliqués** pour RETROUVER les lignes du rapport (jamais pour recalculer) :
  `Management fees — `, `Dividende remonté — `, `Retenue à la source — ` (CarteMonde),
  `Certificats CBAM — ` (ReglementationMondiale), `Honoraires du commissaire aux comptes`
  (CarteBourse — dénombrement des exercices certifiés, même dérivation d'historique que le
  moteur `anneesComptesCertifies`).
- **Prévisualisation IPO indicative** : `structurerIPO` sur COPIE `structuredClone` (pattern
  CapTableVue, non-mutation testée), avec une juste valeur pré-IPO d'AFFICHAGE = EBITDA
  consolidé du dernier rapport × 12 × multiple sectoriel (fonctions moteur `valorisationSimple`
  / `multiplesSectoriels`) — le turnResolver arrête la sienne sur `ebitdaAnnuelConsolide`
  (conventions d'annualisation différentes en cours d'année) ; l'écart est assumé et signalé
  à l'écran (« valorisation définitive arrêtée à la clôture »). Idem pour la « valorisation
  indicative » de la société cotée.
- **Constantes de design du moteur dupliquées pour l'affichage** :
  `PW_DELAI_SILENCE_AFFICHAGE = 2` (PW_MOIS_INACTION_MAX) et
  `REPUTATION_CHEVALIER_AFFICHAGE = 4` (OPA_REPUTATION_CHEVALIER_BLANC) — non exportées par le
  turnResolver, le gating UI (bouton chevalier désactivé) est un confort : le moteur re-vérifie.
- **Conséquences du profit warning décrites qualitativement** (textes miroirs des alertes
  moteur) : les facteurs chiffrés (demande ×0,95 sur 3 mois, réputation −0,3, légalité ±)
  ne sont pas exportés — aucun chiffre n'est inventé côté UI.
- **Placement de la carte Bourse et de l'implantation** : dans l'onglet Monde dès qu'il existe
  (filiale étrangère OU cotation), sinon dans l'onglet Groupe — le point d'entrée de l'acte V
  doit précéder l'onglet qu'il ouvre (une seule instance rendue à la fois).
- **Bannière OPA au-dessus des onglets** (pas dans un volet) : boss fight, lisibilité
  prioritaire ; le « compte à rebours » est la jauge de titres acquis contre le seuil de la
  donnée (`GROWTH_2026.opa.seuilControle`) + les points de capital restants (différence de
  présentation de deux valeurs affichées).
- **Clamps d'affichage** : dotation en capital et rachat d'actions plancher 0 côté formulaire ;
  le moteur re-clampe (trésorerie, gisement, embargo) — comme partout ailleurs (R2).

## Worker de clôture & bench R9 (P6 — src/workers/turnWorker.ts, gameStore, scripts/bench.ts)

- **Le worker ne rejoue jamais un calcul différent** : il expose la MÊME `resoudreTour` que le
  fallback synchrone (chemin unique, R6) — état/décisions/rapport traversent postMessage par
  clonage structuré (types 100 % JSON, contrainte déjà tenue par les sauvegardes). En
  environnement sans `Worker` (tests jsdom, tsx headless, SSR), le fallback est STRICTEMENT
  synchrone : l'état est posé avant le retour de la promesse, comme depuis P3.
- **Repli définitif en cas d'échec du worker** : au premier échec (chargement, message), le
  worker est condamné pour la session et le tour est recalculé en direct — une erreur légitime
  du moteur se reproduit à l'identique (fonction pure) et se propage comme avant.
- **Ré-entrance ignorée, pas signalée** : pendant une clôture asynchrone (`clotureEnCours`),
  un second `finDuMois` retourne sans rien faire (le bouton UI est de toute façon désactivé) ;
  un tour résolu devient orphelin si la partie a changé pendant le calcul (retour accueil,
  chargement, import) — il est abandonné sans toucher l'état.
- **Bench (scripts/bench.ts) = conventions de test d'intégration, pas une partie jouée** :
  trésorerie de bench 2 G€ (mesurer le coût d'un tour, pas la survie), pools ETP/holding/
  historique CAC injectés, 8 filiales étrangères greenfield + IPO montées par de vrais tours ;
  toutes les constantes sont du DESIGN (`BENCH_DESIGN`), aucune valeur légale. La porte CI ne
  borne que la MÉDIANE (< 200 ms/tour) — p95/max sont rapportés à titre indicatif (les runners
  partagés font des pics) ; le test de fumée `tests/scripts/bench.test.ts` ne borne aucune
  durée, il vérifie le montage et met le script sous `tsc --noEmit`.

## Couche IA branchée : bornes de négociation, sessions, saviez-vous, EC narratif (P7 — engine/nego, engine/sim/saviezVous, src/ai/{negociation,reglages,narration}, gameStore)

- **bornesPret** partage la mécanique d'octroi d'`evaluerDemandePret` : CA annualisé = dernier
  mois encaissé × 12 (APPROX du turnResolver), apport = trésorerie positive ; fourchette de
  taux LÉGALE (`aidesCreateur.pretBancaire`) dont le plancher remonte linéairement quand le
  score de légalité baisse (DESIGN) ; fenêtre de durée 12-84 mois (DESIGN).
- **bornesFournisseur** : volume d'achats mensuel ≈ CA encaissé × (1 − marge brute) (APPROX,
  même modèle de coûts que le turnResolver) ; remise en courbe saturante 2 → 10 % (DESIGN,
  mi-course à 50 k€/mois) ; délai plafonné au maximum légal LME (donnée).
- **accordFournisseur (décision)** : la remise clampée devient un `COUT_MULT` de 12 mois
  (DESIGN, renégociable — un seul accord actif, remplacement) ; le délai de paiement négocié
  est contractuel mais SANS effet de trésorerie — les achats du jeu se décaissent comptant.
- **contratGrandCompte (décision)** : volume = `DEMANDE_MULT` 12 mois, bonus 15 % (DESIGN)
  rogné par la remise consentie — la remise par client n'est pas modélisée (prix affiché
  constant), le délai imposé n'affecte pas le BFR (délais de paiement figés par segment).
  Refusé sans segment B2B.
- **bornesInterview** : ±0,5 étoile par interview (DESIGN), resserrées aux bords de l'échelle
  0-5 ; le delta vient de la TONALITÉ de l'article (projection actions.ts), jamais d'un
  chiffre libre de l'IA, et le turnResolver re-clampe.
- **Sessions de négociation** : bornes FIGÉES à l'ouverture (si l'état bouge dans le mois, le
  re-clamp moteur à l'application fait foi) ; 6 échanges maximum, ouverture comprise ; la
  session ne survit pas à la clôture du mois (bornes périmées) ; l'orchestrateur (classe) vit
  au niveau module du store — seule la session (JSON pur) est dans l'état Zustand.
- **« Le saviez-vous ? »** : détection « la mécanique est active ce mois-ci » + mémoire
  persistée (`saviezVousVus`) — sur une sauvegarde antérieure reprise en cours de route, les
  cartes des actes déjà traversés s'égrènent UNE par mois (rattrapage pédagogique assumé).
  `PREMIER_EXPORT_UE` est indétectable tant que la mécanique OSS/export n'est pas branchée
  dans la boucle mensuelle (condition constante false — R8). `PREMIERS_DIVIDENDES` se détecte
  sur les dividendes REMONTÉS de filiales (seul flux de dividendes de la boucle actuelle).
  Le texte legacy `rapport.leSaviezVous` (moteur, chiffres légaux) et l'id de carte
  `rapport.saviezVous` coexistent — l'UI choisit son rendu.
- **Expert-comptable narratif** : couche de PRÉSENTATION portée par le store
  (`noteECNarrative`) — jamais dans l'état de partie ni les sauvegardes (un provider LLM
  n'est pas déterministe, R6) ; placeholders remplis avec des valeurs du rapport moteur
  (total décaissé, part de marché, mois calendaire) formatées à l'affichage.
- **Réglages IA** : localStorage uniquement (`kbis:ia:reglages`) ; WebLLM et Ollama sont
  candidats sur OPT-IN explicite seulement (pas de téléchargement de 2 Go ni de sonde
  localhost subis) ; sans réglages, aucun candidat ⇒ « rules », zéro réseau (les tests en
  dépendent).
- **Bundle** : la couche IA statique (zod, 11 personas, orchestrateur, provider rules) ajoute
  ≈ 0,2 Mo au chunk principal (1,0 → 1,2 Mo) ; `@mlc-ai/web-llm` reste un chunk PARESSEUX de
  5,7 Mo jamais chargé sans opt-in, `dialogues.ts` un chunk paresseux de 53 ko — le
  code-split global reste au programme P8.
- **Périmètre du test « COUCHE IA BRANCHÉE »** (`tests/integration/p7.test.ts`) : matelas de
  trésorerie de test (30 M€), climat social 55 et régime TVA réel normal patchés VIA L'ÉTAT,
  fetch global et localStorage remplacés par des stubs de test — on prouve la mécanique P7
  (bornes, clamp, parapheur, R4/R6, zéro réseau), pas l'équilibrage économique (P9).

## UI couche IA & pédagogie (P7 — src/ui : SalleNegociation, JaugeIA, ReglagesIA, Codex, CarteSaviezVous)

- **Papier à en-tête de la salle de négociation** : les libellés d'expéditeur/service des 6
  personas sont des constantes de PRÉSENTATION dupliquées dans `SalleNegociation.tsx` — les
  noms de `dialogues.ts` ne sont pas importés pour préserver son chunk paresseux (53 ko).
- **Champs de réponse clampés à l'affichage** dans les bornes de la session (figées à
  l'ouverture) — clamp de confort : actions.ts clampe la sortie du persona et le turnResolver
  re-clampe la décision (R2), le clamp UI n'est jamais la protection.
- **Ticket de la term sheet figé dans la salle** : changer le montant changerait le stade
  (`stadePourMontant`) alors que les bornes de la session sont figées à l'ouverture — seule la
  pré-money s'ajuste ; pour changer de ticket, rouvrir une négociation.
- **Plis de presse ouvrant une interview** : liste de DESIGN de 4 ids d'événements
  (`EVENEMENTS_INTERVIEW`, Bannette) — l'interview s'ajoute à la réponse au pli, elle ne la
  remplace pas ; une nouvelle ouverture remplace la session en cours (une salle à la fois).
- **Réglages IA appliqués à la prochaine conversation** : l'orchestrateur du store est caché
  par graine de fork (une par session/mois) — une clé saisie en cours de session ne prend
  effet qu'à la session suivante (le libellé « applicables à la prochaine conversation » le
  dit au joueur).
- **Test de disponibilité des providers à clé** = `isAvailable()` du provider (présence de
  clé pour Groq/Gemini/OpenRouter, WebGPU pour WebLLM, sonde locale pour Ollama) — aucune
  requête d'inférence n'est envoyée ; le préchargement WebLLM (bouton dédié, opt-in) déclenche
  le vrai téléchargement via un « ping » d'une complétion minimale.
- **Focus des modales** : `role="dialog"`, `aria-modal`, Échap et autoFocus sur la fermeture —
  même convention que les modales existantes (pas de piège de focus complet, backlog DA P8).
- **Quiz du codex** : score de session en état local (jamais persisté), une réponse par fiche
  et par ouverture du panneau — c'est un exercice, pas un examen.
- **Jauge IA** : reflète le DERNIER orchestrateur sollicité (état du store) — au repos elle
  affiche « hors-ligne (règles) » même si une clé est configurée mais jamais utilisée.

## Achievements & tutoriel (P8)

- **Détection des succès côté STORE** (finDuMois) : la méta-progression vit hors EtatPartie
  (IndexedDB `kbis:meta`), le moteur pur ne peut pas la lire — conséquence : les drivers
  headless qui appellent `resoudreTour`/`avancerNMois` en direct (scripts/simulate, tests
  moteur) ne débloquent AUCUN succès ; seuls les tours joués via le store en produisent.
- **`rapport.achievements` volatil** : posé sur le rapport publié (`dernierRapport`), absent
  de la copie poussée dans `etat.historique` — un succès n'entre jamais dans une sauvegarde
  de partie ; le déterminisme R6 du rapport publié est conditionné au MÊME profil méta
  (les tests d'intégration remettent la méta à zéro avant chaque run comparé).
- **Raccourci « Année blanche » du mandat EC non câblé** : `mandatECDebloquable` (moteur)
  ne voit pas la méta — le seuil réduit
  `GUICHET_DESIGN.moisSansManquementPourMandatSiAnneeBlanche` (6) est référencé mais inerte ;
  le câblage (injection du profil dans les décisions ou paramètre moteur borné) est un lot
  UI/moteur à part, reporté post-1.0.
- **« Contrôle blanc »** détecté par (contrôle URSSAF en attente au tour précédent) ∧ (aucun
  décaissement `LIBELLE_REDRESSEMENT_URSSAF` ce tour) — un choix d'événement qui éviterait le
  contrôle sans l'appliquer compterait comme blanc (approximation assumée, design).
- **« Casier vierge »** : scan des libellés de sanction (`/énalité|ajoration|edressement/`)
  sur les décaissements de l'historique + relevé déclaratif propre — évalué UNIQUEMENT à la
  fin d'un SPRINT (jamais en EMPIRE, qui n'a pas de fin heureuse détectable).
- **« Premier bénéfice »** assis sur `resultatCumuleAnnee` (résultat fiscal approché du
  moteur), pas sur un résultat comptable ; « Premier euro » sur le CA encaissé.
- **Auto-signaux du tutoriel** : le store signale PREMIER_TOUR, PREMIER_RAPPORT,
  PREMIER_EVENEMENT et PREMIER_SAVIEZ_VOUS ; les cinq déclencheurs UI (PHASE0_VOLET_1,
  PREMIERE_BANNETTE, PREMIER_PARAPHEUR, PREMIERE_ECHEANCE_URSSAF, PREMIERE_FIN_DE_MOIS)
  sont câblés par le lot da-ui (`AssistantCreation` volet 1, effet de montage du `Cockpit`).
  Le « saut avant » reste le filet : une étape jamais signalée est simplement sautée,
  pas bloquante.
- **Périmètre du test d'intégration P8 (QA)** : trajectoire golden seed 20260710 (food-truck
  MICRO DECOUVERTE, décisions scriptées prix constant + relances) — premier pli URSSAF signé
  au tour 4 (90 jours R613-8), premier événement au tour 3, dernière étape (saviez-vous) au
  tour 11 ; les signaux UI y sont joués par le driver comme le ferait le cockpit (les
  composants réels sont couverts par `tests/ui/p8.test.tsx`). La preuve « zéro RNG » de la
  détection est comportementale : une méta déjà PLEINE (rien à détecter) produit un état
  final octet à octet identique au profil vierge.
- **Méta chargée paresseusement** : avant `initialiserMetaProfil()` (accueil ou premier
  finDuMois), `tutorielFait` vaut false par défaut — un vétéran pourrait apercevoir l'étape 1
  si l'UI entrait en phase 0 sans passer par l'accueil ; finDuMois, lui, ATTEND toujours la
  méta avant de détecter (jamais de re-déblocage).
- **Import JSON = fusion de méta** : importer la partie d'un autre joueur fusionne aussi ses
  succès dans le profil local (union, jamais d'écrasement) — assumé : l'export est un outil
  de sauvegarde personnelle, pas un anti-triche.

## Périmètre

- Année légale figée : 2026 (pas d'évolution des barèmes en cours de partie, sauf trajectoires
  déjà votées : CVAE 2027/2028, facturation électronique 2027).
- Impôts non modélisés : taxe foncière, TVS/TAVS, C3S — évalués en P4-P5 et écartés
  (poids marginal sur la boucle de jeu), report assumé hors périmètre 1.0.
