// Contrat central de la simulation (actes I-II) — types de l'état de partie, des décisions
// mensuelles et du rapport de clôture. TOUT l'état est du JSON pur (sérialisable tel quel :
// pas de fonction, pas de Date, pas d'Infinity) — les sauvegardes et le déterminisme en dépendent.
// Le RNG n'est jamais stocké : chaque tour dérive ses flux de (seed, mois, domaine) — règle R6.

import type { MicroCategorie, StatutJuridique, TauxTVA, MoisDeJeu } from '../types'
import type { CodeDevise, CodePays } from '../../data/countries2026'
import type { CapTable } from '../finance/equity'
import type { Directeur, PosteDirecteur } from '../org/orgchart'
import type { Politiques } from '../org/policies'
import type { CibleMA } from '../group/manda'
import type { ComptesConsolides } from '../finance/consolidation'
import type { EtapeProcedure } from '../legal/collectiveProcedures'

export type Difficulte = 'DECOUVERTE' | 'REALISTE' | 'CAUCHEMAR'
export type ModeRun = 'SPRINT' | 'EMPIRE'
export type RegimeTVAEtat = 'FRANCHISE' | 'REEL_SIMPLIFIE' | 'REEL_NORMAL'
export type RegimeImposition = 'IR_MICRO' | 'IR_REEL' | 'IS'
export type TypeConcurrent = 'AGRESSIF_PRIX' | 'PREMIUM' | 'SUIVEUR' | 'PLATEFORME' | 'FONDS_PREDATEUR'
export type TypeContrat = 'CDI' | 'CDD' | 'APPRENTI'
/** P5 — 'PERTE_CONTROLE_FONDS' : deuxième bris de covenant LBO consécutif sans waiver, le
 * pool bancaire exerce ses sûretés et le fonds prend le contrôle (compat : valeur ajoutée).
 * P6 — 'PERTE_CONTROLE_OPA' : l'initiateur d'une OPA hostile franchit le seuil de contrôle
 * (GROWTH_2026.opa.seuilControle) sur le flottant ou les parts des fonds — cause distincte
 * du bris de covenant pour l'écran de fin (compat : valeur ajoutée). */
export type CauseGameOver =
  | 'LIQUIDATION_JUDICIAIRE'
  | 'RADIATION'
  | 'ABANDON'
  | 'PERTE_CONTROLE_FONDS'
  | 'PERTE_CONTROLE_OPA'
export type EtapeRelance = 'AUCUNE' | 'RELANCE' | 'MISE_EN_DEMEURE' | 'INJONCTION'
export type TypeEcheance =
  | 'LOYER'
  | 'CHARGES_FIXES'
  | 'URSSAF'
  | 'TVA'
  | 'ACOMPTE_IS'
  | 'SOLDE_IS'
  | 'CFE'
  | 'SALAIRES'
  | 'REMUNERATION_FONDATEUR'
  | 'PRET'
  | 'ASSURANCE'
  | 'PENALITE'
  | 'AUTRE'

export interface Facture {
  id: string
  montantHT: number
  tauxTVA: number
  moisEmission: MoisDeJeu
  moisEcheance: MoisDeJeu
  payee: boolean
  retardJours: number
  etapeRelance: EtapeRelance
  segmentId: string
}

export interface Salarie {
  id: string
  poste: string
  brutMensuel: number
  contrat: TypeContrat
  anneeContratApprenti: 1 | 2 | 3 | null
  moisEmbauche: MoisDeJeu
  productiviteUnitesMois: number
}

export interface Pret {
  id: string
  type: 'BANCAIRE' | 'HONNEUR' | 'BPI'
  principalRestant: number
  tauxAnnuel: number
  mensualite: number
  moisRestants: number
}

export interface SegmentMarche {
  id: string
  nom: string
  tailleUnitesMois: number
  sensibilitePrix: number
  sensibiliteReputation: number
  sensibiliteMarketing: number
  b2b: boolean
  delaiPaiementJours: number
  probaRetardPaiement: number
}

export interface Concurrent {
  id: string
  nom: string
  type: TypeConcurrent
  prix: number
  reputation: number
  marketingMensuel: number
  partMarche: number
}

