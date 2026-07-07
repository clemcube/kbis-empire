// Annexe A3 — Impôt sur le revenu : barème progressif, quotient familial, décote (France, 2026).
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const IR = LEGAL_FR_2026.ir

export interface IrBaremeInput {
  revenuImposable: number
  parts: number
}

export interface IrBaremeResultat {
  impot: number
  tauxMarginal: number
  decote: number
}

function baremeSurQuotient(quotient: number): { impotParPart: number; tauxMarginal: number } {
  let impotParPart = 0
  let tauxMarginal = 0
  let seuilPrecedent = 0
  for (const tranche of IR.bareme) {
    if (quotient <= seuilPrecedent) break
    impotParPart += (Math.min(quotient, tranche.jusqua) - seuilPrecedent) * tranche.taux
    tauxMarginal = tranche.taux
    seuilPrecedent = tranche.jusqua
  }
  return { impotParPart, tauxMarginal }
}

export function irBareme({ revenuImposable, parts }: IrBaremeInput): IrBaremeResultat {
  if (revenuImposable <= 0) return { impot: 0, tauxMarginal: 0, decote: 0 }
  const quotient = revenuImposable / parts
  const { impotParPart, tauxMarginal } = baremeSurQuotient(quotient)
  const impotBrut = impotParPart * parts
  const forfait = parts >= 2 ? IR.decote.forfaitCouple : IR.decote.forfaitSeul
  const decote = Math.max(0, forfait - IR.decote.taux * impotBrut)
  const impot = Math.max(0, impotBrut - decote)
  return { impot, tauxMarginal, decote }
}

export function tmiPour(revenuImposable: number, parts: number): number {
  return irBareme({ revenuImposable, parts }).tauxMarginal
}
