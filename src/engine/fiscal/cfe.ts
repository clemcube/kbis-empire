// Annexe A3 — CFE : exonérations, réduction première année d'imposition, base communale.
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const cfe = LEGAL_FR_2026.cfe

export function calcCFE(input: {
  annee: number
  anneeCreation: number
  ca: number
  baseCommunale: number
}): { montant: number; exoneration: 'ANNEE_CREATION' | 'CA_FAIBLE' | null; reductionPremiereAnnee: boolean } {
  if (cfe.exonereeAnneeCreation && input.annee === input.anneeCreation) {
    return { montant: 0, exoneration: 'ANNEE_CREATION', reductionPremiereAnnee: false }
  }
  if (input.ca <= cfe.exonerationSeuilCA) {
    return { montant: 0, exoneration: 'CA_FAIBLE', reductionPremiereAnnee: false }
  }
  if (input.annee === input.anneeCreation + 1) {
    return {
      montant: input.baseCommunale * cfe.reductionPremiereAnneeImposition,
      exoneration: null,
      reductionPremiereAnnee: true,
    }
  }
  return { montant: input.baseCommunale, exoneration: null, reductionPremiereAnnee: false }
}

export function baseCommunaleDepuisSeed(u: number): number {
  return cfe.baseMinimaleMin + u * (cfe.baseMinimaleMax - cfe.baseMinimaleMin)
}

export function echeanceCFE(): string {
  return cfe.echeance
}
