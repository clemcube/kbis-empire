// Annexe A15 — Retenues à la source conventionnelles sur les flux remontés des filiales
// étrangères vers la France (dividendes, intérêts, redevances) et crédit d'impôt
// conventionnel. Moteur pur (R5/R6) : aucune valeur en dur (R1) — les taux conventionnels
// par pays viennent de COUNTRIES_2026.

import { COUNTRIES_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'

export type TypeRevenuRapatrie = 'DIVIDENDES' | 'INTERETS' | 'REDEVANCES'

/** Taux de retenue à la source conventionnel du pays de la filiale, par type de revenu. */
export function tauxRetenueSource(pays: CodePays, typeRevenu: TypeRevenuRapatrie): number {
  const params = COUNTRIES_2026[pays]
  switch (typeRevenu) {
    case 'DIVIDENDES':
      return params.retenueSourceDividendesVersFR
    case 'INTERETS':
      return params.retenueSourceInteretsVersFR
    case 'REDEVANCES':
      return params.retenueSourceRedevancesVersFR
  }
}

export interface RetenueSourceInput {
  pays: CodePays
  typeRevenu: TypeRevenuRapatrie
  montantBrut: number
  /**
   * Impôt français dû sur ce même revenu (plafond du crédit conventionnel — règle du butoir),
   * calculé par l'appelant : QPFC × IS pour un dividende mère-fille, IS au taux normal pour
   * des intérêts/redevances…
   */
  impotFrancaisSurRevenu: number
}

export interface RetenueSourceResultat {
  taux: number
  retenue: number
  /** Montant encaissé en France après retenue à la source. */
  montantNetRecu: number
  /** Crédit d'impôt conventionnel imputable = min(retenue, impôt français sur ce revenu). */
  creditImpotConventionnel: number
  /** Fraction de la retenue définitivement perdue (butoir) — ni imputable ni restituable. */
  creditPerdu: number
}

/**
 * Retenue à la source sur un flux remonté d'une filiale étrangère : le pays de la source
 * prélève au taux conventionnel ; la France accorde un crédit d'impôt égal à la retenue,
 * plafonné à l'impôt français sur ce revenu (butoir) — l'excédent est perdu.
 * // APPROX — crédit conventionnel simplifié : butoir apprécié revenu par revenu sur un
 * montant d'impôt français fourni par l'appelant, sans report dans le temps ni panier par
 * pays ; un revenu exonéré en France (dividende mère-fille hors QPFC) laisse donc la retenue
 * quasi intégralement perdue, ce qui est le comportement réel. Voir LIMITES.md.
 */
export function retenueSource(input: RetenueSourceInput): RetenueSourceResultat {
  const taux = tauxRetenueSource(input.pays, input.typeRevenu)
  const brut = Math.max(0, input.montantBrut)
  const retenue = brut * taux
  const creditImpotConventionnel = Math.min(retenue, Math.max(0, input.impotFrancaisSurRevenu))
  return {
    taux,
    retenue,
    montantNetRecu: brut - retenue,
    creditImpotConventionnel,
    creditPerdu: retenue - creditImpotConventionnel,
  }
}