export interface EffetActif {
  evenementId: string
  type: 'DEMANDE_MULT' | 'COUT_MULT' | 'CAPACITE_MULT'
  facteur: number
  moisFin: MoisDeJeu
}

// ————— Acte III (P4) — agrégation d'échelle (R9) et dialogue social —————

/** Services des pools d'ETP agrégés (acte III) — à 50+ salariés, on ne suit plus les individus. */
export type ServicePool = 'PRODUCTION' | 'COMMERCIAL' | 'ADMIN'

export interface PoolETP {
  service: ServicePool
  etp: number
  brutMoyenMensuel: number
}

export interface NaoEnCours {
  /** Bornes moteur de la négociation — type structurel équivalent à BornesNAO (engine/social/nao). */
  bornes: { augmentationMin: number; augmentationMax: number; primeMax: number }
  /** Mois de jeu d'ouverture : sans réponse du joueur pendant 3 mois, résolution forcée à la borne max. */
  moisOuverture: MoisDeJeu
}

// ————— Acte IV (P5) — groupe, M&A, LBO, procédures collectives —————

/** Filiale du groupe (acte IV, R9) : agrégats mensuels simplifiés — on ne simule pas le
 * marché d'une filiale, on suit ses flux (EBITDA seedé, fees, dividendes) et son bilan. */
export interface FilialeEtat {
  id: string
  nom: string
  archetypeId: string
  /** P6 — pays d'implantation (code A15, COUNTRIES_2026) : absent = FR (compat sauvegardes).
   * Filiale étrangère : agrégats en EUR DE RÉFÉRENCE (contre-valeur au cours de départ
   * FX_2026) — les FLUX mensuels se convertissent au cours seedé du mois (fork a5-fx). */
  pays?: CodePays
  /** Fraction de 1 détenue par le groupe (convention pct du projet, alignée equity.ts). */
  detentionPct: number
  ebitdaMensuelMoyen: number
  /** CA MENSUEL de la filiale (agrégat de reporting/consolidation). */
  ca: number
  treso: number
  detteFinanciere: number
  managementFeesMensuels: number
  acquiseAuMois: MoisDeJeu
  /** P5 — résultat fiscal approché de la filiale cumulé sur l'année civile (Σ EBITDA tiré − fees) :
   * IS individuel à la bascule d'année, sauf périmètre intégré. Optionnel : compat sauvegardes. */
  resultatFiscalAnnee?: number
  /** Garantie d'actif-passif négociée au closing (fenêtre légale GROWTH_2026.ma). */
  gap?: { plafondPctPrix: number; prixAcquisition: number; dureeMois: number }
  /** Squelettes non révélés par la due diligence — chaque mois, une proba seedée les révèle. */
  squelettesRestants?: { type: string; montant: number }[]
  /** Complément de prix différé (earn-out) : mensualités restantes dues au cédant. */
  earnOut?: { mensualite: number; moisRestants: number }
}

export interface GroupeEtat {
  holdingCreee: boolean
  /** Plus-value d'apport en report (art. 150-0 B ter — apport-cession à la holding). */
  plusValueEnReport?: number
  integrationFiscaleActive?: boolean
  /** Année civile de l'option pour l'intégration fiscale (engagement de 5 exercices). */
  anneeOptionIF?: number
  filiales: FilialeEtat[]
  /** Dernier risque de redressement des management fees évalué (managementFees, 0-1). */
  risqueRedressementFees?: number
}

/** Dette senior LBO logée dans la holding de reprise (une seule opération à la fois). */
export interface LboEnCours {
  detteRestante: number
  mensualite: number
  tauxAnnuel: number
  /** Seuil du covenant dette nette / EBITDA (copie de GROWTH_2026.lbo au montage). */
  covenantSeuil: number
  waiversUtilises: number
  /** Clôtures consécutives en bris — au 2e sans waiver, le fonds prend le contrôle. */
  brisConsecutifs?: number
}

/** Procédure collective en cours (période d'observation : dettes gelées). */
export interface ProcedureCollectiveEtat {
  etape: EtapeProcedure
  moisRestants: number
  /** Durée totale de la période d'observation fixée par le tribunal (resoudreRedressement). */
  observationMoisTotal: number
}

