// Contrat central de la simulation (actes I-II) — types de l'état de partie, des décisions
// mensuelles et du rapport de clôture. TOUT l'état est du JSON pur (sérialisable tel quel :
// pas de fonction, pas de Date, pas d'Infinity) — les sauvegardes et le déterminisme en dépendent.
// Le RNG n'est jamais stocké : chaque tour dérive ses flux de (seed, mois, domaine) — règle R6.

import type { MicroCategorie, StatutJuridique, TauxTVA, MoisDeJeu } from '../types'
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
 * pool bancaire exerce ses sûretés et le fonds prend le contrôle (compat : valeur ajoutée). */
export type CauseGameOver =
  | 'LIQUIDATION_JUDICIAIRE'
  | 'RADIATION'
  | 'ABANDON'
  | 'PERTE_CONTROLE_FONDS'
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
  /** P5 — comptes consolidés du mois (présent dès qu'un groupe est constitué). */
  consolidation?: ComptesConsolides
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
}

export interface ResultatTour {
  etat: EtatPartie
  rapport: RapportMensuel
}
