# CHANGELOG — KBIS : EMPIRE

## [1.0.0] — 2026-07-10 — Release : le jeu est TERMINÉ (P0 → P9)

Synthèse de la journée (du [0.5.0] au [1.0.0], voir les entrées détaillées ci-dessous) :

- **Acte IV « Le Groupe »** [0.5.0] : holding, mère-fille/intégration fiscale, M&A, LBO,
  consolidation, procédures collectives — jouable de bout en bout.
- **« Guichet réel »** [0.6.0] : DÉCLARER n'est pas PAYER — parapheur déclaratif aux vrais
  formulaires 2026, escalade légale jusqu'à la taxation d'office, mandat EC, pièges CAUCHEMAR.
- **Acte V « Le Monde »** [0.7.0]-[0.8.0] : 9 pays, change seedé, retenues à la source,
  Pilier 2, CBAM, prix de transfert, IPO Euronext, OPA hostile boss ; worker de clôture +
  bench R9 en CI.
- **Couche IA** [0.9.0] : négociations bornées par le moteur (R2), 6 providers dont WebLLM
  local, fallback rules transparent, 11 personas ; codex « Permis d'entreprendre » jouable.
- **Contenu & méta** [0.8.1], [1.0.0-rc.1] : 206 événements, 40 « saviez-vous », 33 succès,
  tutoriel 9 étapes, méta-progression inter-runs, PWA hors-ligne.
- **Équilibrage 1.0** [1.0.0-rc.2] : 3 600 parties, DECOUVERTE 100 % de survie partout,
  anomalie marketplace corrigée à la racine.
- **Audit Lighthouse local** : perf 78 → 90-99 / a11y 97 / bp 100 en conditions fidèles
  (splash statique, preload polices, CLS 0, graphiques lazy) — artefact localhost documenté.
- **QA de release** : definition of done vérifiée point par point (goldens T1-T22 tels
  quels, 49 property tests fast-check, Sprint + Empire prouvés via le store, IA + fallback,
  saves + export JSON, PWA, zéro chiffre légal hors src/data/) ; **6 portes vertes** :
  `npm test` **1519/1519** (113 fichiers), `typecheck`, `audit-legal`, `build`,
  `verifier-dist` (233 kB gzip), `bench` (médiane 0,80 ms/tour — budget 200 ms).
  LIMITES.md relu (9 entrées périmées levées), couverture moteur 97,5 % lignes.
- **Reste au déploiement** (le code est terminé) : push GitHub + Pages, confirmation
  Lighthouse ≥ 90 sur l'URL réelle, fumée PWA publiée — `docs/ETAT.md` § « Reste à faire
  au déploiement ».

## [1.0.0-rc.2] — 2026-07-10 — P9 : campagne d'équilibrage 1.0 (3 600 parties)

- **Campagne de release** : 12 archétypes × 3 difficultés × 100 seeds × 60 mois —
  `docs/balance/RAPPORT-1.0.md` (survie, tréso p10/p50/p90, scores, causes de game over,
  atteinte des actes, morts injustes : zéro ≤ 12 mois, première mort M36).
- **Anomalie `marketplace-services` corrigée à la racine** (37 % de survie DECOUVERTE vs
  100 % CAUCHEMAR) : la politique du bot headless n'embauche plus que si la masse salariale
  projetée est soutenable — marge nette d'un salarié à pleine capacité (prélèvements micro
  proportionnels déduits en IR_MICRO) ≥ 1,1 × coût employeur ; licenciement symétrique.
  Répare aussi saas/greentech/studio (inversions) et conseil-b2b (72/17/0 → 100/100/100).
- **Cibles tenues** : DECOUVERTE 100 % de survie sur les 12 archétypes (0 game over/1 200) ;
  DECOUVERTE jamais plus mortelle que CAUCHEMAR. `scripts/simulate.ts` seul modifié —
  archetypes.ts/SIM_DESIGN/DIFFICULTES et paramètres légaux intouchés, goldens T1-T22
  intacts, zéro attendu recalibré. 1519 tests verts.

## [1.0.0-rc.1] — 2026-07-10 — P8 : succès, tutoriel, méta-progression, pass DA focal