// ————— Acte V (P6) — bourse, OPA, international —————

/** Société cotée (issue de la décision entrerEnBourse — structurerIPO, engine/finance/ipo). */
export interface BourseEtat {
  coteeDepuisMois: MoisDeJeu
  /** Mois calendaire de l'introduction : les frais annuels de cotation tombent à chaque anniversaire. */
  moisCalendaireIntroduction: number
  /** Fraction du capital détenue par le marché à l'introduction (mémoire d'affichage — la
   * vérité vit dans la cap table, part « Marché (flottant) »). */
  flottantPct: number
  /** Mois de jeu où le conseil a exigé un avertissement sur résultats (profitWarningExige) —
   * sans réponse du joueur sous le délai de design, le silence vaut « taire ». */
  profitWarningDepuis?: MoisDeJeu
}

/** OPA hostile en cours : l'initiateur rafle chaque mois une fraction seedée du gisement
 * (flottant si cotée, parts des fonds sinon) — au seuil de contrôle (GROWTH_2026.opa), game over. */
export interface OpaEtat {
  /** Fraction de 1 du capital déjà acquise par l'initiateur (= sa part dans la cap table). */
  titresAcquisPct: number
  /** Prime d'offre seedée dans les bornes GROWTH_2026.opa.primeOffre (prix des défenses). */
  primePct: number
  lanceeAuMois: MoisDeJeu
}

export interface Irregularites {
  cotisationsEludees: number
  tvaEludee: number
  caDissimule: number
  /** P5bis — IS éludé par sous-déclaration du solde (pli 2065/2572) : assiette additionnelle
   * du CONTROLE_FISCAL (eventEngine). Optionnel : compat sauvegardes antérieures. */
  isElude?: number
}

// ————— Guichet réel (P5bis) — obligations DÉCLARATIVES (docs/GUICHET-REEL.md) —————
// DÉCLARER n'est pas PAYER : chaque obligation arrive en « pli déclaratif » à signer ; la
// signature seule arme l'échéance de paiement. Tous les champs d'état sont OPTIONNELS
// (compat sauvegardes P2-P4, migration douce au premier tour).

export type PeriodiciteUrssaf = 'MENSUELLE' | 'TRIMESTRIELLE'

export type TypeDeclaration =
  | 'URSSAF_MICRO'
  | 'CA3'
  | 'CA12'
  | 'ACOMPTE_TVA_RSI'
  | 'ACOMPTE_IS'
  | 'SOLDE_IS'
  | 'CFE_1447C'
  /** Avis de CFE : établi par l'administration — on ne le déclare pas, on le PAIE (pli
   * « Payer / ignorer », jamais sous-déclarable ; l'oubli est un simple impayé). */
  | 'AVIS_CFE'
  | 'DSN'
  /** Faux courrier d'apparence officielle (CAUCHEMAR uniquement) — signer = dépense perdue. */
  | 'PIEGE'

export type StatutDeclaration =
  | 'A_TRAITER'
  | 'DECLAREE'
  | 'MANQUANTE'
  | 'MISE_EN_DEMEURE'
  | 'TAXEE_OFFICE'
  | 'REGULARISEE'

export interface DeclarationDue {
  /** Stable : `${type}-${annee}-${moisCalendaire}` (mois calendaire de la date limite). */
  id: string
  type: TypeDeclaration
  /** Vrai nom du formulaire (« CA3 », « 2065 + 2572 », « DSN »…). */
  formulaire: string
  /** « CA de mars 2026 », « exercice 2026 »… */
  periodeLibelle: string
  moisLimite: MoisDeJeu
  jourLimite: number
  /** Pour URSSAF_MICRO : le CA de la période ; sinon : le montant dû (négatif = excédent à rembourser). */
  montantPreRempli: number
  /** Décaissement résultant du pré-rempli, FIGÉ à la génération (URSSAF_MICRO : cotisations
   * calculées avec les taux de la période — ACRE comprise ; autres types : = montantPreRempli).
   * La signature d'un montant corrigé applique la proportionnalité (calc micro linéaire). */
  montantDuPreRempli: number
  sousDeclarable: boolean
  statut: StatutDeclaration
  moisManquanteDepuis?: MoisDeJeu
  /** Mois couverts par la période déclarée (micro : 1 en mensuel, 3 en trimestriel ou pour la
   * première déclaration) — sert au compteur de CA nul et à la base de taxation d'office. */
  moisCouverts?: number
  /** Contenu du pli piège (CAUCHEMAR) — les indices sont TOUJOURS présents (compétence anti-arnaque). */
  piege?: { expediteur: string; corps: string; indices: string[] }
}

