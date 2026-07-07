// Annexe A2 — TVA : taux, franchise en base, régimes déclaratifs, facturation électronique.
// Moteur pur (R5) : aucune valeur légale en dur (R1), tout vient de LEGAL_FR_2026.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import type { CategorieFranchiseTVA, TauxTVA } from '../types'

export function tvaSurHT(montantHT: number, taux: TauxTVA): number {
  return montantHT * LEGAL_FR_2026.tva.taux[taux]
}

export function ttcDepuisHT(montantHT: number, taux: TauxTVA): number {
  return montantHT * (1 + LEGAL_FR_2026.tva.taux[taux])
}

export function htDepuisTTC(montantTTC: number, taux: TauxTVA): number {
  return montantTTC / (1 + LEGAL_FR_2026.tva.taux[taux])
}

export type BasculeTVA =
  | { type: 'IMMEDIATE'; date: string }
  | { type: 'JANVIER_N1' }
  | { type: 'JANVIER_N_PLUS_1' }

export interface EvalFranchiseTVAInput {
  categorie: CategorieFranchiseTVA
  caN1: number
  caCumuleCourant: number
  dateFranchissementMajore?: string
}

export interface EvalFranchiseTVAResultat {
  enFranchise: boolean
  bascule: BasculeTVA | null
  mentionFacture: string | null
}

export function evalFranchiseTVA(input: EvalFranchiseTVAInput): EvalFranchiseTVAResultat {
  const seuils = LEGAL_FR_2026.tva.franchise[input.categorie]

  if (input.dateFranchissementMajore !== undefined && input.caCumuleCourant > seuils.majore) {
    return {
      enFranchise: false,
      bascule: { type: 'IMMEDIATE', date: input.dateFranchissementMajore },
      mentionFacture: null,
    }
  }
  if (input.caN1 > seuils.base) {
    return { enFranchise: false, bascule: { type: 'JANVIER_N1' }, mentionFacture: null }
  }
  if (input.caCumuleCourant > seuils.base) {
    return {
      enFranchise: true,
      bascule: { type: 'JANVIER_N_PLUS_1' },
      mentionFacture: LEGAL_FR_2026.tva.mentionFranchise,
    }
  }
  return { enFranchise: true, bascule: null, mentionFacture: LEGAL_FR_2026.tva.mentionFranchise }
}

export interface RegimeTVAInput {
  caAnnuel: number
  categorie: CategorieFranchiseTVA
  tvaExigibleN1: number
}

export interface RegimeTVAResultat {
  regime: 'REEL_SIMPLIFIE' | 'REEL_NORMAL'
  periodicite?: 'MENSUELLE' | 'TRIMESTRIELLE'
  acomptes?: { mois: number; montant: number }[]
}

export function regimeTVA(input: RegimeTVAInput): RegimeTVAResultat {
  const { reelSimplifie, reelNormal } = LEGAL_FR_2026.tva

  if (
    input.caAnnuel <= reelSimplifie.plafondCA[input.categorie] &&
    input.tvaExigibleN1 < reelSimplifie.plafondTVAN1
  ) {
    return {
      regime: 'REEL_SIMPLIFIE',
      acomptes: reelSimplifie.acomptes.map((a) => ({
        mois: a.mois,
        montant: a.part * input.tvaExigibleN1,
      })),
    }
  }

  return {
    regime: 'REEL_NORMAL',
    periodicite:
      input.tvaExigibleN1 < reelNormal.seuilPeriodiciteTrimestrielle ? 'TRIMESTRIELLE' : 'MENSUELLE',
  }
}

export function amendeFacturationElectronique(nbFacturesNonConformes: number): number {
  const { amendeParFacture, plafondAmendeAnnuel } = LEGAL_FR_2026.tva.facturationElectronique
  return Math.min(nbFacturesNonConformes * amendeParFacture, plafondAmendeAnnuel)
}