- **33 succès** (5 ids réservés Guichet réel §5.4, 3 secrets), descriptions sans chiffre
  légal (R2) ; détection PURE et sans RNG (`engine/sim/achievements.ts`, patron saviezVous) ;
  méta-progression persistée ENTRE les runs (IndexedDB `kbis:meta`, hors EtatPartie), qui
  voyage dans l'export JSON et FUSIONNE à l'import (un succès ne se perd ni ne se re-débloque
  jamais).
- **Tutoriel 9 étapes** (DECOUVERTE uniquement, skip définitif persisté) : avancement en
  « saut avant » sur les vrais déclencheurs — UI (assistant volet 1, bannette, parapheur,
  échéance URSSAF, fin de mois) et store (rapport, événement, saviez-vous) ; `CoachTutoriel`
  non bloquant ancré `data-tutoriel`, renvois codex (R-P).
- **UI succès** : toasts de déblocage (rapport publié), vitrine des 33 succès (secrets
  masqués) ; **pass DA focal** : cadres secondaires repliables à pastilles, cockpit
  hiérarchisé (bannette + FIN DU MOIS en focal).
- **Contenu P8 complet** : 206 événements actes I-V, codex 24 fiches, PWA hors-ligne et
  code-split (déjà [0.9.1]).
- **QA finale** : `tests/integration/p8.test.ts` — tutoriel de bout en bout sur une run
  DECOUVERTE réelle, `premier-cerfa` au tour exact de la première signature, méta entre
  runs / export-import, détection en lecture seule (méta pleine ⇒ même run octet à octet,
  zéro RNG), réconciliation tréso exacte. **1519 tests verts / 0 rouge**, 6 portes (bench
  médiane 0,78 ms/tour), couverture moteur 97,5 % lignes.

## [0.9.1] — 2026-07-10 — PWA hors-ligne, polices auto-hébergées, code-split

- @fontsource latin+latin-ext (zéro requête Google Fonts, graisse 700 enfin réellement chargée).
- vite-plugin-pwa : manifest FR, icônes tampon KBIS générées des vrais tracés Bricolage,
  precache 100 % du build — jouable hors-ligne après la première visite, WebLLM exclu.
- Code-split : react / graphiques séparés, entrée 225 kB gzip (budget 400).
- Porte CI verifier-dist (dist autonome). 1442 tests verts.

## [0.9.0] — 2026-07-10 — P7 : couche IA branchée dans le jeu (négociations, réglages, pédagogie)

- **Bornes moteur** des 4 négociations manquantes (`engine/nego/bornes.ts`) : prêt (mécanique
  d'octroi partagée avec loans.ts, fourchette de taux légale modulée par le score de
  légalité), fournisseur (remise saturante par volume, délai plafonné LME), grand compte
  (remise décroissante avec la réputation, pénalités légales rappelées), interview (±0,5
  étoile bornée à l'échelle) — NAO et term sheet existaient déjà.
- **Sessions de négociation** dans le store : `ouvrirNegociation`/`repondreNegociation` —
  6 échanges max, session sérialisable et seedée (fork R6 nommé par négociation), issue =
  décision mensuelle standard CLAMPÉE (prêt avec taux négocié, NAO, levée, accord
  fournisseur → COUT_MULT 12 mois, contrat grand compte → DEMANDE_MULT 12 mois, interview →
  réputation bornée) — re-clampée par le turnResolver (R2).
- **Réglages IA** : provider choisi + clés API dans localStorage uniquement (jamais dans les
  sauvegardes — testé par grep) ; rules par défaut, zéro réseau ; jauge { providerActif,
  enFallback } au store.
- **« Le saviez-vous ? »** : les 40 déclencheurs consommés par le turnResolver —
  `rapport.saviezVous` (id de carte), mémoire persistée, une carte max/mois, jamais deux fois
  la même.
- **Expert-comptable narratif** : la note EC du moteur mise en voix par le persona (montants
  moteur injectés dans les placeholders de dialogues.ts) — couche de présentation, jamais
  persistée.
- **UI** : salle de négociation (modale courrier interactif, 4 points d'entrée « Négocier »,
  formulaire borné par les bornes moteur figées de la session, signature au parapheur de
  direction), jauge IA, modale réglages IA (clés en password, localStorage seul,
  préchargement WebLLM opt-in), carte « Le saviez-vous ? » en bannette, codex « Permis
  d'entreprendre » jouable (24 fiches, quiz, montants résolus depuis les fichiers de vérité).
- **QA finale** : `tests/integration/p7.test.ts` — NAO négociée de bout en bout via le store
  (réseau coupé pour tout le fichier, fallback rules, issue clampée dans `naoEnCours.bornes`,
  clôture appliquée, déterminisme octet à octet), « saviez-vous » première TVA jamais deux
  fois, clé API jamais dans une save sérialisée (R4). Couverture moteur 97,4 %.
- 1442 tests verts (106 fichiers) ; bench R9 : médiane 1,27 ms/tour.

## [0.8.1] — 2026-07-10 — Contenu 206 événements + « Le saviez-vous ? » + confort visuel

- Pool d'événements 164 → 206 (+42 actes I-IV : vie déclarative écho Guichet réel,
  saisonnalité, ≥ 3 dédiés par archétype, vie de groupe) — zéro nouvel effet moteur.
