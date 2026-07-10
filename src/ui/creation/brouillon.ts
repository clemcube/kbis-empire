// Brouillon du dossier de création — l'état local du wizard (Phase 0) et ses paramètres de
// DESIGN : bornes de curseurs, profils de fondateur, libellés. AUCUNE valeur légale en dur
// ici (R1) : les bornes du prêt d'honneur, les coûts d'immatriculation, l'ARCE et la décision
// bancaire sont lus dans LEGAL_FR_2026 ou retournés par les fonctions du moteur (R2).

import type { StatutJuridique } from '../../engine/types'
import type { StatutSimule, CompatibiliteARE } from '../../engine/legal/statusSimulator'
import type { ModeRedactionStatuts, CoutImmatriculation } from '../../engine/legal/incorporation'
import type {
  Difficulte,
  ModeRun,
  PeriodiciteUrssaf,
  TypeConcurrent,
} from '../../engine/sim/state'
import type { ArchetypeDef } from '../../data/archetypes'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { coutImmatriculation } from '../../engine/legal/incorporation'
import { evaluerDemandePret } from '../../engine/finance/loans'
import { arce } from '../../engine/social/are'

// ————————————————————————————— Profils de fondateur (volet 1) —————————————————————————————

export type ProfilFondateurId =
  | 'DEMANDEUR_ARE'
  | 'SALARIE_DOUBLE_VIE'
  | 'ETUDIANT_SNEE'
  | 'CADRE_LICENCIE'

export interface ProfilFondateurDef {
  id: ProfilFondateurId
  emoji: string
  titre: string
  description: string
  incidence: string
  /** Le fondateur perçoit l'ARE (allocation journalière saisie au volet 1). */
  are: boolean
  // Bornes d'apport personnel en multiples de l'apport par défaut de l'archétype — DESIGN pur.
  apportFacteurMin: number
  apportFacteurMax: number
  apportFacteurDefaut: number
}

export const PROFILS: Record<ProfilFondateurId, ProfilFondateurDef> = {
  DEMANDEUR_ARE: {
    id: 'DEMANDEUR_ARE',
    emoji: '🪪',
    titre: 'Demandeur d’emploi indemnisé (ARE)',
    description:
      'Vous émargez à France Travail. L’allocation tombe chaque mois — et peut continuer de ' +
      'tomber, à condition de remplir les bonnes cases au bon moment.',
    incidence: 'Allocation mensuelle maintenue ou capitalisée (ARCE) ; apport modéré.',
    are: true,
    apportFacteurMin: 0.25,
    apportFacteurMax: 1.5,
    apportFacteurDefaut: 0.75,
  },
  SALARIE_DOUBLE_VIE: {
    id: 'SALARIE_DOUBLE_VIE',
    emoji: '🌙',
    titre: 'Salarié en double vie',
    description:
      'CDI le jour, entreprise la nuit. Votre employeur n’est au courant de rien ; ' +
      'votre sommeil, lui, a déjà déposé un préavis.',
    incidence: 'Pas d’allocation, mais une épargne salariale honnête.',
    are: false,
    apportFacteurMin: 0.25,
    apportFacteurMax: 2,
    apportFacteurDefaut: 1,
  },
  ETUDIANT_SNEE: {
    id: 'ETUDIANT_SNEE',
    emoji: '🎓',
    titre: 'Étudiant-entrepreneur (SNEE)',
    description:
      'Le statut national d’étudiant-entrepreneur : une carte de plus dans le portefeuille, ' +
      'et pas grand-chose derrière pour le garnir.',
    incidence: 'Apport symbolique — l’État reconnaît votre statut, pas votre découvert.',
    are: false,
    apportFacteurMin: 0,
    apportFacteurMax: 0.5,
    apportFacteurDefaut: 0.25,
  },
  CADRE_LICENCIE: {
    id: 'CADRE_LICENCIE',
    emoji: '🧳',
    titre: 'Cadre licencié, indemnités en poche',
    description:
      'Le plan social vous a laissé un chèque, un carton d’affaires personnelles et ' +
      'l’envie ferme de ne plus jamais avoir de n+1.',
    incidence: 'Apport confortable — le chèque de départ finance le premier exercice.',
    are: false,
    apportFacteurMin: 1,
    apportFacteurMax: 3,
    apportFacteurDefaut: 2,
  },
}

