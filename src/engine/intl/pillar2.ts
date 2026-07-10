// Annexe A15 — Pilier 2 OCDE / directive (UE) 2022/2523 : impôt minimum mondial de 15 %
// (règles GloBE). Moteur pur (R5/R6) : aucune valeur légale en dur (R1) — seuil de CA
// consolidé, TEI minimum et taux d'exclusion de substance viennent de INTL_2026.pilier2.

import { COUNTRIES_2026, INTL_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'

const PILIER2 = INTL_2026.pilier2

/** Ordre canonique des pays (clés de COUNTRIES_2026) — itération déterministe (R6). */
const CODES_PAYS = Object.keys(COUNTRIES_2026) as CodePays[]

/**
 * Groupe dans le champ du Pilier 2 : CA consolidé au seuil (750 M€ — donnée).
 * // APPROX — en droit, le seuil s'apprécie sur 2 des 4 exercices précédents ; modélisé sur
 * le seul exercice courant (comparaison large ≥). Voir LIMITES.md.
 */
export function assujettiPilier2(caConsolideAnnuel: number): boolean {
  return caConsolideAnnuel >= PILIER2.seuilCAConsolide
}

export interface SubstanceJuridiction {
  /** Masse salariale annuelle des salariés de la juridiction (base de l'exclusion). */
  masseSalariale: number
  /** Valeur nette comptable des actifs corporels localisés dans la juridiction. */
  actifsCorporels: number
}

export interface TopUpJuridictionInput {
  profitAvantImpot: number
  /** Impôts couverts de la juridiction (IS payé/dû sur ce profit). */
  impotsCouverts: number
  substance?: SubstanceJuridiction
}

export interface TopUpJuridictionResultat {
  /** Taux effectif d'imposition = impôts couverts / profit (+∞ si profit ≤ 0 : rien à taxer). */
  tei: number
  exclusionSubstance: number
  profitExcedentaire: number
  /** max(0, TEI minimum − TEI) — non plafonné si les impôts couverts sont négatifs. */
  tauxTopUp: number
  topUp: number
}

/**
 * Impôt complémentaire (top-up) d'une juridiction — golden T20 :
 * top-up = max(0, 15 % − TEI) × profit excédentaire, où le profit excédentaire est le profit
 * diminué de l'exclusion fondée sur la substance (% masse salariale + % actifs corporels).
 * // APPROX — exclusion de substance simplifiée : deux taux forfaitaires de INTL_2026 sur des
 * agrégats fournis par l'appelant ; les retraitements GloBE du résultat (impôts différés,
 * crédits d'impôt qualifiés, élections) ne sont pas modélisés. Voir LIMITES.md.
 * DESIGN — profit ⩽ 0 : TEI = +∞ et top-up nul (une juridiction déficitaire n'est jamais
 * sous-imposée au sens du modèle).
 */
export function topUpJuridiction(input: TopUpJuridictionInput): TopUpJuridictionResultat {
  const profit = input.profitAvantImpot
  if (profit <= 0) {
    return {
      tei: Number.POSITIVE_INFINITY,
      exclusionSubstance: 0,
      profitExcedentaire: 0,
      tauxTopUp: 0,
      topUp: 0,
    }
  }
  const tei = input.impotsCouverts / profit
  const exclusionSubstance = input.substance
    ? PILIER2.exclusionSubstance.pctMasseSalariale * Math.max(0, input.substance.masseSalariale) +
      PILIER2.exclusionSubstance.pctActifsCorporels * Math.max(0, input.substance.actifsCorporels)
    : 0
  const profitExcedentaire = Math.max(0, profit - exclusionSubstance)
  const tauxTopUp = Math.max(0, PILIER2.teiMinimum - tei)
  return { tei, exclusionSubstance, profitExcedentaire, tauxTopUp, topUp: tauxTopUp * profitExcedentaire }
}

export interface TopUpGroupeInput {
  caConsolideAnnuel: number
  entites: {
    pays: CodePays
    profitAvantImpot: number
    impotsCouverts: number
    substance?: SubstanceJuridiction
  }[]
}

export interface TopUpGroupeResultat {
  assujetti: boolean
  topUpTotal: number
  parJuridiction: { pays: CodePays; resultat: TopUpJuridictionResultat }[]
}

/**
 * Top-up du groupe : les entités sont d'abord AGRÉGÉES par juridiction (le TEI GloBE
 * s'apprécie par pays, profits et impôts couverts sommés, substances additionnées), puis le
 * top-up est calculé juridiction par juridiction (ordre canonique des pays, R6).
 * Groupe sous le seuil de CA consolidé → hors champ, top-up nul, aucune juridiction listée.
 */
export function topUpGroupe(input: TopUpGroupeInput): TopUpGroupeResultat {
  if (!assujettiPilier2(input.caConsolideAnnuel)) {
    return { assujetti: false, topUpTotal: 0, parJuridiction: [] }
  }
  const parJuridiction: { pays: CodePays; resultat: TopUpJuridictionResultat }[] = []
  let topUpTotal = 0
  for (const pays of CODES_PAYS) {
    const entites = input.entites.filter((e) => e.pays === pays)
    if (entites.length === 0) continue
    let profitAvantImpot = 0
    let impotsCouverts = 0
    let masseSalariale = 0
    let actifsCorporels = 0
    let avecSubstance = false
    for (const e of entites) {
      profitAvantImpot += e.profitAvantImpot
      impotsCouverts += e.impotsCouverts
      if (e.substance) {
        avecSubstance = true
        masseSalariale += e.substance.masseSalariale
        actifsCorporels += e.substance.actifsCorporels
      }
    }
    const resultat = topUpJuridiction({
      profitAvantImpot,
      impotsCouverts,
      substance: avecSubstance ? { masseSalariale, actifsCorporels } : undefined,
    })
    parJuridiction.push({ pays, resultat })
    topUpTotal += resultat.topUp
  }
  return { assujetti: true, topUpTotal, parJuridiction }
}