- `src/data/saviezVous.ts` : 40 cartes à déclencheur typé, renvois codex vérifiés.
- Confort visuel (docs/DA-LISIBILITE.md) : contraste plafonné, accents nuit recalibrés,
  élévation feuille. Verdict 3D : profondeur papier CSS, pas de WebGL.
- 1374 tests verts.

## [0.8.0] — 2026-07-10 — P6 : acte V « Le Monde » jouable (international, IPO, Pilier 2, OPA)

- **Intégration acte V dans la boucle mensuelle** : filiales étrangères 9 pays (cours seedés
  `a5-fx`, chocs de change, embargos), retenues à la source + crédit conventionnel (butoir,
  imputé à la bascule), Pilier 2 à la bascule d'année (top-up par juridiction en échéance
  fiscale), CBAM des archétypes importateurs, prix de transfert (assiette cumulée par pays,
  contrôle flag/`a5-pt`, redressement multi-pays), IPO Euronext (éligibilité dérivée des
  comptes certifiés, profondeur de marché bornée R2), profit warning, OPA hostile boss
  (rafle seedée, rachat d'actions, chevalier blanc, cause dédiée `PERTE_CONTROLE_OPA`).
- **UI acte V** : onglet Monde (vignettes-pays Cerfa, flux intragroupe, TEI par pays), carte
  Bourse (préviz IPO sans mutation, profit warning), bannière OPA, conformité mondiale
  (Pilier 2, CBAM, prix de transfert).
- **Worker Comlink** de clôture (thread UI fluide, fallback synchrone — chemin de calcul
  unique R6) + **bench R9 en CI** : médiane 1,43 ms/tour acte V (budget < 200 ms).
- **Revue acte V** : exploit IPO fermé (montant clampé à la profondeur de marché, stade IPO
  exclu des levées privées), double peine fiscale des fees étrangers supprimée (canal
  unique : prix de transfert).
- **QA finale — critère « ACTE V JOUABLE » prouvé via le store** (`tests/integration/
  acte5.test.ts`) : 18 clôtures sur 2 bascules d'année — dividende étranger (retenue +
  crédit exacts), Pilier 2 absent sous le seuil puis top-up 600 k€ (golden T20 en
  situation), IPO refusée puis réalisée, profit warning, OPA repoussée (défenses) ET
  OPA fatale (`PERTE_CONTROLE_OPA`, écran FIN), sauvegarde P5bis migrée proprement,
  réconciliation tréso exacte, déterminisme octet à octet. **1354 tests verts**
  (97 fichiers), goldens T1-T22 intacts, couverture moteur 97,3 %.

## [0.7.0] — 2026-07-10 — Merges parallèles : modules acte V, couche IA, dialogues, codex, événements acte V

- Moteur acte V (goldens T19-T22) : Pilier 2, change/forward, CBAM, prix de transfert,
  retenues à la source, IPO — fonctions pures, +78 tests.