export const LISTE_PROFILS: ProfilFondateurDef[] = Object.values(PROFILS)

// ————————————————————————————— Brouillon (état local du wizard) —————————————————————————————

export type ChoixFinancement = 'AUCUN' | 'HONNEUR' | 'BANCAIRE'

export interface BrouillonCreation {
  profilId: ProfilFondateurId | null
  areAllocationJournaliere: number
  areMoisDroits: number
  archetypeId: string | null
  caPrevisionnel: number
  chargesPrevisionnelles: number
  partsFiscales: number
  acre: boolean
  statutSimule: StatutSimule | null
  /** P5bis — périodicité de la déclaration de CA URSSAF (micro uniquement) : l'arbitrage
   *  lissage de trésorerie / charge administrative se choisit au guichet, comme en vrai. */
  periodiciteUrssaf: PeriodiciteUrssaf
  prixDepart: number
  budgetMarketing: number
  remunerationFondateur: number
  apport: number
  financement: ChoixFinancement
  pretMontant: number
  pretDureeMois: number
  arceChoisie: boolean
  nomEntreprise: string
  redactionStatuts: ModeRedactionStatuts
  difficulte: Difficulte
  modeRun: ModeRun
}

export const BROUILLON_INITIAL: BrouillonCreation = {
  profilId: null,
  areAllocationJournaliere: BORNES_ALLOCATION_ARE_DEFAUT(),
  areMoisDroits: BORNES_MOIS_DROITS_DEFAUT(),
  archetypeId: null,
  caPrevisionnel: 0,
  chargesPrevisionnelles: 0,
  partsFiscales: 1,
  acre: true,
  statutSimule: null,
  periodiciteUrssaf: 'MENSUELLE',
  prixDepart: 0,
  budgetMarketing: 0,
  remunerationFondateur: 0,
  apport: 0,
  financement: 'AUCUN',
  pretMontant: 0,
  pretDureeMois: 0,
  arceChoisie: false,
  nomEntreprise: '',
  redactionStatuts: 'SOI_MEME',
  difficulte: 'REALISTE',
  modeRun: 'SPRINT',
}

// ————————————————————————————— Bornes des curseurs (DESIGN) —————————————————————————————

export interface Bornes {
  min: number
  max: number
  pas: number
  defaut: number
}

function arrondi(valeur: number, pas: number): number {
  return Math.round(valeur / pas) * pas
}

// Situation personnelle du déclarant : ordres de grandeur de saisie, pas des barèmes (DESIGN).
export function bornesAllocationARE(): Bornes {
  return { min: 15, max: 150, pas: 1, defaut: 45 }
}
function BORNES_ALLOCATION_ARE_DEFAUT(): number {
  return bornesAllocationARE().defaut
}

export function bornesMoisDroits(): Bornes {
  return { min: 3, max: 36, pas: 1, defaut: 18 }
}
function BORNES_MOIS_DROITS_DEFAUT(): number {
  return bornesMoisDroits().defaut
}

/** CA prévisionnel an 1 : de 10 % à 100 % de la capacité annuelle du fondateur seul (DESIGN). */
export function bornesCA(archetype: ArchetypeDef): Bornes {
  const pas = 500
  const capaciteAnnuelle = archetype.capaciteUnitesFondateur * archetype.prixReference * 12
  return {
    min: arrondi(capaciteAnnuelle * 0.1, pas),
    max: arrondi(capaciteAnnuelle, pas),
    pas,
    defaut: arrondi(capaciteAnnuelle * 0.6, pas),
  }
}