export interface ReleveObligation {
  dues: number
  aLHeure: number
  tardives: number
  taxeesOffice: number
}

export interface MandatExpertComptable {
  actif: boolean
  honorairesMensuels: number
  moisHonorairesImpayes: number
  /** P8 — mois consécutifs de mandat actif (succès « mandat-de-confiance ») : incrémenté à
   * chaque clôture sous mandat, remis à zéro par la résiliation (le mandat disparaît).
   * Optionnel : compat sauvegardes antérieures. */
  moisConsecutifsActifs?: number
}

export interface GuichetEtat {
  periodiciteUrssaf: PeriodiciteUrssaf
  /** Fenêtre vivante : plis à traiter + plis en escalade (les réglés sortent, le relevé fait mémoire). */
  declarations: DeclarationDue[]
  /** CA encaissé (micro) depuis la dernière période déclarée — versé dans le pli à sa génération. */
  caMicroPeriodeEnCours: number
  /** Mois couverts par caMicroPeriodeEnCours (1re déclaration : 3, trimestriel : 3, mensuel : 1). */
  moisMicroPeriodeEnCours?: number
  /** Acomptes de TVA (réel simplifié) échus/signés pendant l'exercice CLOS — assiette du solde CA12. */
  acomptesTVAVersesN1: number
  /** Acomptes d'IS échus/signés pendant l'exercice CLOS — assiette du solde 2572. */
  acomptesISVersesN1: number
  /** Cumuls de l'année en cours, gelés dans les champs N1 à la bascule d'année. */
  acomptesTVAVersesAnneeCourante: number
  acomptesISVersesAnneeCourante: number
  /** Déclarations manquantes sur la fenêtre glissante de 12 mois (récidive — poids des contrôles). */
  manquantes12Mois: number
  /** Mois consécutifs sans nouvelle déclaration manquante (déblocage du mandat EC). */
  moisConsecutifsSansManquement: number
  /** Mois consécutifs de CA nul DÉCLARÉ (micro) — au seuil légal, sortie du régime. */
  moisCANulConsecutifs: number
  mandatEC?: MandatExpertComptable
  /** Relevé cumulatif des obligations (débriefing de fin de run) — les PIEGE n'y figurent pas. */
  releve: Partial<Record<TypeDeclaration, ReleveObligation>>
  /** Mois de jeu de chaque manquement (une entrée par déclaration), purgés au-delà de 12 mois. */
  moisAvecManquement?: MoisDeJeu[]
  /** Déclarations micro manquantes de l'année civile (majore la base de taxation d'office R613-10). */
  manquantesMicroAnneeCivile?: number
  /** Changement de périodicité demandé en décembre — appliqué à la clôture, effet au 1er janvier. */
  changementPeriodicite?: PeriodiciteUrssaf
  anneeChangementPeriodicite?: number
  /** Déclaration initiale 1447-C oubliée : majoration de retard appliquée à la première CFE. */
  cfe1447CManquee?: boolean
  /** Plis pièges ignorés (compétence anti-arnaque — hook achievement P8). */
  piegesIgnores?: number
  /** Principal des taxations d'office émises à la clôture — poussé dans l'échéancier du tour suivant. */
  echeancesEnAttente?: Echeance[]
  /** La carte « Le saviez-vous ? » de la première taxation d'office a été montrée. */
  premiereTaxationOfficeVue?: boolean
}

export interface Echeance {
  jour: number
  libelle: string
  type: TypeEcheance
  montant: number
}

