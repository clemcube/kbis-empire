// Annexe A15 — TVA intracommunautaire : autoliquidation des acquisitions, guichet unique OSS,
// état récapitulatif (EMEBI), numéro de TVA intracom.
// Moteur pur (R5/R6) : aucune valeur légale en dur (R1), tout vient de COUNTRIES_2026 / INTL_2026.

import { COUNTRIES_2026, INTL_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'

/** Ordre canonique des pays (clés de COUNTRIES_2026) — itération déterministe (R6). */
const CODES_PAYS = Object.keys(COUNTRIES_2026) as CodePays[]

/** Pays de destination intracommunautaire vu depuis la France : membre UE hors FR. */
function estIntracomDepuisFR(pays: CodePays): boolean {
  return pays !== 'FR' && COUNTRIES_2026[pays].ue
}

// ---------------------------------------------------------------------------
// 1. Autoliquidation des acquisitions intracommunautaires (art. 256 bis CGI)
// ---------------------------------------------------------------------------

export interface AutoliquidationAcquisitionInput {
  montantHT: number
  /** Taux de TVA français applicable au bien acquis — fourni par l'appelant (LEGAL_FR_2026.tva.taux). */
  tauxTVAFrancais: number
  droitADeductionPlein: boolean
}

export interface AutoliquidationAcquisitionResultat {
  tvaCollectee: number
  tvaDeductible: number
  tvaNette: number
}

/**
 * Acquisition intracom : l'acquéreur français autoliquide — il collecte ET déduit la TVA
 * française sur la même déclaration. À plein droit à déduction, l'opération est neutre
 * en trésorerie (nette = 0).
 */
export function autoliquidationAcquisition(
  input: AutoliquidationAcquisitionInput,
): AutoliquidationAcquisitionResultat {
  const tvaCollectee = input.montantHT * input.tauxTVAFrancais
  // APPROX : droit à déduction binaire (plein ou nul) — le coefficient de déduction partiel
  // (assujettis mixtes, art. 271 CGI) n'est pas modélisé. Voir LIMITES.md.
  const tvaDeductible = input.droitADeductionPlein ? tvaCollectee : 0
  return { tvaCollectee, tvaDeductible, tvaNette: tvaCollectee - tvaDeductible }
}

// ---------------------------------------------------------------------------
// 2. Guichet unique OSS — ventes à distance B2C intra-UE
// ---------------------------------------------------------------------------

export interface OSSTVADueInput {
  ventesB2CParPays: Partial<Record<CodePays, number>>
}

export interface OSSTVADueResultat {
  assujettiOSS: boolean
  totalVentesB2CUE: number
  tvaParPays: Partial<Record<CodePays, number>>
  /** Sous le seuil : la TVA française reste applicable sur les ventes à distance. */
  tvaFrancaiseSinon: boolean
}

/**
 * Ventes à distance B2C intra-UE : au-delà du seuil global (INTL_2026), la TVA du pays de
 * destination est due via le guichet unique OSS ; en deçà (comparaison stricte >), TVA
 * française. Les ventes FR (domestiques) et hors UE (exports) sont hors champ.
 */
export function ossTVADue(input: OSSTVADueInput): OSSTVADueResultat {
  let totalVentesB2CUE = 0
  for (const pays of CODES_PAYS) {
    if (!estIntracomDepuisFR(pays)) continue
    totalVentesB2CUE += input.ventesB2CParPays[pays] ?? 0
  }

  const assujettiOSS = totalVentesB2CUE > INTL_2026.tvaIntracom.oss.seuilVentesB2CUE
  const tvaParPays: Partial<Record<CodePays, number>> = {}
  if (assujettiOSS) {
    for (const pays of CODES_PAYS) {
      if (!estIntracomDepuisFR(pays)) continue
      const ventes = input.ventesB2CParPays[pays] ?? 0
      if (ventes <= 0) continue
      // APPROX : taux STANDARD du pays de destination — les taux réduits locaux ne sont pas
      // modélisés (COUNTRIES_2026 ne porte qu'un taux par pays). Voir LIMITES.md.
      tvaParPays[pays] = ventes * (COUNTRIES_2026[pays].tvaStandard ?? 0)
    }
  }

  return { assujettiOSS, totalVentesB2CUE, tvaParPays, tvaFrancaiseSinon: !assujettiOSS }
}

// ---------------------------------------------------------------------------
// 3. État récapitulatif / EMEBI — livraisons intracom B2B (exonérées, autoliquidées par le client)
// ---------------------------------------------------------------------------

export interface EtatRecapitulatifInput {
  ventesB2BParPays: Partial<Record<CodePays, number>>
}

export interface LigneEtatRecapitulatif {
  pays: CodePays
  montant: number
}

export interface EtatRecapitulatifResultat {
  lignes: LigneEtatRecapitulatif[]
  obligatoire: boolean
}

/**
 * Toute livraison intracom B2B (exonérée en France, autoliquidée par le client) doit figurer
 * sur l'état récapitulatif dès le premier euro — pas de seuil fiscal. Les exports hors UE
 * n'y figurent pas.
 */
export function etatRecapitulatif(input: EtatRecapitulatifInput): EtatRecapitulatifResultat {
  const lignes: LigneEtatRecapitulatif[] = []
  for (const pays of CODES_PAYS) {
    if (!estIntracomDepuisFR(pays)) continue
    const montant = input.ventesB2BParPays[pays] ?? 0
    if (montant > 0) lignes.push({ pays, montant })
  }
  return { lignes, obligatoire: lignes.length > 0 }
}

// ---------------------------------------------------------------------------
// 4. Numéro de TVA intracommunautaire
// ---------------------------------------------------------------------------

export interface NumeroTVAIntracomRequisInput {
  acquisitionsAnnuelles: number
  ventesUE: number
}

/**
 * Numéro de TVA intracom requis dès la première vente intra-UE (il figure sur la facture et
 * l'état récapitulatif), ou quand les acquisitions intracom annuelles dépassent le seuil.
 */
export function numeroTVAIntracomRequis(input: NumeroTVAIntracomRequisInput): boolean {
  // APPROX : le seuil légal des acquisitions intracom (art. 256 bis CGI) est mutualisé avec
  // le seuil OSS de INTL_2026 (même montant en 2026) — countries2026.ts est en lecture seule
  // pour ce module et ne porte pas de paramètre dédié. Voir LIMITES.md.
  const seuilAcquisitions = INTL_2026.tvaIntracom.oss.seuilVentesB2CUE
  return input.ventesUE > 0 || input.acquisitionsAnnuelles > seuilAcquisitions
}
