// Annexe A13 — Régime mère-fille (art. 145 et 216 CGI), France 2026.
// Moteur pur (R5/R6) : aucune valeur légale en dur (R1) — tout vient de
// GROWTH_2026.holdings.mereFille et LEGAL_FR_2026.is.

import { GROWTH_2026 } from '../../data/growth2026'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const MERE_FILLE = GROWTH_2026.holdings.mereFille
const MOIS_PAR_AN = 12 // conversion calendaire, pas une valeur légale

export interface EligibiliteMereFilleInput {
  /** Fraction de 1 (0.05 = 5 %) — convention alignée sur equity.ts / golden T16. */
  detentionPct: number
  dureeDetentionMois: number
}

/** Éligibilité au régime mère-fille : détention ≥ 5 % conservée ≥ 2 ans. */
export function eligibleMereFille(input: EligibiliteMereFilleInput): boolean {
  // APPROX : en droit, l'engagement de conservation de 2 ans suffit (l'exonération
  // s'applique dès la première distribution, sous condition résolutoire) — modélisé ici
  // comme une ancienneté de détention acquise. Voir LIMITES.md.
  return (
    input.detentionPct >= MERE_FILLE.detentionMin &&
    input.dureeDetentionMois >= MERE_FILLE.dureeDetentionMinAnnees * MOIS_PAR_AN
  )
}

export interface DividendeMereFilleInput {
  dividende: number
}

export interface DividendeMereFilleResultat {
  qpfc: number
  baseImposable: number
  isDu: number
}

/**
 * Dividende remonté d'une filiale éligible : exonéré d'IS chez la mère, sauf quote-part
 * de frais et charges (QPFC 5 %) réintégrée au résultat imposable — golden T14.
 */
export function dividendeMereFille(input: DividendeMereFilleInput): DividendeMereFilleResultat {
  const qpfc = Math.max(0, input.dividende) * MERE_FILLE.qpfc
  // APPROX : QPFC imposée au taux normal de l'IS quel que soit le statut PME de la mère
  // (l'imputation éventuelle au taux réduit n'est pas modélisée). Voir LIMITES.md.
  const isDu = qpfc * LEGAL_FR_2026.is.tauxNormal
  return { qpfc, baseImposable: qpfc, isDu }
}
