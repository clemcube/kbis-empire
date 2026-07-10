# GUICHET RÉEL — spec de design (lot P5bis)

> Statut : **arbitrée, prête à implémenter** (lead-dev + da-ui + fiscal-fr). Rédigée par le
> directeur créatif le 2026-07-10. Applique la règle **R-P** (docs/PEDAGOGIE.md) dans le respect
> de R1-R9. Priorités en cas de conflit : 1) réalisme légal FR, 2) fun & rejouabilité,
> 3) pédagogie, 4) profondeur financière — un chiffre légal n'est jamais faussé pour le fun,
> on ajuste le périmètre.

---

## 0. La leçon n° 1 : DÉCLARER n'est pas PAYER

Tout le lot repose sur cette distinction, qui est LA compétence que le jeu doit installer :

| | **Déclarer** (NOUVEAU — ce lot) | **Payer** (EXISTANT — inchangé) |
|---|---|---|
| C'est quoi | Transmettre le formulaire à l'administration (URSSAF, CA3, 2065, DSN…) | Le prélèvement/virement qui suit la déclaration |
| Dans le jeu | Un **pli déclaratif** à signer dans le parapheur, chaque mois | Une échéance dans `payerEcheances` (cashflow.ts) |
| Si ça rate | Manquement **déclaratif** : pénalité forfaitaire, majoration, **taxation d'office**, radiation | **Impayé** : majoration de retard, boule de neige `penalitesEnAttente`, assignation, LJ |
| Verrou | Sans signature, **aucun décaissement ne part** (et la dette naît plus grosse, plus tard) | Signer sans trésorerie = impayé classique |

