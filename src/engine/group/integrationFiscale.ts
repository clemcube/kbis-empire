// Annexe A13 — Intégration fiscale (art. 223 A et suivants CGI), France 2026.
// Moteur pur (R5/R6) : aucune valeur légale en dur (R1) — tout vient de
// GROWTH_2026.holdings.integrationFiscale ; l'IS de groupe passe par calcIS (A3).

import { GROWTH_2026 } from '../../data/growth2026'
import { calcIS } from '../fiscal/is'

const INTEGRATION = GROWTH_2026.holdings.integrationFiscale

export interface EligibiliteIntegrationInput {
  /** Fraction de 1 (0.95 = 95 %) — convention alignée sur equity.ts / golden T16. */
  detentionPct: number
}

/** Éligibilité à l'intégration fiscale : détention ≥ 95 % du capital de la filiale. */
export function eligibleIntegration(input: EligibiliteIntegrationInput): boolean {
  // APPROX : la détention directe/indirecte, la condition d'exercices coïncidents et
  // l'accord de la filiale ne sont pas modélisés — seuil de détention seul. Voir LIMITES.md.
  return input.detentionPct >= INTEGRATION.detentionMin
}

export interface DividendeIntragroupeInput {
  dividende: number
}

export interface DividendeIntragroupeResultat {
  qpfc: number
  baseImposable: number
}

/**
 * Dividende intragroupe dans l'intégration : neutralisé sauf quote-part de frais et
 * charges de 1 % réintégrée au résultat d'ensemble — golden T15.
 */
export function dividendeIntragroupeIntegre(
  input: DividendeIntragroupeInput,
): DividendeIntragroupeResultat {
  const qpfc = Math.max(0, input.dividende) * INTEGRATION.qpfcDividendesIntragroupe
  return { qpfc, baseImposable: qpfc }
}

export interface ResultatEnsembleInput {
  resultats: { societeId: string; resultatFiscal: number }[]
  /** Éligibilité du GROUPE au taux réduit PME — appréciée par l'appelant (eligibleTauxReduitIS). */
  pmeEligible: boolean
}

export interface ResultatEnsembleResultat {
  resultatEnsemble: number
  /** Fraction des déficits effectivement imputée sur les profits des autres sociétés. */
  deficitsImputes: number
  isGroupe: number
}

/**
 * Résultat d'ensemble : somme algébrique des résultats fiscaux des sociétés intégrées —
 * les déficits des unes s'imputent immédiatement sur les bénéfices des autres.
 * La société mère est seule redevable de l'IS du groupe.
 */
export function resultatEnsemble(input: ResultatEnsembleInput): ResultatEnsembleResultat {
  let profits = 0
  let deficits = 0
  for (const r of input.resultats) {
    if (r.resultatFiscal >= 0) profits += r.resultatFiscal
    else deficits += -r.resultatFiscal
  }
  const ensemble = profits - deficits
  const deficitsImputes = Math.min(deficits, profits)
  // APPROX : les retraitements de consolidation fiscale (neutralisation des abandons de
  // créances, subventions intragroupes, plus-values de cessions internes, amendement
  // Charasse) ne sont pas modélisés — somme algébrique pure. Le déficit d'ensemble
  // résiduel (report en avant du groupe) est porté par l'intégrateur. Voir LIMITES.md.
  const isGroupe = calcIS({ benefice: ensemble, pmeEligible: input.pmeEligible }).impot
  return { resultatEnsemble: ensemble, deficitsImputes, isGroupe }
}

export interface OptionIntegrationInput {
  anneeOption: number
  anneeCourante: number
}

export interface OptionIntegrationResultat {
  active: boolean
  anneesRestantes: number
}

/** Option pour l'intégration fiscale : engagement de 5 exercices (l'année d'option compte). */
export function optionIntegration(input: OptionIntegrationInput): OptionIntegrationResultat {
  const anneesEcoulees = input.anneeCourante - input.anneeOption
  // APPROX : en droit, l'option se renouvelle par tacite reconduction par périodes de
  // 5 exercices — modélisée ici comme expirant au terme (le joueur doit la renouveler
  // explicitement). Avant l'année d'option, l'option n'est pas active. Voir LIMITES.md.
  const active = anneesEcoulees >= 0 && anneesEcoulees < INTEGRATION.dureeOptionAnnees
  const anneesRestantes = active ? INTEGRATION.dureeOptionAnnees - anneesEcoulees : 0
  return { active, anneesRestantes }
}
