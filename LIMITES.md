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
- **Équilibrage observé (simulate 100×60)** : la survie médiane tous archétypes tient les
  bornes (DECOUVERTE 100 %, REALISTE 99 %, CAUCHEMAR 96 % avec morts réelles), mais
  `marketplace-services` meurt PLUS en DECOUVERTE (33 %) qu'en CAUCHEMAR (100 %) : la demande
  dopée pousse la politique du bot à sur-embaucher des salariés structurellement déficitaires
  (coût employeur > marge produite par salarié), spirale d'impayés → radiation. Même schéma
  atténué pour `studio-jeu-video` et `saas-b2b`. À traiter en P9 (politique d'embauche du bot
  sensible au coût chargé, et/ou recalibrage `capaciteUnitesParSalarie` × marge de ces
  archétypes).
- **Licenciement** : indemnités de licenciement / préavis non modélisés en P2.
- **Octroi de prêt** : CA annualisé estimé par la banque = dernier mois encaissé × 12.
- **Solde d'IS** : l'IS de l'exercice clos est provisionné dans `isN1` et décaissé via les
  quatre acomptes de l'année suivante — pas de ligne « solde IS » distincte en P2.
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

## Périmètre

- Année légale figée : 2026 (pas d'évolution des barèmes en cours de partie, sauf trajectoires
  déjà votées : CVAE 2027/2028, facturation électronique 2027).
- Impôts non modélisés à ce stade : taxe foncière, TVS/TAVS, C3S — à évaluer en P4-P5.