Un joueur peut donc : déclarer et payer (bien), déclarer sans pouvoir payer (mal, mais
récupérable — c'est même le bon réflexe réel : *toujours déclarer, même sans trésorerie*),
sous-déclarer (fraude → fil rouge contrôles), ou ne pas déclarer (le pire, et le jeu le fait
sentir). Les deux échelles de sanctions coexistent et se cumulent — comme en vrai.

**Décision de design** : la mécanique de paiement (échéancier, impayés, majorations,
assignation, LJ) n'est PAS touchée. Le Guichet réel insère un étage AMONT : la naissance de
l'échéance.

---

## 1. Le flux joueur par difficulté

### 1.1 DECOUVERTE — l'expert-comptable virtuel

- Toutes les déclarations sont **signées automatiquement** par « votre expert-comptable »
  au montant exact, à la date limite. Zéro action requise, zéro pénalité possible.
- Chaque mois où au moins une déclaration a été traitée, **un pli unique** « Note de votre
  expert-comptable » arrive en bannette (informatif, non bloquant, tampon TRAITÉ) : il liste
  ce qui a été déclaré, le calcul en une ligne (montants du moteur, R2), la vraie date limite,
  et **ce qui serait arrivé en cas d'oubli** (le joueur apprend en lisant — R-P). Ton
  pince-sans-rire maison (« Nous avons télétransmis votre CA3. Vous nous remercierez plus tard. »).
- Le parapheur déclaratif (§5.1) est affiché en **lecture seule** : le joueur voit les lignes
  signées — il apprend la forme avant le fond.
- Ce pli explicatif ne passe PAS par le pool d'événements (aucun tirage RNG consommé, R6) :
  c'est un flux dédié du rapport (§7.4).

### 1.2 REALISTE — le joueur au guichet

- Chaque déclaration due arrive en **pli déclaratif** dans le parapheur au début du tour de sa
  date limite. Le joueur la signe (valide le pré-rempli), la corrige à la baisse
  (sous-déclaration → fraude, §4.3) ou l'ignore.
- **Garde-fou de clôture** (le « rappel J-7 » adapté au tour mensuel — arbitré) : si des
  déclarations restent non signées au clic FIN DU MOIS, une modale accessible liste les
  manquantes et leurs conséquences chiffrées par le moteur, avec « Retourner au parapheur »
  (défaut) et « Clôturer quand même ». Un tour = un mois : un rappel intra-mois séparé n'aurait
  aucun sens mécanique ; ce garde-fou EST la relance.
- Le **mandat à l'expert-comptable** est déblocable et payant (§5.3).

### 1.3 CAUCHEMAR — le guichet hostile

Identique à REALISTE, plus trois duretés (arbitrées) :

1. **Pas de garde-fou de clôture.** Le badge du parapheur est la seule alerte. FIN DU MOIS
   clôture sans confirmation.
2. **Plis pièges** : des faux courriers d'apparence officielle se glissent DANS le parapheur
   déclaratif (proba mensuelle seedée, fork RNG nommé `guichet-pieges`). Modèles calqués sur
   les vraies arnaques aux créateurs d'entreprise : « Registre National des Sociétés » payant,
   faux mandat SEPA URSSAF, annuaire professionnel obligatoire. Signer un piège = dépense
   perdue (ligne de flux), rien d'autre — l'ignorer est la bonne réponse et il disparaît au
   tour suivant sans conséquence. Des indices sont TOUJOURS présents (mention légale absente,
   IBAN hors FR, urgence artificielle « sous 48 h ») : c'est une compétence anti-arnaque
   réelle, pas une loterie.
3. **« Tout signer » signe aussi les pièges** (§5.1). En CAUCHEMAR, l'automatisme sans lecture
   coûte de l'argent — c'est le propos du mode.

**Arbitrage délais** : PAS de « délais plus courts » en CAUCHEMAR — la granularité mensuelle
ne le permet pas sans tricher sur les vraies dates (interdit, réalisme > fun). Le bruit vient
des pièges et de l'absence de filet, pas du calendrier.

**Arbitrage mandat EC** : disponible en REALISTE et CAUCHEMAR aux mêmes conditions de
déblocage et au même tarif. En CAUCHEMAR, l'EC gère les vraies déclarations mais **ne trie pas
votre courrier** : les plis pièges continuent d'arriver.

### 1.4 Compat difficultés × sauvegardes

Une sauvegarde P2-P4 chargée sans champ `guichet` : migration douce au premier tour
(périodicité MENSUELLE par défaut, aucun manquement rétroactif, relevé vierge). En
DECOUVERTE le comportement reste fonctionnellement l'auto-signature.

---

## 2. Les obligations couvertes, par acte

Convention générale : le pli déclaratif du tour M couvre la période arrêtée à M−1 (alignée sur
les compteurs existants, qui portent déjà « le mois précédent »). Il est généré à la clôture de
M−1, pré-rempli par le moteur (R2 : le moteur calcule, toujours), et doit être signé pendant le
tour M. Non signé à la clôture de M → MANQUANTE (§4).

### 2.1 Acte I — micro-entreprise

| Pli (nom réel) | Arrive au tour | Date limite affichée | Pré-rempli (moteur) | Choix joueur |
|---|---|---|---|---|
| **Déclaration de chiffre d'affaires — autoentrepreneur.urssaf.fr** (mensuelle) | M, pour le CA encaissé de M−1 | Dernier jour du mois (jour légal `micro.declarationCA.jourLimiteMensuelle` — à créer, §9.1) | CA encaissé de la période + cotisations résultantes (`calcMicroSocial`, ACRE et VFL compris) | Signer / corriger le **CA** à la baisse / ignorer |
| **Déclaration de chiffre d'affaires** (trimestrielle) | Mois suivant chaque fin de trimestre civil | Dernier jour de ce mois | CA encaissé du trimestre (nouveau compteur `guichet.caMicroPeriodeEnCours`) | idem |
| **Première déclaration** | Premier tour où ≥ `micro.declarationCA.premiereDeclarationJoursMin` (90 j légaux — à créer) se sont écoulés depuis la création | idem | CA cumulé depuis la création (les 3 premiers mois dans UN pli en mensuel) | idem |
| **Déclaration de CA nul** | Comme ci-dessus, même à 0 € | idem | 0 € — « à déclarer quand même » en toutes lettres | Signer / ignorer |

- **Choix de périodicité au wizard** (volet 4/7 « Statut », si MICRO retenu) : radio
  MENSUELLE (défaut) / TRIMESTRIELLE, avec l'arbitrage expliqué en deux lignes — mensuelle =
  12 petits prélèvements qui lissent la trésorerie, trimestrielle = 4 gros à provisionner
  soi-même mais 3× moins de paperasse. Le choix s'applique dans TOUTES les difficultés (le
  rythme de trésorerie est universel ; en DECOUVERTE seul le décaissement change).
- **Changement de périodicité** : une fois par an, via une décision disponible uniquement au
  tour de décembre (effet au 1er janvier — calque de la règle réelle, périmètre simplifié).
- **CA nul répété** : `guichet.moisCANulConsecutifs` ; au seuil légal
  `micro.sortieRegimeApresMoisCANulConsecutifs` (à créer — 24 mois dans la vraie règle,
  fiscal-fr valide), perte du régime micro (bascule EI réel, comme la sortie par dépassement
  de plafond). Ce n'est PAS un game over : c'est la vraie conséquence.
- Le jour de décaissement de l'URSSAF micro passe du jour 5 (APPROX actuel) au **jour limite
  légal de la déclaration** (correction de réalisme, dans toutes les difficultés). Le jour 5
  (`echeancesSociales.jourUrssaf`) reste celui de la DSN employeur — c'était sa vraie raison
  d'être.

### 2.2 Acte II — régime réel (et au-delà : ces obligations ne s'éteignent jamais)

