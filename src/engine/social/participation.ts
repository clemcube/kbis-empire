// Annexe A12 — participation aux résultats & épargne salariale (acte III).
// Formule légale de la réserve spéciale de participation appliquée TELLE QUELLE, sans arrondi
// moteur (R5). Tous les paramètres viennent de GROWTH_2026.participation (R1) ; les seuils
// d'effectif sont dérivés des clés de GROWTH_2026.seuils via thresholds.ts.
import { GROWTH_2026 } from '../../data/growth2026'
import { effectifAtteint, seuilEffectif } from './thresholds'

const PARTICIPATION = GROWTH_2026.participation

export interface CalculParticipationInput {
  beneficeNetFiscal: number
  capitauxPropres: number
  salaires: number
  valeurAjoutee: number
}

/** RSP = facteur × max(0, B − tauxRémunérationCapitauxPropres × C) × (S / VA). VA ≤ 0 → 0. */
export function calculParticipation(input: CalculParticipationInput): { rsp: number } {
  if (input.valeurAjoutee <= 0) return { rsp: 0 }
  const base = Math.max(
    0,
    input.beneficeNetFiscal - PARTICIPATION.tauxRemunerationCapitauxPropres * input.capitauxPropres,
  )
  return { rsp: PARTICIPATION.facteur * base * (input.salaires / input.valeurAjoutee) }
}

/**
 * Forfait social sur participation et intéressement : nul sous le seuil s50, nul pour
 * l'intéressement entre s50 (inclus) et s250 (exclu), taux par défaut sinon.
 */
export function tauxForfaitSocial(input: {
  dispositif: 'PARTICIPATION' | 'INTERESSEMENT'
  effectif: number
}): number {
  const forfait = PARTICIPATION.forfaitSocial
  if (!effectifAtteint(seuilEffectif('s50'), input.effectif)) return forfait.moins50Salaries
  if (input.dispositif === 'INTERESSEMENT' && !effectifAtteint(seuilEffectif('s250'), input.effectif)) {
    return forfait.interessement50a249
  }
  return forfait.defaut
}

/** Plafonds annuels d'abondement employeur PEE / PERCO, en % du PASS fourni. */
export function plafondsAbondement(pass: number): { pee: number; perco: number } {
  return {
    pee: PARTICIPATION.plafondsAbondement.peePctPASS * pass,
    perco: PARTICIPATION.plafondsAbondement.percoPctPASS * pass,
  }
}

/**
 * Répartition de la RSP entre salariés.
 * APPROX — répartition uniforme : les critères légaux réels (proportionnalité au salaire et/ou
 * au temps de présence, plafond individuel en fraction de PASS) ne sont pas modélisés.
 */
export function repartitionParticipation(input: {
  rsp: number
  effectif: number
}): { parSalarie: number } {
  if (input.effectif <= 0) return { parSalarie: 0 }
  return { parSalarie: input.rsp / input.effectif }
}
