// P5 — LBO (acte IV) : structuration de la dette senior, amortissement par annuités
// constantes, covenant dette nette / EBITDA, bris de covenant. Moteur pur (R5/R6) : aucune
// mutation d'entrée, aucun aléa, état 100 % sérialisable. Les paramètres de marché encadrés
// (bornes de levier, seuil de covenant) viennent de GROWTH_2026.lbo (R1) ; les constantes
// locales ci-dessous sont du DESIGN pur.

import { GROWTH_2026 } from '../../data/growth2026'

// DESIGN — coût d'un waiver de covenant, en fraction de la dette restante : 0,5 % quand le
// ratio affleure le seuil, 1 % quand il le dépasse de 50 % ou plus (interpolation linéaire).
const WAIVER_COUT_PCT_MIN = 0.005
const WAIVER_COUT_PCT_MAX = 0.01
const WAIVER_DEPASSEMENT_RELATIF_PLEIN = 0.5

export interface LigneAmortissementLBO {
  annee: number
  interets: number
  principal: number
  detteRestante: number
}

/**
 * Structure un LBO : dette senior = EBITDA cible × levier (levier clampé aux bornes de marché
 * GROWTH_2026.lbo.levierEbitda), remboursée par annuités constantes
 * A = D × r / (1 − (1 + r)^−n) sur la durée demandée.
 * // APPROX — la mensualité est l'annuité / 12 (pas de capitalisation mensuelle : le
 * turnResolver décaisse au mois, le tableau d'amortissement reste annuel).
 */
export function structurerLBO(input: {
  ebitdaCible: number
  levier: number
  tauxAnnuel: number
  dureeAnnees: number
}): {
  detteSenior: number
  annuiteAnnuelle: number
  mensualite: number
  tableauAnnuel: LigneAmortissementLBO[]
} {
  const [levierMin, levierMax] = GROWTH_2026.lbo.levierEbitda
  const levier = Math.min(Math.max(input.levier, levierMin), levierMax)
  const detteSenior = input.ebitdaCible * levier
  const facteurAnnuite =
    input.tauxAnnuel > 0
      ? input.tauxAnnuel / (1 - (1 + input.tauxAnnuel) ** -input.dureeAnnees)
      : 1 / input.dureeAnnees
  const annuiteAnnuelle = detteSenior * facteurAnnuite
  const tableauAnnuel: LigneAmortissementLBO[] = []
  let detteRestante = detteSenior
  for (let annee = 1; annee <= input.dureeAnnees; annee++) {
    const interets = detteRestante * input.tauxAnnuel
    const principal = annuiteAnnuelle - interets
    detteRestante -= principal
    tableauAnnuel.push({ annee, interets, principal, detteRestante })
  }
  return { detteSenior, annuiteAnnuelle, mensualite: annuiteAnnuelle / 12, tableauAnnuel }
}

/**
 * Covenant bancaire dette nette / EBITDA, vérifié à chaque clôture. Le seuil vient de
 * GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax ; respecté tant que ratio ≤ seuil.
 * DESIGN — cas dégénérés, mêmes conventions que `ratioDetteNetteEbitda` (consolidation.ts) :
 * dette nette ≤ 0 (trésorerie nette de dette) → ratio 0, rien à couvrir ; EBITDA ≤ 0 avec
 * dette nette positive → +∞ (bris certain).
 */
export function verifierCovenant(input: { detteNette: number; ebitdaAnnuel: number }): {
  ratio: number
  respecte: boolean
  seuil: number
} {
  const seuil = GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax
  const ratio =
    input.detteNette <= 0
      ? 0
      : input.ebitdaAnnuel > 0
        ? input.detteNette / input.ebitdaAnnuel
        : Number.POSITIVE_INFINITY
  return { ratio, respecte: ratio <= seuil, seuil }
}

/**
 * Bris de covenant : deux issues — négocier un waiver payant auprès du pool bancaire
 * (coût en fraction de la dette restante, croissant avec la gravité du dépassement,
 * bornes WAIVER_COUT_PCT_MIN/MAX — DESIGN) ou céder le contrôle au fonds.
 * Ratio dans les clous → aucune option (pas de bris).
 */
export function brisDeCovenant(input: { ratio: number; seuil: number }): {
  options: ({ type: 'WAIVER'; coutPct: number } | { type: 'PERTE_CONTROLE' })[]
} {
  if (input.ratio <= input.seuil) return { options: [] }
  const gravite = Math.min(
    (input.ratio - input.seuil) / (input.seuil * WAIVER_DEPASSEMENT_RELATIF_PLEIN),
    1,
  )
  const coutPct = WAIVER_COUT_PCT_MIN + gravite * (WAIVER_COUT_PCT_MAX - WAIVER_COUT_PCT_MIN)
  return { options: [{ type: 'WAIVER', coutPct }, { type: 'PERTE_CONTROLE' }] }
}