| Pli (nom réel) | Arrive au tour | Date limite affichée | Pré-rempli (moteur) | Choix joueur |
|---|---|---|---|---|
| **CA3 — TVA (réel normal)** | Chaque mois M, pour M−1 | Jour `tva.reelNormal.jourEcheanceDefaut` | TVA nette due = collectée M−1 − déductible M−1 (compteurs existants) | Signer / corriger la **TVA nette** à la baisse / ignorer |
| **Avis d'acompte de TVA (réel simplifié)** | Juillet et décembre (`tva.reelSimplifie.acomptes`) | Jour `tva.reelNormal.jourEcheanceDefaut` | Part × TVA nette N−1 | Signer / ignorer — PAS de sous-déclaration (la modulation d'acompte est hors périmètre, LIMITES.md) |
| **CA12 — déclaration annuelle de TVA (réel simplifié)** — NOUVEAU flux réel | Mai (`tva.reelSimplifie.moisDeclarationAnnuelle` — à créer) | Début mai | Solde = TVA nette N−1 − acomptes effectivement versés (nouveau compteur `guichet.acomptesTVAVersesN1`) ; excédent → remboursé en encaissement | Signer / corriger à la baisse / ignorer |
| **Relevé d'acompte d'IS n° 2571** | Mois 3/6/9/12 (`is.acomptes.dates`, dispense sous `is.acomptes.dispenseSeuilISN1`) | Le 15 | Acompte calculé sur IS N−1 (`acomptesIS`, existant) | Signer / ignorer — pas de sous-déclaration (modulation hors périmètre, LIMITES.md) |
| **Déclaration de résultats n° 2065 + solde d'IS n° 2572** — NOUVEAU flux réel, remplace l'APPROX « solde via acomptes N+1 » | Mois dérivé de `is.solde.moisApresCloture` (avril pour clôture 31/12) | Jour `is.solde.jour` | Solde = IS de l'exercice clos − acomptes versés pendant l'exercice (nouveau compteur `guichet.acomptesISVersesN1`) ; excédent → remboursé | Signer / corriger l'**IS** à la baisse / ignorer |
| **Avis de CFE** | Décembre (`cfe.echeance`) | Le 15/12 | `calcCFE` (existant) | Payer / ignorer — **pas de sous-déclaration possible** : la CFE est un avis établi par l'administration, on ne la déclare pas, on la paie. L'oubli est un simple impayé (majoration de retard de PAIEMENT) — c'est la leçon n° 1 vue de l'autre côté |
| **Déclaration initiale de CFE n° 1447-C** | Décembre de l'année de création | Le 31/12 | 0 € (pure formalité) | Signer / ignorer — oubli : majoration `controles.majorations.retard` appliquée à la première CFE + légalité |
| **DSN — déclaration sociale nominative** | Chaque mois M dès le 1er salarié, pour la paie de M−1 | Jour `echeancesSociales.jourUrssaf` (le 5 — APPROX documenté) | Charges sociales sur salaires M−1 (`chargesSocialesSalaries`, existant) | Signer / corriger les **cotisations** à la baisse (= travail dissimulé en germe) / ignorer |

- **Cotisations personnelles du dirigeant TNS** : restent automatiques (échéancier URSSAF
  personnel réel = prélèvement, pas de déclaration mensuelle) — APPROX à documenter dans
  LIMITES.md. Les **salaires nets** (jour 28) restent automatiques aussi : payer ses salariés
  n'est pas une déclaration.
- **Périodicité trimestrielle de la CA3** (TVA N−1 < `tva.reelNormal.seuilPeriodiciteTrimestrielle`) :
  HORS PÉRIMÈTRE P5bis (LIMITES.md) — le seuil de 4 000 € de TVA N−1 vise des volumes déjà
  servis par le réel simplifié dans le jeu ; le coût d'implémentation ne crée pas de décision
  intéressante supplémentaire.

### 2.3 Acte III — l'échelle

- Mêmes obligations (DSN sur pools ETP et directeurs = UN pli, CA3, acomptes/solde IS, CFE).
  Le volume ne monte pas : le parapheur reste à 2-4 lignes/mois.
- Dès l'entrée en acte III, un pli propose le **mandat expert-comptable** même s'il n'est pas
  encore débloqué par la voie normale (§5.3) : à cette échelle, l'automatisation devient un
  choix de gestion réaliste, pas un confort.
- **Si un DAF est en poste** (organigramme, poste finance pourvu) : les déclarations passent
  en auto-signature avec plis informatifs (comme DECOUVERTE), tant que le poste est pourvu.
  R-P est respectée : l'automatisation est un CHOIX payant et révocable du joueur (le salaire
  du DAF), jamais un défaut silencieux. `DEPART_DIRECTEUR` (événement existant) redonne le
  parapheur au joueur — moment de gameplay garanti.

### 2.4 Actes IV-V — le groupe

Les filiales sont des agrégats (R9) : leurs obligations déclaratives sont réputées tenues par
leurs équipes locales — hors périmètre. Seules les obligations de l'ENTITÉ TÊTE (la société du
joueur / la holding) passent par le parapheur, selon les règles des actes II-III. Aucune
mécanique nouvelle à l'acte IV dans ce lot.

---

## 3. Ce que fait le moteur à la signature (R2)

1. Le montant signé est **clampé par le moteur** dans [0, pré-rempli] — l'UI ne calcule rien,
   ne peut rien inventer, et la sur-déclaration (sans intérêt) est impossible.
