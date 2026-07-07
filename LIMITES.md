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
  (réserves d'audit) — le turnResolver P2/P3 ne les consomme pas encore (intégration P4).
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

## Périmètre

- Année légale figée : 2026 (pas d'évolution des barèmes en cours de partie, sauf trajectoires
  déjà votées : CVAE 2027/2028, facturation électronique 2027).
- Impôts non modélisés à ce stade : taxe foncière, TVS/TAVS, C3S — à évaluer en P4-P5.