/** Charges prévisionnelles : autour des charges réelles de l'archétype (loyer + fixes + assurances). */
export function bornesCharges(archetype: ArchetypeDef): Bornes {
  const pas = 100
  const base =
    (archetype.loyerMensuel + archetype.coutsFixesMensuels) * 12 + archetype.assurancesAnnuelles
  return {
    min: arrondi(base * 0.6, pas),
    max: arrondi(base * 2, pas),
    pas,
    defaut: arrondi(base, pas),
  }
}

/** Prix de départ : ± 20 % autour du prix de référence du marché (règle de DESIGN du volet 5). */
export function bornesPrix(archetype: ArchetypeDef): Bornes {
  const ref = archetype.prixReference
  const pas = ref >= 200 ? 5 : ref >= 20 ? 1 : 0.1
  const delta = arrondi(ref * 0.2, pas)
  const centimes = (x: number) => Math.round(x * 100) / 100
  return { min: centimes(ref - delta), max: centimes(ref + delta), pas, defaut: ref }
}

/** Budget marketing mensuel initial : jusqu'à un quart du CA mensuel prévisionnel (DESIGN). */
export function bornesMarketing(caPrevisionnel: number): Bornes {
  const pas = 50
  return { min: 0, max: Math.max(500, arrondi((caPrevisionnel / 12) * 0.25, pas)), pas, defaut: 0 }
}

/** Rémunération mensuelle initiale du fondateur : jusqu'au CA mensuel prévisionnel (DESIGN). */
export function bornesRemuneration(caPrevisionnel: number): Bornes {
  const pas = 50
  return { min: 0, max: Math.max(500, arrondi(caPrevisionnel / 12, pas)), pas, defaut: 0 }
}

/** Apport personnel : bornes du profil × apport par défaut de l'archétype (DESIGN). */
export function bornesApport(archetype: ArchetypeDef, profil: ProfilFondateurDef): Bornes {
  const pas = 500
  const base = archetype.apportInitialDefaut
  return {
    min: arrondi(base * profil.apportFacteurMin, pas),
    max: arrondi(base * profil.apportFacteurMax, pas),
    pas,
    defaut: arrondi(base * profil.apportFacteurDefaut, pas),
  }
}

/** Prêt d'honneur : bornes LÉGALES (LEGAL_FR_2026.aidesCreateur.pretHonneur), pas de curseur DESIGN. */
export function bornesPretHonneur(): Bornes {
  const { min, max, montantMoyen } = LEGAL_FR_2026.aidesCreateur.pretHonneur
  return { min, max, pas: 500, defaut: Math.min(Math.max(arrondi(montantMoyen, 500), min), max) }
}

/** Prêt bancaire : fourchette de saisie DESIGN (la décision d'octroi vient du moteur). */
export function bornesPretBancaire(): Bornes {
  return { min: 5_000, max: 200_000, pas: 1_000, defaut: 30_000 }
}

export function bornesDureePret(type: 'HONNEUR' | 'BANCAIRE'): Bornes {
  return type === 'HONNEUR'
    ? { min: 12, max: 60, pas: 6, defaut: 48 }
    : { min: 12, max: 84, pas: 6, defaut: 60 }
}

// ————————————————————————————— Libellés d'affichage —————————————————————————————

export const LIBELLES_STATUTS: Record<StatutSimule, string> = {
  MICRO: 'Micro-entreprise',
  MICRO_VL: 'Micro + versement libératoire',
  EI_REEL: 'Entreprise individuelle au réel',
  EURL_IR: 'EURL à l’IR',
  EURL_IS: 'EURL à l’IS',
  SASU: 'SASU (IS)',
}

export const LIBELLES_ARE: Record<CompatibiliteARE, string> = {
  MAINTIEN_INTEGRAL: 'Maintien intégral',
  PARTIEL: 'Cumul partiel',
  SANS_OBJET: '—',
}

