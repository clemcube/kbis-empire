// Annexe A3 — Impôt sur les sociétés (France, 2026).
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const IS = LEGAL_FR_2026.is

export interface CalcISInput {
  benefice: number
  pmeEligible: boolean
}

export interface CalcISResultat {
  impot: number
  partTauxReduit: number
  partTauxNormal: number
}

export function calcIS({ benefice, pmeEligible }: CalcISInput): CalcISResultat {
  if (benefice <= 0) return { impot: 0, partTauxReduit: 0, partTauxNormal: 0 }
  const assietteTauxReduit = pmeEligible ? Math.min(benefice, IS.plafondTauxReduit) : 0
  const partTauxReduit = assietteTauxReduit * IS.tauxReduit
  const partTauxNormal = (benefice - assietteTauxReduit) * IS.tauxNormal
  return { impot: partTauxReduit + partTauxNormal, partTauxReduit, partTauxNormal }
}

export interface EligibiliteTauxReduitInput {
  ca: number
  capitalEntierementLibere: boolean
  detentionPersonnesPhysiques: number
}

export function eligibleTauxReduitIS({
  ca,
  capitalEntierementLibere,
  detentionPersonnesPhysiques,
}: EligibiliteTauxReduitInput): boolean {
  const conditions = IS.conditionsTauxReduit
  return (
    ca <= conditions.caMax &&
    capitalEntierementLibere === conditions.capitalEntierementLibere &&
    detentionPersonnesPhysiques >= conditions.detentionPersonnesPhysiquesMin
  )
}

export interface AcompteIS {
  date: string
  montant: number
}

export function acomptesIS(isN1: number): AcompteIS[] {
  if (isN1 < IS.acomptes.dispenseSeuilISN1) return []
  const montant = isN1 / IS.acomptes.dates.length
  return IS.acomptes.dates.map((date) => ({ date, montant }))
}
