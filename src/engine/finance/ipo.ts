// P6 — Introduction en bourse (acte V) : éligibilité, décote d'introduction, flottant,
// produit net des coûts, dilution. Moteur pur (R5/R6) : aucune valeur en dur (R1) — seuils,
// bornes de décote et de coûts viennent de GROWTH_2026.financement.ipo. La dilution réutilise
// les conventions de equity.ts (pct en fraction de 1, Σ pct = 1 après opération).

import { GROWTH_2026 } from '../../data/growth2026'
import { DILUTION_IPO_MAX, leveeDeFonds } from './equity'
import type { CapTable } from './equity'

const IPO = GROWTH_2026.financement.ipo

// DESIGN — nom de la part de marché créée à l'introduction dans la cap table (exporté :
// l'intégrateur P6 identifie le flottant pour l'OPA hostile et l'affichage).
export const NOM_PART_FLOTTANT = 'Marché (flottant)'
const NOM_FLOTTANT = NOM_PART_FLOTTANT

export type MarcheCotation = 'EURONEXT' | 'EURONEXT_GROWTH'

export type MotifIneligibiliteIPO = 'MONTANT_INSUFFISANT' | 'HISTORIQUE_COMPTES_INSUFFISANT'

export interface EligibiliteIPOInput {
  /** Montant d'augmentation de capital visé (produit brut). */
  montantVise: number
  /** Nombre d'exercices de comptes certifiés (CAC) présentables à l'AMF. */
  anneesComptesCertifies: number
}

/**
 * Éligibilité à l'introduction : montant au moins égal au ticket minimal IPO et historique
 * de comptes certifiés suffisant (les deux seuils viennent de GROWTH_2026.financement.ipo).
 */
export function eligibleIPO(input: EligibiliteIPOInput): {
  eligible: boolean
  motifs: MotifIneligibiliteIPO[]
} {
  const motifs: MotifIneligibiliteIPO[] = []
  if (input.montantVise < IPO.montantMin) motifs.push('MONTANT_INSUFFISANT')
  if (input.anneesComptesCertifies < IPO.anneesComptesCertifiesMin) {
    motifs.push('HISTORIQUE_COMPTES_INSUFFISANT')
  }
  return { eligible: motifs.length === 0, motifs }
}

export interface StructurerIPOInput {
  capTable: CapTable
  /** Juste valeur pré-money estimée (avant décote d'introduction). */
  valorisationPreIPO: number
  /** Produit brut de l'augmentation de capital (actions nouvelles vendues au marché). */
  montantLeve: number
  /** Décote d'introduction — clampée aux bornes GROWTH_2026 ; défaut : milieu de fourchette. */
  decote?: number
  /** Coûts d'introduction en fraction du montant levé — clampés ; défaut : milieu de fourchette. */
  coutsPct?: number
  /** Compartiment de cotation — défaut : EURONEXT (flottant minimal en % de la donnée). */
  marche?: MarcheCotation
}

export interface StructurerIPOResultat {
  capTable: CapTable
  /** Fraction du capital post-IPO détenue par le marché (actions nouvelles). */
  flottantPct: number
  decoteAppliquee: number
  /** Pré-money d'introduction = juste valeur × (1 − décote). */
  valorisationIntroduction: number
  postMoney: number
  produitBrut: number
  couts: number
  produitNet: number
  /** Flottant conforme au minimum du compartiment (en %, ou en valeur sur Growth). */
  flottantConforme: boolean
}

/** Décote d'introduction effective : clampée aux bornes GROWTH_2026, défaut milieu de fourchette. */
function decoteEffective(decote?: number): number {
  const [decoteMin, decoteMax] = IPO.decoteIntroduction
  return Math.min(Math.max(decote ?? (decoteMin + decoteMax) / 2, decoteMin), decoteMax)
}

/**
 * Profondeur de marché de l'introduction (borne R2 du moteur) : montant maximal plaçable pour
 * que le flottant — actions nouvelles uniquement, en primaire pur — reste sous la dilution IPO
 * maximale de design (DILUTION_IPO_MAX, equity.ts : le fondateur ne cède jamais la majorité à
 * l'introduction). flottant = m / (valoIntro + m) ≤ d ⇔ m ≤ valoIntro × d / (1 − d).
 * Mêmes conventions de décote que structurerIPO.
 */
export function montantLeveMaxIPO(input: { valorisationPreIPO: number; decote?: number }): number {
  const valorisationIntroduction =
    Math.max(0, input.valorisationPreIPO) * (1 - decoteEffective(input.decote))
  return (valorisationIntroduction * DILUTION_IPO_MAX) / (1 - DILUTION_IPO_MAX)
}

/**
 * Structure l'introduction en bourse : la juste valeur pré-money subit la décote
 * d'introduction (l'IPO se vend sous sa valeur pour garantir le placement), puis
 * l'augmentation de capital dilue toutes les parts existantes via leveeDeFonds
 * (Σ pct = 1 conservée). Le produit net décaisse les coûts d'introduction ; le coût annuel
 * de cotation (fourchette de la donnée) relève du lot d'intégration.
 * // APPROX — augmentation de capital primaire uniquement : pas de cession secondaire par les
 * actionnaires existants, le flottant est exactement la part des actions nouvelles ; la
 * décote s'applique à la pré-money entière. Voir LIMITES.md.
 */
export function structurerIPO(input: StructurerIPOInput): StructurerIPOResultat {
  const decoteAppliquee = decoteEffective(input.decote)
  const valorisationIntroduction = Math.max(0, input.valorisationPreIPO) * (1 - decoteAppliquee)

  const levee = leveeDeFonds({
    capTable: input.capTable,
    montant: input.montantLeve,
    preMoney: valorisationIntroduction,
    nomInvestisseur: NOM_FLOTTANT,
  })
  const flottantPct = levee.pctNouveauxInvestisseurs

  const [coutsPctMin, coutsPctMax] = IPO.coutsPctMontant
  const coutsPct = Math.min(
    Math.max(input.coutsPct ?? (coutsPctMin + coutsPctMax) / 2, coutsPctMin),
    coutsPctMax,
  )
  const couts = input.montantLeve * coutsPct

  const marche = input.marche ?? 'EURONEXT'
  const flottantConforme =
    marche === 'EURONEXT'
      ? flottantPct >= IPO.flottantMinPctEuronext
      : flottantPct * levee.postMoney >= IPO.flottantMinEuronextGrowth

  return {
    capTable: levee.capTable,
    flottantPct,
    decoteAppliquee,
    valorisationIntroduction,
    postMoney: levee.postMoney,
    produitBrut: input.montantLeve,
    couts,
    produitNet: input.montantLeve - couts,
    flottantConforme,
  }
}
