// P4 — Politiques de délégation (acte III) : le joueur fixe des POLITIQUES, les directeurs
// les traduisent en décisions mensuelles concrètes (R9 : à cette échelle on ne micro-gère
// plus chaque prix ni chaque embauche — on pilote par intentions).
// Fonctions PURES (R5), stochasticité via le RNG seedé (R6). AUCUN paramètre légal ici :
// uniquement des constantes de design d'exécution, commentées.
//
// Intention de design : la même politique mal encadrée (postes vacants, directeurs faibles)
// s'exécute lentement et salement — la vraie décision mensuelle du joueur devient « quel
// poste renforcer, quelle politique ajuster », pas « quel prix taper ».

import type { Rng } from '../rng'
import type { PosteDirecteur } from './orgchart'

export interface Politiques {
  pricing: 'AGRESSIF' | 'MARCHE' | 'PREMIUM'
  recrutementCibleETP: number
  marketingPctCA: number
  distributionDividendes: 'AUCUNE' | 'MODEREE'
}

export interface DecisionsDeleguees {
  prixVente?: number
  budgetMarketing?: number
  embauchesETP?: number
  /** Qualité d'exécution 0-1 : moyenne pondérée des compétences des postes concernés. */
  qualiteExecution: number
}

// ————————————————————————— Paramètres de DESIGN de l'exécution —————————————————————————

/** Cibles de prix relatives à la référence : AGRESSIF −8 %, MARCHE référence, PREMIUM +10 %. */
const MULTIPLICATEUR_PRIX_CIBLE: Record<Politiques['pricing'], number> = {
  AGRESSIF: 0.92,
  MARCHE: 1,
  PREMIUM: 1.1,
}
/** Convergence du prix vers la cible : 30 % de l'écart/mois sans directeur, jusqu'à 90 % avec une pointure. */
const VITESSE_PRIX_BASE = 0.3
const VITESSE_PRIX_PAR_COMPETENCE = 0.6
/** Part du CA maximale qu'une politique marketing peut engager (garde-fou design anti-ruine). */
const PLAFOND_MARKETING_PCT_CA = 0.2
/** Recrutement lancé seulement si la trésorerie couvre ≥ 3 mois de charges (prudence design). */
const SEUIL_TRESO_RECRUTEMENT_MOIS = 3
/** Cadence d'embauche : 1 ETP/mois au fil de l'eau ; un bon DRH en décroche parfois un 2e (proba = compétence RH). */
const EMBAUCHES_BASE_PAR_MOIS = 1
const EMBAUCHES_BONUS_RH = 1
/** Poids des postes dans la qualité d'exécution (Σ = 1) : le COMMERCIAL porte prix + marketing. */
const POIDS_QUALITE: Record<PosteDirecteur, number> = {
  COMMERCIAL: 0.45,
  PRODUCTION: 0.2,
  RH: 0.2,
  FINANCE: 0.15,
}

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

/**
 * Traduit les politiques en décisions du mois, modulées par la couverture de délégation.
 * - Prix : converge vers la cible du pricing, d'autant plus vite que le COMMERCIAL est bon.
 * - Marketing : pct × CA mensuel (plafonné par design) — l'EFFICACITÉ passe par qualiteExecution.
 * - Recrutement : vers la cible ETP si tréso ≥ 3 mois de charges ; la compétence RH accélère
 *   (chance seedée d'une embauche supplémentaire le même mois).
 */
export function decisionsDepuisPolitiques(input: {
  politiques: Politiques
  etatResume: {
    prixReference: number
    prixCourant: number
    caMensuel: number
    etpActuels: number
    tresoMoisDeCharges: number
  }
  couverture: Record<PosteDirecteur, number>
  rng: Rng
}): DecisionsDeleguees {
  const { politiques, etatResume, couverture, rng } = input

  const qualiteExecution = clamp(
    (Object.keys(POIDS_QUALITE) as PosteDirecteur[]).reduce(
      (somme, poste) => somme + POIDS_QUALITE[poste] * clamp(couverture[poste], 0, 1),
      0,
    ),
    0,
    1,
  )

  const decisions: DecisionsDeleguees = { qualiteExecution }

  // Prix : convergence partielle vers la cible — jamais de saut brutal (le marché le verrait).
  const competenceCommercial = clamp(couverture.COMMERCIAL, 0, 1)
  const prixCible = etatResume.prixReference * MULTIPLICATEUR_PRIX_CIBLE[politiques.pricing]
  const vitesse = VITESSE_PRIX_BASE + VITESSE_PRIX_PAR_COMPETENCE * competenceCommercial
  const prixVente = etatResume.prixCourant + (prixCible - etatResume.prixCourant) * vitesse
  if (prixVente > 0 && Math.abs(prixVente - etatResume.prixCourant) > 1e-9) {
    decisions.prixVente = prixVente
  }

  // Marketing : budget mécanique (pct × CA) — la compétence COMMERCIAL module l'efficacité
  // en aval, via qualiteExecution (le moteur de demande l'appliquera au budget engagé).
  const pctMarketing = clamp(politiques.marketingPctCA, 0, PLAFOND_MARKETING_PCT_CA)
  if (pctMarketing > 0 && etatResume.caMensuel > 0) {
    decisions.budgetMarketing = pctMarketing * etatResume.caMensuel
  }

  // Recrutement : uniquement si la trésorerie tient SEUIL_TRESO_RECRUTEMENT_MOIS mois de charges.
  const manque = Math.max(0, Math.floor(politiques.recrutementCibleETP) - etatResume.etpActuels)
  if (manque > 0 && etatResume.tresoMoisDeCharges >= SEUIL_TRESO_RECRUTEMENT_MOIS) {
    const competenceRH = clamp(couverture.RH, 0, 1)
    const bonus = rng.next() < competenceRH ? EMBAUCHES_BONUS_RH : 0
    decisions.embauchesETP = Math.min(manque, EMBAUCHES_BASE_PAR_MOIS + bonus)
  }

  return decisions
}