2. La signature **arme l'échéance de paiement** correspondante dans l'échéancier du tour
   (type existant : URSSAF / TVA / ACOMPTE_IS / SOLDE_IS / CFE), au jour limite du pli. Le
   décaissement passe ensuite par `payerEcheances` — la mécanique d'impayés existante
   (majoration, boule de neige, assignation) s'applique telle quelle si la trésorerie manque.
3. En cas de sous-déclaration, l'écart alimente les compteurs de fraude EXISTANTS
   (`irregularites`), selon l'obligation :
   - Micro (écart de CA) : `caDissimule` += écart ; `cotisationsEludees` += écart × taux de la
     catégorie ; `tvaEludee` si assujetti — décalque exact de l'effet `CA_DISSIMULE` de
     l'eventEngine.
   - CA3 / CA12 (écart de TVA) : `tvaEludee` += écart.
   - DSN (écart de cotisations) : `cotisationsEludees` += écart.
   - Solde IS (écart d'IS) : nouveau champ optionnel `irregularites.isElude` += écart, ajouté
     à l'assiette du `CONTROLE_FISCAL` (eventEngine) — compat sauvegardes (champ optionnel).
4. **Aucun malus de légalité à la signature d'une sous-déclaration** : la fraude non détectée
   ne coûte rien — c'est le contrôle qui coûte (mécanique existante, fil rouge optimisation
   vs fraude). Le formulaire porte la mention flavor « Toute minoration expose aux majorations
   de l'article 1729 du CGI ».

---

## 4. Les conséquences de l'oubli — l'échelle d'escalade

Croissante, lisible, et chaque barreau est annoncé sur le barreau précédent. Tous les montants
sortent de `legalFR2026.ts` (noms au §9.1 — un rapport fiscal parallèle vérifie les valeurs,
cette spec ne cite AUCUN chiffre légal).

### 4.1 Barreau 1 — clôture du mois M : la déclaration passe MANQUANTE

- **Micro** : pénalité forfaitaire immédiate = `micro.penaliteDeclarationManquantePctPMSS`
  × `salaries.pass.mensuel` (paramètres EXISTANTS), par déclaration manquante — poussée dans
  `penalitesEnAttente` (payée le 25 du mois suivant, boule de neige existante si impayée).