- Couche IA complète hors UI : 6 providers (WebLLM code-split), orchestrateur à bascule,
  11 personas Zod, contrat R2 — +117 tests sans réseau.
- Contenu : 352 répliques de fallback (11 personas), 24 fiches codex sourcées (61 refs
  légales résolues), 34 événements acte V (pool 164) + flags signaux P6.
- Suite : 1254 tests verts, 93 fichiers ; 4 portes vertes après chaque merge.

## [0.6.0] — 2026-07-10 — P5bis : « Guichet réel » (DÉCLARER n'est pas PAYER)

- **Parapheur déclaratif** (règle R-P, docs/GUICHET-REEL.md) : chaque obligation arrive en
  pli pré-rempli par le moteur avec son vrai nom de formulaire et sa vraie date limite 2026 —
  déclaration URSSAF micro (mensuelle/trimestrielle au choix du wizard, première à 90 jours,
  CA nul « à déclarer quand même », 24 mois nuls = sortie du régime), CA3, avis d'acompte de
  TVA (RSI, dispense < 1 000 €), CA12 (nouveau flux réel, excédent remboursé), relevés
  d'acompte IS 2571, solde IS 2065/2572 (nouveau flux réel — l'APPROX « solde via acomptes
  N+1 » tombe), avis de CFE (à payer, jamais déclaratif), 1447-C, DSN.
- **La signature seule arme le paiement** : sans signature, rien ne se décaisse — la dette
  naît plus grosse, plus tard. Escalade légale : MANQUANTE (pénalité forfaitaire R613-9 /
  DSN par salarié plafonnée PMSS, légalité −3) → relance signable → mise en demeure →
  TAXATION D'OFFICE (micro : base R613-10 = fraction des seuils majorés 293 B, majorée par
  manquante ; TVA/IS/DSN : dû réel majoré art. 1728 2° + intérêts ; légalité −8), principal
  au type fiscal d'origine (compteur d'assignation nourri). Récidive ≥ 3 manquantes/12 mois
  → poids des contrôles ×3. Sous-déclarer alimente les compteurs de fraude existants
  (dont nouveau `isElude`), sans malus à la signature — c'est le contrôle qui coûte.