export interface EtatEntreprise {
  nom: string
  archetypeId: string
  statut: StatutJuridique
  categorieMicro: MicroCategorie | null
  regimeImposition: RegimeImposition
  regimeTVA: RegimeTVAEtat
  vflActive: boolean
  moisCreation: MoisDeJeu
  acreMoisRestants: number
  capitalSocial: number
  tauxTVAVentes: TauxTVA
  prixVente: number
  prixReference: number
  margeBrute: number
  budgetMarketing: number
  reputation: number // 0-5
  loyerMensuel: number
  coutsFixesMensuels: number
  assurancesAnnuelles: number
  stocksValeur: number
  baseCFECommunale: number
  decouvertAutorise: number
  capaciteUnitesFondateur: number
}

export interface EtatFondateur {
  remunerationMensuelle: number
  partsFiscales: number
  energie: number // 0-100
  areAllocationJournaliere: number
  areMoisRestants: number
  patrimoineNetPreleve: number
}

export interface LigneFlux {
  libelle: string
  montant: number
}

export interface CompteursFiscaux {
  caEncaisseMoisPrecedent: number
  caFactureAnnee: number
  caEncaisseAnnee: number
  caN1: number
  tvaCollecteeMoisPrecedent: number
  tvaDeductibleMoisPrecedent: number
  tvaNetteDueN1: number
  isN1: number
  resultatCumuleAnnee: number
  brutsVersesMoisPrecedent: number
  dateFranchissementMajoreTVA: string | null
  penalitesEnAttente: LigneFlux[]
  /** P2 — cumul annuel de TVA nette (collectée − déductible), gelé dans tvaNetteDueN1 en janvier. Optionnel : compat sauvegardes antérieures. */
  tvaNetteCumuleeAnnee?: number
  /** P2 — années civiles consécutives de dépassement du plafond micro (sortie du régime au 2e). Optionnel : compat sauvegardes antérieures. */
  anneesDepassementPlafondMicro?: number
  /** P2 — mois consécutifs avec au moins une échéance fiscale/sociale (URSSAF, TVA, IS, CFE) impayée : au seuil SIM_DESIGN, les créanciers publics assignent en redressement. Optionnel : compat sauvegardes antérieures. */
  moisImpayesFiscauxConsecutifs?: number
  /** P4 — capitaux propres approchés (C de la participation) : capital social + levées + résultats cumulés non distribués, plancher 0. Optionnel : compat sauvegardes antérieures. */
  capitauxPropres?: number
  /** P4 — masse salariale brute cumulée sur l'année civile (S de la participation), pools et directeurs compris. Optionnel : compat sauvegardes antérieures. */
  masseSalarialeAnnee?: number
  /** P4 — coûts variables cumulés sur l'année civile (VA approchée = CA facturé − coûts variables). Optionnel : compat sauvegardes antérieures. */
  coutsVariablesAnnee?: number
}

export interface EvenementEnAttente {
  evenementId: string
  moisTirage: MoisDeJeu
}

export interface RapportMensuel {
  mois: MoisDeJeu
  moisCalendaire: number
  annee: number
  caFacture: number
  ventesUnites: number
  encaissements: LigneFlux[]
  decaissements: LigneFlux[]
  totalEncaissements: number
  totalDecaissements: number
  tresoDebut: number
  tresoFin: number
  partMarche: number
  carnetCommandesUnites: number
  bfr: number
  evenements: { id: string; titre: string }[]
  echeancesImpayees: string[]
  alertes: string[]
  leSaviezVous: string | null
  /** P5 — comptes consolidés du mois (présent dès qu'un groupe est constitué). */
  consolidation?: ComptesConsolides
  /** P5bis — activité du Guichet réel du tour : libellés des plis signés / passés manquants /
   * taxés d'office, et note mensuelle de l'expert-comptable (DECOUVERTE, mandat EC ou DAF —
   * rendue en bannette par l'UI SANS transiter par le pool d'événements, R6). */
  guichet?: { signees: string[]; manquantes: string[]; taxeesOffice: string[]; noteEC: string | null }
  /** P7 — id de la carte « Le saviez-vous ? » (src/data/saviezVous.ts) déclenchée par la
   * PREMIÈRE occurrence d'une mécanique ce mois-ci — une carte max par mois, jamais deux fois
   * la même (mémoire dans EtatPartie.saviezVousVus). Distinct du texte legacy leSaviezVous. */
  saviezVous?: string
  /** P8 — ids des SUCCÈS (src/data/achievements.ts) débloqués CE mois. Posé par le STORE
   * après la clôture (la méta-progression vit HORS EtatPartie — IndexedDB kbis:meta) :
   * jamais écrit par le moteur, absent de l'historique persisté dans les sauvegardes. */
  achievements?: string[]
}

