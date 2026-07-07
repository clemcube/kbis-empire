// Contrat central de la simulation (actes I-II) — types de l'état de partie, des décisions
// mensuelles et du rapport de clôture. TOUT l'état est du JSON pur (sérialisable tel quel :
// pas de fonction, pas de Date, pas d'Infinity) — les sauvegardes et le déterminisme en dépendent.
// Le RNG n'est jamais stocké : chaque tour dérive ses flux de (seed, mois, domaine) — règle R6.

import type { MicroCategorie, StatutJuridique, TauxTVA, MoisDeJeu } from '../types'
import type { CapTable } from '../finance/equity'
import type { Directeur, PosteDirecteur } from '../org/orgchart'
import type { Politiques } from '../org/policies'

export type Difficulte = 'DECOUVERTE' | 'REALISTE' | 'CAUCHEMAR'
export type ModeRun = 'SPRINT' | 'EMPIRE'
export type RegimeTVAEtat = 'FRANCHISE' | 'REEL_SIMPLIFIE' | 'REEL_NORMAL'
export type RegimeImposition = 'IR_MICRO' | 'IR_REEL' | 'IS'
export type TypeConcurrent = 'AGRESSIF_PRIX' | 'PREMIUM' | 'SUIVEUR' | 'PLATEFORME' | 'FONDS_PREDATEUR'
export type TypeContrat = 'CDI' | 'CDD' | 'APPRENTI'
export type CauseGameOver = 'LIQUIDATION_JUDICIAIRE' | 'RADIATION' | 'ABANDON'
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

export interface Irregularites {
  cotisationsEludees: number
  tvaEludee: number
  caDissimule: number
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
  demandePret?: { type: 'BANCAIRE' | 'HONNEUR'; montant: number; dureeMois: number }
  relancerClients?: boolean
  investissementStock?: number
  /** evenementId → index du choix retenu (défaut : 0). */
  reponsesEvenements?: Record<string, number>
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
}

export interface ResultatTour {
  etat: EtatPartie
  rapport: RapportMensuel
}
