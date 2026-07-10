// Annexe A15 — Change (acte V) : conversion des flux en devises, écarts de conversion,
// couverture forward, exposition nette. Moteur pur (R5/R6) : aucune valeur en dur (R1) —
// cours de départ et bornes de coût de couverture viennent de FX_2026 / COUNTRIES_2026.
// Convention de cotation : cours = EUR/devise (1 € = `cours` unités de devise), alignée sur
// FX_2026.coursDepart — un montant en devise vaut donc montant / cours en euros.

import { COUNTRIES_2026, FX_2026 } from '../../data/countries2026'
import type { CodeDevise, CodePays } from '../../data/countries2026'

const MOIS_PAR_AN = 12 // conversion calendaire, pas une valeur légale

/** Ordre canonique des devises (clés de FX_2026.coursDepart) — itération déterministe (R6). */
const CODES_DEVISES = Object.keys(FX_2026.coursDepart) as CodeDevise[]

/** Devise de facturation d'un pays (COUNTRIES_2026). */
export function devisePays(pays: CodePays): CodeDevise {
  return COUNTRIES_2026[pays].devise
}

/** Cours de départ EUR/devise (FX_2026) — point d'ancrage des scénarios de change. */
export function coursDepart(devise: CodeDevise): number {
  return FX_2026.coursDepart[devise]
}

/** Contre-valeur en euros d'un montant en devise au cours EUR/devise donné. */
export function versEuros(montantDevise: number, cours: number): number {
  return montantDevise / cours
}

/** Montant en devise équivalent à un montant en euros au cours EUR/devise donné. */
export function depuisEuros(montantEuros: number, cours: number): number {
  return montantEuros * cours
}

export interface ResultatChangeInput {
  montantDevise: number
  /** Cours EUR/devise à la naissance du flux (facturation). */
  coursInitial: number
  /** Cours EUR/devise à l'encaissement / à la clôture. */
  coursCloture: number
  /**
   * Couverture forward optionnelle : le cours initial est verrouillé, moyennant un coût
   * annuel en fraction du notionnel (clampé aux bornes FX_2026.couvertureForward).
   */
  couverture?: { coutAnnuelPct: number; dureeMois?: number }
}

export interface ResultatChangeResultat {
  valeurInitialeEUR: number
  valeurClotureEUR: number
  ecartConversion: number
  coutCouverture: number
  /** Écart de conversion net du coût de couverture — l'effet trésorerie total du change. */
  resultatNet: number
}

/**
 * Résultat de change d'un flux en devise — golden T21.
 * Sans couverture : écart de conversion = montant/coursClôture − montant/coursInitial
 * (une devise qui s'apprécie face à l'euro — cours qui baisse — produit un gain).
 * Avec forward : le cours initial est verrouillé → écart nul, moins le coût de couverture
 * (coût annuel × durée/12 × notionnel en euros au cours initial).
 * // APPROX — forward parfait : 100 % du notionnel couvert exactement au cours initial
 * (pas de points de terme ni de déport/report) ; le coût paramétré porte tout le prix de la
 * couverture. Voir LIMITES.md.
 */
export function resultatChange(input: ResultatChangeInput): ResultatChangeResultat {
  const valeurInitialeEUR = versEuros(input.montantDevise, input.coursInitial)
  if (!input.couverture) {
    const valeurClotureEUR = versEuros(input.montantDevise, input.coursCloture)
    const ecartConversion = valeurClotureEUR - valeurInitialeEUR
    return { valeurInitialeEUR, valeurClotureEUR, ecartConversion, coutCouverture: 0, resultatNet: ecartConversion }
  }
  const { coutAnnuelMin, coutAnnuelMax } = FX_2026.couvertureForward
  const coutAnnuelPct = Math.min(Math.max(input.couverture.coutAnnuelPct, coutAnnuelMin), coutAnnuelMax)
  const dureeMois = input.couverture.dureeMois ?? MOIS_PAR_AN
  const coutCouverture = Math.abs(valeurInitialeEUR) * coutAnnuelPct * (dureeMois / MOIS_PAR_AN)
  return {
    valeurInitialeEUR,
    valeurClotureEUR: valeurInitialeEUR,
    ecartConversion: 0,
    coutCouverture,
    resultatNet: -coutCouverture,
  }
}

export interface ExpositionNetteInput {
  /** Flux nets par devise (positif = créance/encaissement attendu, négatif = dette/décaissement). */
  fluxParDevise: Partial<Record<CodeDevise, number>>
  /** Cours EUR/devise à utiliser — défaut : FX_2026.coursDepart. */
  cours?: Partial<Record<CodeDevise, number>>
}

export interface ExpositionDevise {
  devise: CodeDevise
  montantDevise: number
  contreValeurEUR: number
}

export interface ExpositionNetteResultat {
  parDevise: ExpositionDevise[]
  /** Σ des |contre-valeurs| hors EUR — les positions de devises différentes ne se compensent pas. */
  expositionTotaleEUR: number
}

/**
 * Exposition nette au risque de change : les flux d'une même devise se compensent (le net est
 * fourni par l'appelant), les devises entre elles jamais. L'euro est hors exposition par
 * construction. Itération dans l'ordre canonique des devises (R6).
 */
export function expositionNette(input: ExpositionNetteInput): ExpositionNetteResultat {
  const parDevise: ExpositionDevise[] = []
  let expositionTotaleEUR = 0
  for (const devise of CODES_DEVISES) {
    if (devise === 'EUR') continue
    const montantDevise = input.fluxParDevise[devise] ?? 0
    if (montantDevise === 0) continue
    const cours = input.cours?.[devise] ?? FX_2026.coursDepart[devise]
    const contreValeurEUR = versEuros(montantDevise, cours)
    parDevise.push({ devise, montantDevise, contreValeurEUR })
    expositionTotaleEUR += Math.abs(contreValeurEUR)
  }
  return { parDevise, expositionTotaleEUR }
}