export interface EtatPartie {
  version: 1
  meta: {
    seed: number
    mois: MoisDeJeu // 1-based, tour courant
    moisCalendaire: number // 1-12
    annee: number
    difficulte: Difficulte
    modeRun: ModeRun
  }
  entreprise: EtatEntreprise
  fondateur: EtatFondateur
  treso: number
  factures: Facture[]
  salaries: Salarie[]
  prets: Pret[]
  segments: SegmentMarche[]
  concurrents: Concurrent[]
  saisonnalite: number[] // 12 multiplicateurs, moyenne ≈ 1
  macroCycle: number // multiplicateur lent autour de 1
  carnetCommandesUnites: number
  compteurs: CompteursFiscaux
  irregularites: Irregularites
  effetsActifs: EffetActif[]
  evenementsVus: string[]
  evenementsEnAttente: EvenementEnAttente[]
  scoreLegalite: number
  cessation: { active: boolean; moisDebut: MoisDeJeu | null }
  gameOver: CauseGameOver | null
  historique: RapportMensuel[]
  // ————— Acte III (P4) — champs OPTIONNELS : les sauvegardes P2/P3 restent chargeables telles quelles —————
  /** Table de capitalisation (levées de fonds) — absente tant qu'aucune levée n'a eu lieu. */
  capTable?: CapTable
  /** Directeurs en poste (organigramme acte III). */
  directeurs?: Directeur[]
  /** Vivier de candidats aux postes vacants, régénéré chaque mois en acte III (seedé, R6). */
  candidatsDirecteursDuMois?: Directeur[]
  /** Politiques de délégation fixées par le joueur (exécutées si delegationActive). */
  politiques?: Politiques
  delegationActive?: boolean
  /** Climat social 0-100 (absent = défaut 70, aligné eventEngine). */
  climatSocial?: number
  /** Pools d'ETP agrégés (R9) — remplacent salaries[] dès l'entrée en acte III. */
  poolsETP?: PoolETP[]
  /** Négociation annuelle obligatoire ouverte, en attente d'une proposition du joueur. */
  naoEnCours?: NaoEnCours
  /** Année civile de la dernière NAO résolue (une NAO par an). */
  naoAnneeFaite?: number
  /** Réserve spéciale de participation de l'exercice clos, à décaisser en avril. */
  participationDueN1?: number
  /** Dernier score « index égalité professionnelle » publié (retiré chaque année en mars). */
  indexEgalite?: number
  /** Un délégué syndical est désigné (déclenche l'obligation annuelle de NAO dès 50). */
  delegueSyndical?: boolean
  // ————— Acte IV (P5) — champs OPTIONNELS : les sauvegardes P2-P4 restent chargeables telles quelles —————
  /** Groupe constitué (holding, filiales, régimes fiscaux de groupe). */
  groupe?: GroupeEtat
  /** Dette senior LBO en cours d'amortissement. */
  lboEnCours?: LboEnCours
  /** Pipeline de cibles M&A à l'étude (événement CIBLE_MA_SURGIT ou tirage mensuel seedé). */
  ciblesMA?: CibleMA[]
  /** Procédure collective en cours (RJ/sauvegarde : dettes gelées pendant l'observation). */
  procedure?: ProcedureCollectiveEtat
  /** Plan de continuation homologué : apurement mensuel du passif gelé (issue du RJ). */
  planApurement?: { mensualite: number; moisRestants: number }
  // ————— Guichet réel (P5bis) — champ OPTIONNEL : les sauvegardes P2-P4 restent chargeables telles quelles —————
  /** Obligations déclaratives (parapheur, escalade, relevé) — migration douce au premier tour. */
  guichet?: GuichetEtat
  // ————— Acte V (P6) — champs OPTIONNELS : les sauvegardes P2-P5 restent chargeables telles quelles.
  // Aucun de ces champs n'est posé tant que la partie ne touche pas à l'acte V (garde-fou testé). —————
  /** Cours EUR/devise du mois (marche aléatoire seedée, fork a5-fx) — présent dès qu'une
   * filiale étrangère existe ; absent = cours de départ FX_2026. */
  coursDevises?: Partial<Record<CodeDevise, number>>
  /** Société cotée en bourse (IPO réalisée). */
  bourse?: BourseEtat
  /** OPA hostile en cours sur le capital (boss acte V). */
  opaEnCours?: OpaEtat
  /** Impôt complémentaire Pilier 2 constaté à la bascule d'année — échéance fiscale armée au tour suivant. */
  topUpPilier2Du?: number
  /** CBAM — tonnes de produits couverts importées sur l'année civile (archétypes importateurs, acte V). */
  cbamTonnesAnnee?: number
  /** CBAM — coût de certificats déjà réglé sur l'année (le coût annuel se recalcule sur le cumul). */
  cbamCoutRegleAnnee?: number
  /** Prix de transfert — assiette de redressement cumulée par pays (écarts aux bornes de
   * pleine concurrence des management fees vers les filiales étrangères), purgée au contrôle. */
  assiettePrixTransfert?: Partial<Record<CodePays, number>>
  /** Crédits d'impôt conventionnels de l'année (retenues à la source sur dividendes remontés,
   * plafonnés au butoir) — imputés sur l'IS de la mère à la bascule d'année, sans report. */
  creditsImpotConventionnels?: number
  // ————— Pédagogie (P7) — champ OPTIONNEL : les sauvegardes antérieures restent chargeables telles quelles —————
  /** Ids des cartes « Le saviez-vous ? » déjà montrées (jamais deux fois la même — persisté
   * avec la partie). Tableau JSON pur, jamais un Set (sérialisation, R6). */
  saviezVousVus?: string[]
}