- **TVA / IS / DSN** : rien ne se décaisse (c'est le piège), mais l'intérêt de retard
  `controles.interetRetardMensuel` court sur le montant dû dès ce mois.
- **DSN, en plus** : pénalité par salarié = `salaries.dsn.penaliteParSalariePctPMSS` ×
  `salaries.pass.mensuel` × effectif, plafonnée par
  `salaries.dsn.plafondPenaliteMensuelPctPMSS` (paramètres à créer, §9.1).
- Score de légalité : **−3 par déclaration manquante** (design, §9.2 — plus sévère que les −2
  de l'impayé : ne pas déclarer est pire que déclarer sans payer, et le jeu doit hiérarchiser
  comme le réel).
- Alerte dans le rapport + la ligne reste dans le parapheur, tamponnée EN RETARD.

### 4.2 Barreau 2 — tour M+1 : relance, puis mise en demeure

- Pli « **Relance amiable** » (micro/DSN : URSSAF ; TVA/IS : DGFiP, ton maison) : la
  déclaration reste signable ce tour-ci. Régularisée → on paie le dû + majoration de retard
  déclaratif `controles.majorationRetardDeclaratif` + intérêts courus + la pénalité
  forfaitaire déjà notifiée. Fin de l'histoire, relevé marqué « tardive ».
- Toujours rien à la clôture de M+1 → le pli devient « **Mise en demeure** » (30 jours pour
  agir — soit exactement le tour M+2, la granularité mensuelle épouse le vrai délai).

### 4.3 Barreau 3 — clôture du tour M+2 : TAXATION D'OFFICE

- Le moteur calcule une base évaluée d'office :
  - **Micro** : plafond annuel de la catégorie (`micro.plafondsCA`) proratisé par période
    manquante (÷ 12 en mensuel, ÷ 4 en trimestriel) — c'est la vraie règle URSSAF, volontairement
    punitive : cotisations calculées comme si vous aviez gagné le maximum du régime
    (mode de calcul figé par `micro.taxationOffice`, à créer — fiscal-fr valide).
  - **TVA / IS / DSN** : le montant réellement dû (le moteur le connaît), majoré de
    `controles.majorations.manquementDelibere` (la majoration post-mise en demeure) +
    intérêts de retard courus.
- Émission dans l'échéancier : le PRINCIPAL taxé garde le **type fiscal d'origine**
  (URSSAF/TVA/ACOMPTE_IS/SOLDE_IS) pour nourrir le compteur d'assignation existant
  (`TYPES_FISCAUX_ASSIGNATION` — étendu à SOLDE_IS, voir §7.3) ; majorations et pénalités
  partent en type PENALITE (boule de neige existante).
- Score de légalité : **−8** (design). Relevé marqué « taxée d'office ».
- Carte « Le saviez-vous ? » dédiée à la première taxation d'office de la partie.

### 4.4 Barreau 4 — la récidive nourrit les mécaniques existantes

- `guichet.manquantes12Mois` (fenêtre glissante) ≥ 3 → le poids des événements `ctrl-urssaf`
  et `ctrl-fiscal` est multiplié (design, §9.2) tant que la fenêtre reste ≥ 3 : l'administration
  vous a repéré. Les contrôles trouvent alors les `irregularites` accumulées → redressements
  existants.
- La spirale complète, déjà en place, fait le reste : pénalités impayées → boule de neige →
  encours écrasant → assignation/cessation → **LIQUIDATION_JUDICIAIRE** ; ou légalité à 0 →
  **RADIATION**. Le Guichet réel n'invente aucun game over : il alimente honnêtement ceux qui
  existent.
- Micro : 24 mois de CA nul consécutifs (déclarés OU taxés d'office sur base nulle — non :
  taxé d'office = base plafond, donc seul le CA nul DÉCLARÉ compte) → perte du régime (§2.1).

---

## 5. La boucle « one more turn » — la paperasse ne doit jamais être une corvée

Budget UX ferme : **≤ 10 secondes par mois** de traitement déclaratif en régime de croisière
honnête. Tout le design ci-dessous sert ce chiffre.

### 5.1 Le Parapheur déclaratif (nouveau cadre du cockpit)

- Un cadre dédié dans l'onglet Guichet, entre la Bannette et le Rapport du mois. UNE ligne par
  déclaration due : formulaire (vrai nom), période, date limite (jour), montant pré-rempli,
  boutons **[Signer]** et **[Corriger…]**.
- **[Tout signer (N)]** en tête de cadre : valide tous les pré-remplis en un clic. C'est le
  cœur anti-corvée — le jeu honnête coûte un clic par mois. En CAUCHEMAR, ce bouton signe
  aussi les plis pièges présents (§1.3) : lire avant de signer est LA compétence du mode.
- **[Corriger…]** ouvre le détail du pli (champ montant clampé côté moteur, mention art. 1729,
  décomposition du pré-rempli en lecture seule). Sous-déclarer demande donc une action
  délibérée, jamais un mislick.
- Badge « N déclarations en attente » repris dans le bandeau du bouton FIN DU MOIS.
- En DECOUVERTE : cadre en lecture seule, lignes tamponnées TRAITÉ (par l'expert-comptable).

### 5.2 Le rappel

- REALISTE : garde-fou modale à la clôture (§1.2). DECOUVERTE : sans objet. CAUCHEMAR : rien.
- Pas de notification intra-mois : un tour est atomique, le garde-fou EST la relance (arbitré).

### 5.3 Le mandat à l'expert-comptable (auto-répétition, payante, méritée)

- **Déblocage** (dans la run) : 12 mois consécutifs sans déclaration manquante
  (`guichet.moisConsecutifsSansManquement`). Réduit à 6 mois pour les profils détenant déjà
  l'achievement « Année blanche » (récompense méta de rejouabilité). À l'acte III, proposé
  d'office (§2.3).
- **Effet** : signature automatique de toutes les déclarations au montant exact (un
  expert-comptable ne fraude pas — vouloir sous-déclarer impose de résilier), plis informatifs
  mensuels comme en DECOUVERTE. Les plis pièges CAUCHEMAR ne sont PAS filtrés.
- **Coût** : honoraires mensuels de design (§9.2), échéance dédiée `HONORAIRES` de type
  CHARGES_FIXES au jour 1, barème par régime (micro < réel < acte III). Deux mois consécutifs
  d'honoraires impayés → l'EC résilie le mandat par pli pince-sans-rire (« Nous tenons les
  comptes, pas la charité ») et le parapheur revient au joueur. Souscription/résiliation par
  décision mensuelle, révocable à tout moment.
- Pédagogie assumée : c'est l'arbitrage réel du dirigeant — payer pour déléguer ou tenir le
  guichet soi-même. La décision reste intéressante chaque fois que la trésorerie se tend.

### 5.4 Achievements (hooks P8)

| Id | Condition | Note |
|---|---|---|
| `premier-cerfa` | Première déclaration signée à l'heure | Dopamine d'onboarding |
| `annee-blanche` | 12 mois civils consécutifs sans manquante ni taxation d'office (REALISTE+) | Débloque le raccourci de mandat (§5.3) |
| `taxe-doffice` | Subir une taxation d'office | Achievement « honteux » — l'échec enseigne |
| `larnaque-ne-prend-pas` | Ignorer 5 plis pièges (CAUCHEMAR) | Compétence anti-arnaque |
| `mandat-de-confiance` | Mandat EC actif 12 mois d'affilée | La délégation payée est un choix valide |

Titre cosmétique de fin de run « **Gestionnaire modèle** » (mention au bulletin) si zéro
manquement sur toute la run — aucun impact sur le score Empire : la légalité y contribue déjà
via `scoreLegalite`, pas de double comptage (arbitré).

---

## 6. Le débriefing de fin de run

- Nouvelle section de l'écran FIN : « **Relevé des obligations** » — un tableau par type
  d'obligation : dues / à l'heure / tardives / taxées d'office, alimenté par le compteur
  cumulatif `guichet.releve` (pas de re-scan de l'historique).
- Chaque ligne renvoie à sa fiche codex « Permis d'entreprendre » (P8) — ids réservés dès
  maintenant : `codex/urssaf-micro`, `codex/ca3`, `codex/ca12`, `codex/is-acomptes-solde`,
  `codex/cfe`, `codex/dsn`, `codex/arnaques-createurs`. Tant que P8 n'est pas livré, le lien
  affiche « fiche à venir » (pas de bloc conditionnel côté moteur).
- Verdict d'une ligne : tampon VALIDÉ (100 % à l'heure), tampon EN RETARD (tardives > 0),
  tampon REDRESSÉ (taxation d'office > 0). Le vrai bulletin, promis par PEDAGOGIE.md.

---

## 7. Impact technique esquissé

### 7.1 État (`state.ts`) — champs 100 % OPTIONNELS (compat sauvegardes, version 1 inchangée)

```ts
export type PeriodiciteUrssaf = 'MENSUELLE' | 'TRIMESTRIELLE'
export type TypeDeclaration =
  | 'URSSAF_MICRO' | 'CA3' | 'CA12' | 'ACOMPTE_TVA_RSI' | 'ACOMPTE_IS'
  | 'SOLDE_IS' | 'CFE_1447C' | 'DSN' | 'PIEGE'
export type StatutDeclaration =
  | 'A_TRAITER' | 'DECLAREE' | 'MANQUANTE' | 'MISE_EN_DEMEURE' | 'TAXEE_OFFICE' | 'REGULARISEE'

export interface DeclarationDue {
  id: string                 // stable : `${type}-${annee}-${moisCalendaire}`
  type: TypeDeclaration
  formulaire: string         // « CA3 », « 2065 + 2572 », « DSN »… (vrais noms)
  periodeLibelle: string     // « CA de mars 2026 », « exercice 2026 »…
  moisLimite: MoisDeJeu
  jourLimite: number
  montantPreRempli: number   // pour URSSAF_MICRO : le CA ; sinon : le montant dû
  sousDeclarable: boolean
  statut: StatutDeclaration
  moisManquanteDepuis?: MoisDeJeu
}

// EtatPartie :
guichet?: {
  periodiciteUrssaf: PeriodiciteUrssaf
  declarations: DeclarationDue[]          // fenêtre vivante : à traiter + en escalade
  caMicroPeriodeEnCours: number           // CA encaissé depuis la dernière déclaration signée
  acomptesTVAVersesN1: number
  acomptesISVersesN1: number              // remplace l'APPROX « solde via acomptes N+1 »
  manquantes12Mois: number                // fenêtre glissante — récidive (§4.4)
  moisConsecutifsSansManquement: number   // déblocage mandat + Année blanche
  moisCANulConsecutifs: number
  mandatEC?: { actif: boolean; honorairesMensuels: number; moisHonorairesImpayes: number }
  releve: Partial<Record<TypeDeclaration, { dues: number; aLHeure: number; tardives: number; taxeesOffice: number }>>
}
// Irregularites : + isElude?: number (assiette CONTROLE_FISCAL étendue)
```

### 7.2 Décisions (`DecisionsMensuelles`)

```ts
/** declarationId → montant signé (clampé [0, préRempli] par le moteur). Id absent = pli ignoré. */
declarationsSignees?: Record<string, number>
/** Décembre uniquement — effet au 1er janvier. */
changerPeriodiciteUrssaf?: PeriodiciteUrssaf
/** Souscrire (true) / résilier (false) le mandat EC — refusé par le moteur si non débloqué. */
mandatExpertComptable?: boolean
```

Le store bufferise les signatures comme `reponsesEnAttente` (même patron) : buffer
`declarationsSignees` fusionné à `finDuMois`, vidé après.

### 7.3 turnResolver — nouvelle étape « GUICHET » (entre 1. DÉCISIONS et 3. ÉCHÉANCES)

1. **Initialisation/migration** : `guichet` absent → créé (défauts §1.4).
2. **Application des signatures** : clamp, armement des échéances de paiement (types
   existants, jour = jourLimite), enregistrement des sous-déclarations dans `irregularites`,
   statut DECLAREE, mise à jour du relevé et de `caMicroPeriodeEnCours`.
3. **Escalade** : A_TRAITER non signée à la clôture → MANQUANTE (pénalités/légalité, §4.1) ;
   MANQUANTE → MISE_EN_DEMEURE (pli de relance) ; MISE_EN_DEMEURE → TAXEE_OFFICE (émission
   échéancier, §4.3). Les déclarations réglées sortent de `guichet.declarations` (le relevé
   fait mémoire — l'état reste léger).
4. **Génération du tour suivant** : à la clôture de M, le moteur génère les `DeclarationDue`
   du tour M+1 depuis les compteurs arrêtés (même logique de fenêtre que `echeancesDuMois`).
   Génération 100 % déterministe SANS RNG — seuls les plis pièges CAUCHEMAR consomment le
   fork nommé `guichet-pieges` (aucun fork existant décalé, R6).
5. **`echeancesDuMois` (cashflow.ts)** : en REALISTE/CAUCHEMAR sans mandat ni DAF, les types
   URSSAF (micro et DSN), TVA, ACOMPTE_IS, SOLDE_IS, CFE **ne sont plus poussés
   automatiquement** — ils naissent de la signature (étape 2). En DECOUVERTE / mandat actif /
   DAF en poste : auto-signature par le même chemin (le code de génération est UNIQUE, seule
   la signature est automatique — pas deux implémentations).
6. **Réconciliation trésorerie — invariant intouchable** : `tresoFin = tresoDebut +
   Σ encaissements − Σ décaissements`, EXACT. Une déclaration non signée ne produit AUCUN
   mouvement le mois M (pas de « décaissement fantôme ») ; la dette naît plus tard sous forme
   de pénalités/taxation, chacune étant une vraie échéance rapportée. Le test de propriété
   fast-check existant (24 mois) est étendu à des politiques de signature partielles.
7. `TYPES_FISCAUX_ASSIGNATION` : + `SOLDE_IS` (trou existant, le solde devient un vrai flux).
8. Bascule d'année : gel de `acomptesISVersesN1`/`acomptesTVAVersesN1`, `isN1` reste calculé
   comme aujourd'hui (assiette des acomptes N+1) ; l'APPROX « pas de ligne solde IS » tombe et
   sort de LIMITES.md.
9. **`avancerNMois` / bots `/simulate`** : la politique par défaut **signe toutes les
   déclarations au pré-rempli** — sinon toute simulation d'équilibrage REALISTE+ meurt par
   radiation et les rapports de balance deviennent illisibles. C'est un point bloquant pour
   balance-bot, à livrer dans le même commit que l'étape GUICHET.

### 7.4 Rapport mensuel

```ts
guichet?: { signees: string[]; manquantes: string[]; taxeesOffice: string[]; noteEC: string | null }
```
`noteEC` : le pli explicatif mensuel (DECOUVERTE/mandat/DAF) — rendu en bannette par l'UI
comme un courrier, SANS transiter par le pool d'événements.

### 7.5 UI (da-ui)

- `ParapheurDeclaratif.tsx` (cadre Guichet, sous la Bannette) : lignes, [Signer], [Corriger…],
  [Tout signer (N)], badges de retard tamponnés. Lecture seule en DECOUVERTE.
- Garde-fou de clôture REALISTE : modale `role="dialog"` + `aria-modal`, liste des manquantes
  avec conséquences chiffrées PAR LE MOTEUR (une fonction pure `consequencesSiManquante(decl)`
  exposée par le moteur — l'UI n'assemble aucun montant, R2).
- Volet 4 du wizard : radio de périodicité (MICRO uniquement) + deux lignes d'arbitrage.
- FinDeRun : section « Relevé des obligations » (§6).
- BandeauKPI : badge « N déclarations en attente » sur le bouton FIN DU MOIS.

### 7.6 Critères de tests (qa)

- **Goldens T1-T18 intacts** — aucune fonction fiscale de calcul ne change.
- Nouveau `tests/engine/sim/guichet.test.ts` :
  - micro mensuel vs trimestriel : cotisations annuelles identiques à CA identique (± 1 €) —
    seul le rythme change ;
  - première déclaration au bon tour (90 j), CA cumulé exact ;
  - CA nul : pli présent, signable à 0 €, pénalité si ignoré ; 24 mois nuls → sortie micro ;
  - oubli micro : pénalité = `penaliteDeclarationManquantePctPMSS × pass.mensuel` au tour M,
    relance M+1 régularisable, taxation d'office M+2 sur plafond proratisé + majoration ;
  - sous-déclaration CA3/DSN/2065 : `irregularites` alimentées, contrôle existant redresse ;
  - solde IS : IS exercice − acomptes versés, excédent remboursé (encaissement) ;
  - CA12 : solde exact après acomptes 55/40 ;
  - déterminisme R6 : deux runs même seed avec mêmes signatures = octet à octet ; DECOUVERTE
    ne consomme aucun RNG guichet ; fork `guichet-pieges` uniquement en CAUCHEMAR ;
  - propriété fast-check : réconciliation tréso EXACTE 24 mois avec signatures partielles ;
  - compat : sauvegarde P4 chargée → migration, zéro pénalité rétroactive ;
  - mandat : déblocage à 12 mois, auto-signature, résiliation après 2 mois d'impayés.
- `tests/ui/guichet.test.tsx` : Tout signer, correction clampée, garde-fou présent en
  REALISTE / absent en CAUCHEMAR, lecture seule DECOUVERTE, relevé en FinDeRun.
- Tests d'intégration Sprint/acte3 : **mis à jour, pas contournés** — les flux DECOUVERTE
  changent légitimement (jour URSSAF micro légal, lignes CA12/solde IS nouvelles). La
  non-régression octet-près P4 n'est PAS un critère de ce lot ; la réconciliation exacte et
  les goldens le sont. À documenter dans le delta ETAT.md du lot.

---

## 8. Ce qui NE change PAS (périmètre verrouillé)

- **Le paiement** : `payerEcheances`, l'ordre chronologique par jour, le découvert autorisé,
  la boule de neige des pénalités, le compteur d'assignation, cessation → LJ, RADIATION à
  légalité 0. Un virement URSSAF raté reste la mécanique d'impayés existante.
- Loyer, charges fixes, salaires nets, prêts, assurance, earn-outs, LBO : jamais déclaratifs.
- Les cotisations TNS personnelles du dirigeant (APPROX documenté).
- Le pool d'événements et ses contrôles (`ctrl-urssaf`, `ctrl-fiscal`) : ils restent le SEUL
  chemin de détection de la fraude — le Guichet réel les nourrit (assiettes, poids de
  récidive), il ne les remplace pas.
- Le score Empire et les titres existants (le relevé est descriptif ; la légalité pèse déjà).
- Les trois fichiers de vérité légale restent la seule source de montants (R1) ; le moteur
  reste pur, seedé, sans React (R5/R6).

---

## 9. Paramètres à créer

### 9.1 Légaux — `legalFR2026.ts` (NOMS seulement ; valeurs fixées et sourcées par fiscal-fr,

vérifiées par le rapport fiscal parallèle — rien n'est chiffré ici) :

- `micro.declarationCA.jourLimiteMensuelle` — dernier jour du mois suivant (convention 30 j/mois)
- `micro.declarationCA.jourLimiteTrimestrielle` — dernier jour du mois suivant le trimestre
- `micro.declarationCA.premiereDeclarationJoursMin` — les 90 jours
- `micro.sortieRegimeApresMoisCANulConsecutifs`
- `micro.taxationOffice` — mode : base = plafond de la catégorie proratisé par période manquante
- `tva.reelSimplifie.moisDeclarationAnnuelle` — la CA12
- `salaries.dsn.penaliteParSalariePctPMSS`
- `salaries.dsn.plafondPenaliteMensuelPctPMSS`

Existants réutilisés (aucune duplication) : `micro.penaliteDeclarationManquantePctPMSS`,
`micro.plafondsCA`, `salaries.pass.mensuel`, `tva.reelNormal.jourEcheanceDefaut`,
`tva.reelSimplifie.acomptes`, `is.acomptes.*`, `is.solde.*`, `cfe.echeance`,
`echeancesSociales.jourUrssaf`, `controles.interetRetardMensuel`,
`controles.majorationRetardDeclaratif`, `controles.majorations.retard`,
`controles.majorations.manquementDelibere`.

### 9.2 Design — NOUVEAU fichier `src/data/guichetDesign.ts` (séparation stricte du légal, R1)

```ts
export const GUICHET_DESIGN = {
  legaliteParDeclarationManquante: 3,      // vs 2 pour un impayé — hiérarchie assumée (§4.1)
  legaliteTaxationOffice: 8,
  multPoidsControleRecidive: 3,            // tant que manquantes12Mois ≥ 3
  seuilRecidiveManquantes12Mois: 3,
  moisSansManquementPourMandat: 12,
  moisSansManquementPourMandatSiAnneeBlanche: 6,
  honorairesECMensuels: { MICRO: 80, REEL: 250, ACTE_3: 600 },  // prix de marché, pas légal
  moisHonorairesImpayesAvantResiliation: 2,
  probaPliPiegeParMois: 0.15,              // CAUCHEMAR uniquement, fork 'guichet-pieges'
  piegesMontants: [149, 290, 390],         // ordres de grandeur des vraies arnaques
} as const
```

Les modèles de plis pièges (libellés, expéditeurs louches, indices) vivent aussi dans ce
fichier — ce sont des données de fiction, pas des événements du pool.

---

## 10. Hors périmètre P5bis (entrées LIMITES.md à créer par le lot d'implémentation)

- Périodicité trimestrielle de la CA3 au réel normal (§2.2).
- Modulation à la baisse des acomptes d'IS et de TVA (les plis d'acompte sont valider/ignorer).
- Cotisations TNS personnelles du dirigeant : prélèvement automatique conservé.
- Crédit de TVA reportable : les excédents (CA12, solde IS) sont remboursés le mois du solde
  (simplification du sens de la trésorerie, pas du montant).
- Obligations déclaratives des filiales (actes IV-V) : réputées tenues localement (R9).
- Déclaration de revenus personnelle du dirigeant (2042) : reste hors jeu (comme aujourd'hui).
```