export const LIBELLES_CONCURRENTS: Record<TypeConcurrent, string> = {
  AGRESSIF_PRIX: 'Casseur de prix',
  PREMIUM: 'Premium',
  SUIVEUR: 'Suiveur',
  PLATEFORME: 'Plateforme nationale',
  FONDS_PREDATEUR: 'Fonds prédateur',
}

/** Statut juridique du jeu correspondant à la ligne du comparatif (mapping structurel, pas fiscal). */
export function statutJuridiqueDe(statut: StatutSimule): StatutJuridique {
  switch (statut) {
    case 'MICRO':
    case 'MICRO_VL':
      return 'MICRO'
    case 'EI_REEL':
      return 'EI_REEL'
    case 'EURL_IR':
    case 'EURL_IS':
      return 'EURL'
    case 'SASU':
      return 'SASU'
  }
}

// ————————————————————————————— Flux du dossier (volets 6-7) —————————————————————————————

// APPROX DESIGN (affichage) — conversion du reliquat ARE en jours : 30 jours indemnisables
// par mois de droits. Le moteur, lui, indemnise mois par mois via areMaintien.
const JOURS_INDEMNISES_PAR_MOIS_AFFICHAGE = 30

/** Reliquat d'ARE estimé pour le calcul ARCE : allocation × mois de droits × 30 jours. */
export function reliquatAREEstime(brouillon: BrouillonCreation): number {
  return (
    brouillon.areAllocationJournaliere *
    brouillon.areMoisDroits *
    JOURS_INDEMNISES_PAR_MOIS_AFFICHAGE
  )
}

export interface FluxDossier {
  statutJuridique: StatutJuridique
  cout: CoutImmatriculation
  /** Capital ARCE calculé par le moteur (null si maintien de l'ARE ou profil sans ARE). */
  capitalArce: { total: number; versements: [number, number] } | null
  pretInitial: { type: 'BANCAIRE' | 'HONNEUR'; montant: number; dureeMois: number } | null
  refusBancaire: string | null
  /** Trésorerie déposée au greffe : apport + 1er versement ARCE + prêt − frais d'immatriculation
   *  (hors bonus de difficulté, ajouté par le moteur). Somme de flux moteur/joueur — aucun
   *  barème appliqué ici (R2). */
  tresoDepart: number
}

/** Consolide les flux du dossier une fois profil, archétype et statut choisis (sinon null). */
export function fluxDossier(brouillon: BrouillonCreation): FluxDossier | null {
  if (brouillon.profilId === null || brouillon.statutSimule === null) return null
  const profil = PROFILS[brouillon.profilId]
  const statutJuridique = statutJuridiqueDe(brouillon.statutSimule)
  const cout = coutImmatriculation({
    statut: statutJuridique,
    redactionStatuts: brouillon.redactionStatuts,
  })
  const capitalArce =
    profil.are && brouillon.arceChoisie ? arce(reliquatAREEstime(brouillon)) : null

  let pretInitial: FluxDossier['pretInitial'] = null
  let refusBancaire: string | null = null
  if (brouillon.financement === 'HONNEUR') {
    pretInitial = { type: 'HONNEUR', montant: brouillon.pretMontant, dureeMois: brouillon.pretDureeMois }
  } else if (brouillon.financement === 'BANCAIRE') {
    const decision = evaluerDemandePret({
      montant: brouillon.pretMontant,
      apportDisponible: brouillon.apport,
      caAnnualise: brouillon.caPrevisionnel,
      dejaPretBancaire: false,
    })
    if (decision.accorde) {
      pretInitial = {
        type: 'BANCAIRE',
        montant: brouillon.pretMontant,
        dureeMois: brouillon.pretDureeMois,
      }
    } else {
      refusBancaire = decision.motifRefus
    }
  }

  const premierVersementArce = capitalArce?.versements[0] ?? 0
  return {
    statutJuridique,
    cout,
    capitalArce,
    pretInitial,
    refusBancaire,
    tresoDepart:
      brouillon.apport + premierVersementArce + (pretInitial?.montant ?? 0) - cout.coutTotal,
  }
}