export interface DecisionsMensuelles {
  prixVente?: number
  budgetMarketing?: number
  remunerationFondateur?: number
  embauches?: {
    poste: string
    brutMensuel: number
    contrat: TypeContrat
    anneeContratApprenti?: 1 | 2 | 3
  }[]
  licenciements?: string[]
  /** P7 — tauxAnnuel : taux négocié avec le banquier (session IA), clampé par le MOTEUR dans
   * la fourchette légale LEGAL_FR_2026.aidesCreateur.pretBancaire ; absent = milieu de
   * fourchette (comportement historique). Ignoré pour un prêt d'honneur (taux légal 0). */
  demandePret?: { type: 'BANCAIRE' | 'HONNEUR'; montant: number; dureeMois: number; tauxAnnuel?: number }
  relancerClients?: boolean
  investissementStock?: number
  /** evenementId → index du choix retenu (défaut : 0). */
  reponsesEvenements?: Record<string, number>
  // ————— Négociations IA (P7) — issues de session, RE-clampées par le moteur (R2) —————
  /** Accord fournisseur négocié : remise sur les achats (COUT_MULT 12 mois) — clampé dans
   * bornesFournisseur. Le délai de règlement accordé est contractuel mais sans effet de
   * trésorerie modélisé (les achats du jeu se décaissent comptant — LIMITES.md). */
  accordFournisseur?: { remisePct: number; delaiPaiementJours: number }
  /** Contrat cadre grand compte : volume supplémentaire (DEMANDE_MULT 12 mois) rogné par la
   * remise consentie — clampé dans bornesClientGC. Refusé sans segment B2B. */
  contratGrandCompte?: { remiseExigeePct: number; delaiPaiementJours: number }
  /** Issue d'une interview de crise : delta de réputation DÉRIVÉ de la tonalité de l'article
   * (actions.ts) — re-clampé par le moteur dans bornesInterview (réputation reste dans [0, 5]). */
  reponseInterview?: { deltaReputation: number }
  // ————— Acte III (P4) —————
  /** Levée de fonds : montant recherché et valo pré-money proposée (clampée dans la term sheet). */
  leveeDeFonds?: { montant: number; preMoney: number }
  /** Recrutement d'un directeur parmi candidatsDirecteursDuMois. */
  embaucheDirecteur?: { poste: PosteDirecteur; candidatId: string }
  /** (Re)définition des politiques de délégation. */
  politiques?: Politiques
  delegationActive?: boolean
  /** Réponse à la NAO en cours (naoEnCours) : augmentation générale (taux) et prime (€/ETP). */
  propositionNAO?: { augmentation: number; prime: number }
  /** Ajustement d'un pool d'ETP (acte III) : etp > 0 embauche, etp < 0 réduit le pool. */
  embauchesETP?: { service: ServicePool; etp: number }
  // ————— Acte IV (P5) —————
  /** Créer la holding (apport-cession 150-0 B ter) — fait entrer la partie en acte IV. */
  creerHolding?: boolean
  /** Opter pour l'intégration fiscale (engagement de 5 exercices, filiales ≥ 95 %). */
  opterIntegrationFiscale?: boolean
  /** Auditer une cible du pipeline : le budget module la fiabilité de révélation des squelettes. */
  lancerDueDiligence?: { cibleId: string; budget: number }
  /** Offre ferme sur une cible (earn-out optionnel : fraction du prix différée). */
  faireOffre?: { cibleId: string; montant: number; earnOutPct?: number }
  /** Financer l'offre du même tour par un LBO (levier clampé aux bornes GROWTH_2026.lbo). */
  monterLBO?: { cibleId: string; levier: number }
  /** Fixer les management fees MENSUELS facturés à une filiale. */
  verserManagementFees?: { filialeId: string; montant: number }
  /** Remonter un dividende d'une filiale (régime mère-fille ou intégration selon l'état). */
  remonterDividende?: { filialeId: string; montant: number }
  /** Déposer une offre de reprise à la barre (après l'événement d'acte IV dédié). */
  reprendreALaBarre?: boolean
  /** Négocier un waiver auprès du pool bancaire en cas de bris de covenant à la clôture. */
  demanderWaiver?: boolean
  /** Déposer le bilan (acte IV, en cessation des paiements) : ouverture d'un redressement
   * judiciaire — période d'observation seedée, dettes antérieures gelées jusqu'au jugement. */
  ouvrirProcedure?: boolean
  // ————— Acte V (P6) —————
  /** Créer une filiale étrangère (greenfield) : capital de dotation + coût d'implantation
   * (COUNTRIES_2026) décaissés — production en devise locale, convertie chaque mois. */
  creerFilialeEtrangere?: { pays: CodePays; capital: number }
  /** S'introduire en bourse : eligibleIPO (montant minimal, comptes certifiés) puis
   * structurerIPO (décote, flottant, produit net) — la partie devient cotée (acte V). */
  entrerEnBourse?: { montantLeve: number }
  /** Répondre à l'exigence d'avertissement sur résultats (profitWarningExige, société cotée) :
   * COMMUNIQUER refroidit la demande mais reste honnête ; TAIRE coûte réputation et légalité.
   * Sans réponse sous le délai de design, le silence vaut TAIRE. */
  reponseProfitWarning?: 'COMMUNIQUER' | 'TAIRE'
  /** Défense anti-OPA : racheter ses propres actions au prix d'offre (prime comprise) —
   * clampé par la trésorerie et le gisement restant, titres relués au fondateur. */
  rachatActionsDefense?: { montant: number }
  /** Défense anti-OPA : appeler un chevalier blanc (réputation minimale exigée — design) :
   * il reprend tout le gisement restant, l'OPA échoue. */
  chevalierBlanc?: boolean
  // ————— Guichet réel (P5bis) —————
  /** declarationId → montant signé (clampé [0, préRempli] par le moteur). Id absent = pli ignoré.
   * Ignoré quand l'auto-signature est active (DECOUVERTE, mandat EC, DAF en poste). */
  declarationsSignees?: Record<string, number>
  /** Politique « tout signer au pré-rempli » (bots headless, avancerNMois) : signe tous les
   * plis signables SAUF les pièges, APRÈS migration — prime sur declarationsSignees. */
  signerToutParapheur?: boolean
  /** Décembre uniquement, une fois par an — effet au 1er janvier (micro). */
  changerPeriodiciteUrssaf?: PeriodiciteUrssaf
  /** Souscrire (true) / résilier (false) le mandat EC — refusé par le moteur si non débloqué. */
  mandatExpertComptable?: boolean
}

export interface ResultatTour {
  etat: EtatPartie
  rapport: RapportMensuel
}
