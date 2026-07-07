// Contrat central de la simulation (actes I-II) — types de l'état de partie, des décisions
// mensuelles et du rapport de clôture. TOUT l'état est du JSON pur (sérialisable tel quel :
// pas de fonction, pas de Date, pas d'Infinity) — les sauvegardes et le déterminisme en dépendent.
// Le RNG n'est jamais stocké : chaque tour dérive ses flux de (seed, mois, domaine) — règle R6.

import type { MicroCategorie, StatutJuridique, TauxTVA, MoisDeJeu } from '../types'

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
}

export interface ResultatTour {
  etat: EtatPartie
  rapport: RapportMensuel
}