- **Auto-signature = un choix, jamais un défaut silencieux** : expert-comptable virtuel en
  DECOUVERTE (note pédagogique mensuelle), mandat EC payant et mérité (12 mois sans
  manquement ou acte III, résilié après 2 mois d'honoraires impayés), DAF en poste.
- **CAUCHEMAR** : plis pièges calqués sur les vraies arnaques aux créateurs (fork RNG dédié
  `guichet-pieges`, indices toujours présents) — signer coûte, ignorer est la bonne réponse ;
  pas de garde-fou de clôture. REALISTE : modale garde-fou aux conséquences chiffrées par le
  moteur. UI : cadre Parapheur (Signer/Corriger…/Tout signer), badge sur FIN DU MOIS,
  relevé des obligations en fin de run (le vrai bulletin), volet périodicité au wizard.
- **991 tests verts** (goldens T1-T18 intacts), critère R-P prouvé de bout en bout via le
  store (honnête 12 mois / escalade complète / DECOUVERTE / déterminisme / réconciliation
  exacte / migration douce des sauvegardes), bots headless signant leur parapheur
  (simulate REALISTE : zéro radiation), couverture moteur 97,22 %.

## [0.5.0] — 2026-07-10 — P5 : acte IV « Le Groupe » (holding, M&A, LBO)

- **Régimes fiscaux de groupe** : mère-fille (QPFC 5 % — golden T14), intégration fiscale
  (≥ 95 %, QPFC 1 %, IS sur le résultat d'ensemble avec déficits imputés — golden T15, option
  5 exercices non tacite), apport-cession 150-0 B ter (PV en report), pacte Dutreil,
  management fees (acte anormal de gestion, contrôle annuel seedé avec réintégration +
  majoration).
- **M&A** : pipeline de cibles seedé (proba mensuelle, plafond 3, flag d'événement
  CIBLE_MA_SURGIT), valorisation par multiples sectoriels, due diligence à fiabilité modulée
  par le budget (squelettes révélés purgés dans la négociation), offre/earn-out, garantie
  d'actif-passif (fenêtre légale 12-36 mois, plafond du protocole), contrôle des
  concentrations (seuils français).
- **LBO** : dette senior structurée sur l'EBITDA de la cible (golden T17-T18), levier clampé
  aux bornes de marché, covenant dette nette/EBITDA testé à chaque clôture, waiver payant —
  2 bris consécutifs sans waiver = PERTE_CONTROLE_FONDS (nouveau game over).
- **Consolidation mensuelle** (reporting) : intégration globale > 50 %, éliminations
  intragroupes, intérêts minoritaires — au rapport dès qu'un groupe existe.
- **Procédures collectives** : dépôt de bilan jouable en acte IV (RJ : observation seedée
  dans la fourchette légale, dettes gelées, sanction > 45 j) → plan de continuation /
  cession avec abandon partiel / liquidation.
- **Événements acte IV** (+27, pool 130) : banquier d'affaires, GAP activée, bris de covenant,
  guerre des prix, fraude de filiale, audit fiscal de groupe, reprise à la barre…
- **UI acte IV** : onglet Groupe (holding & filiales, pipeline M&A, covenant LBO,
  consolidation), création de holding dans l'onglet Direction, bannière de procédure
  collective (dépôt de bilan).
- **928 tests verts** (golden T1-T18), acte IV jouable prouvé de bout en bout via le store
  (holding → cible → DD → LBO → fees/dividende → conso → bris → waiver → perte de contrôle),
  couverture moteur 96,55 %.

## [0.4.0] — 2026-07-07 — P4 : acte III « L'Usine » (50-249 salariés)

- **Participation obligatoire** : formule légale RSP = ½ × (B − 5 % C) × (S/VA) telle quelle
  (golden T11), forfait social 0/0/20 % selon effectif et dispositif (T12), versée en avril N+1.
- **Seuils sociaux** : obligations cumulatives 11/20/50/250 (formation 1 %, OETH, index égalité,
  CAC 2 des 3 critères, taxe apprentissage), branchées dans l'échéancier réel.
- **Export UE** : autoliquidation intracom, OSS (TVA du pays de destination au-delà de 10 k€ —
  golden T13), état récapitulatif.
- **Série A** : cap table, levée de fonds avec dilution exacte (golden T16), stades et bornes de
  term sheet, valorisation.
- **Délégation** : organigramme de 4 directeurs (candidats seedés compétence↔salaire), politiques
  (pricing/recrutement/marketing), micro-management qui brûle l'énergie du dirigeant.
- **NAO & climat social** : bornes moteur (inflation, croissance, climat), résolution
  acceptation/grève, inaction sanctionnée — le persona syndical IA arrivera en P7 dans ces bornes.
- **Agrégation R9** : à l'entrée en acte III, les salariés individuels migrent en pools d'ETP
  par service (masse salariale conservée au centime).
- **Événements acte III** (+30, pool ≈ 105) : élection CSE, prud'hommes, NAO, audit CAC,
  cyber-rançon, France 2030, départ du bras droit…
- **UI acte III** : onglet Direction (organigramme, politiques, dialogue NAO borné, cap table
  avec préviz de dilution), KPIs masse salariale/CA et climat social.
- **713 tests verts** (golden T1-T13 + T16), acte III jouable prouvé headless sur 24 mois.

## [0.3.0] — 2026-07-07 — P3 : le jeu est jouable (Phase 0 + cockpit)

- **Simulateur de statut au € près** (cœur pédagogique) : micro / micro-VL / EI réel / EURL-IR /
  EURL-IS / SASU comparés (cotisations, IR/IS, dividendes, net en poche, compat ARE) via les
  modules P1 exclusivement — point fixe TNS, ventilation gérant majoritaire, stratégie ARE 0 rému.
- **Wizard de création en 7 volets Cerfa** : profil fondateur → archétype → étude de marché →
  simulateur de statut → BP 3 curseurs → financement (ARCE vs ARE, prêt d'honneur, banque) →
  immatriculation aux vrais coûts (soi-même/legaltech/avocat).
- **Cockpit** : bandeau KPI (tréso + projection, réputation ★, énergie, Score Légalité), bannette
  de courriers (événements à choix), rapport mensuel ligne à ligne, échéancier, graphique de
  trésorerie (Recharts v3), panneau décisions, bouton massif « FIN DU MOIS ».
- **Charte « paperasse française gamifiée »** : palette Marianne/tampon/surligneur, Bricolage
  Grotesque + Public Sans + IBM Plex Mono, tampon encreur animé (DÉPOSÉ/PAYÉ/EMBAUCHÉ/REDRESSÉ),
  dark « encre de nuit » par défaut, mobile-first 360 px, AA, prefers-reduced-motion.
- **Store Zustand** : nouvellePartie/finDuMois/réponses aux événements, autosave IndexedDB,
  3 slots + export/import JSON, routage Accueil → Création → Cockpit → Fin.
- **Sprint finissable prouvé** : test d'intégration 60 mois via le store (seed 4242 → « Patron »),
  déterminisme de bout en bout, game over routé.
- **528 tests verts**, typecheck, audit légal, build OK.

## [0.2.0] — 2026-07-07 — P2 : simulation actes I-II

- **Archétypes** : les 12 business de l'annexe C calibrés (segments, concurrents typés,
  saisonnalité, coûts fixes, chemins de scale) + 3 difficultés + paramètres SIM_DESIGN.
- **Marché** : demande par segment (prix relatif, réputation, marketing, saisonnalité,
  macro-cycle), concurrents heuristiques (agressif prix / premium / suiveur / plateforme).
- **Trésorerie** : échéancier aux vraies dates (URSSAF le 5, TVA le 20, acomptes IS 15/03-06-09-12,
  CFE 15/12), encaissements avec retards clients seedés et pénalités, BFR, prêts (annuité
  constante, prêt d'honneur 0 %).
- **Événements** : moteur pondéré (0-2/mois, tags acte/archétype/légalité/date) + 72 événements
  réels actes I-II (contrôle URSSAF, facturation électronique 09/2026, taxe petits colis…).
- **Boucle mensuelle** (turnResolver pur, déterministe) : décisions → marché → échéances →
  événements → clôture ; franchise TVA et plafonds micro surveillés ; game over réels :
  liquidation judiciaire (assignation URSSAF après 3 mois d'impayés fiscaux, boule de neige des
  majorations) et radiation (Score Légalité à 0). Score v1 + titres.
- **Sauvegardes** : IndexedDB 3 slots + autosave + export/import JSON.
- **Auto-play** : `/simulate` (politique heuristique) + `/balance-report` — 3 600 parties
  simulées, gradient de difficulté validé (survie 96-100 %, morts par RADIATION/LJ).
- **414 tests verts** (golden T1-T10 intouchés), typecheck, audit légal, build OK.

## [0.1.0] — 2026-07-07 — P0 + P1

### P0 — Scaffold
- Vite + React 18 + TypeScript strict + Tailwind 4 + Vitest + fast-check.
- CI GitHub Actions : typecheck + audit-legal + tests + build + déploiement GitHub Pages.
- `scripts/audit-legal.mjs` : détection de tout littéral légal hors `src/data/`.
- 10 sous-agents studio (`.claude/agents/`) + commande `/audit-legal`.
- Docs de pilotage : CLAUDE.md, docs/ETAT.md, LIMITES.md.

### P1 — Moteur fiscal & social FR 2026
- `src/data/legalFR2026.ts` (annexes A1-A10), `src/data/growth2026.ts` (A11-A14, A16),
  `src/data/countries2026.ts` (A15) — sources uniques de vérité légale.
- `src/engine/rng.ts` — RNG seedé déterministe (mulberry32 + forks nommés).
- Moteur pur : micro-social (ACRE, VL, CFP), TVA (franchise, bascules, régimes), IS (PME 15/25 %,
  acomptes), IR (barème 2026, décote), dividendes (PFU, barème, gérant majoritaire TNS), CFE,
  cotisations TNS (réforme d'assiette 2026), coût employeur (courbe patronale, apprenti, CDD, HS),
  ARE/ARCE/ACRE, pénalités de retard client.
- Golden tests annexe B **T1-T10 verts** + tests unitaires + tests de propriétés (fast-check).
