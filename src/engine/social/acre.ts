// Annexe A7 — ACRE sociétés / EI au réel : exonération dégressive sur 12 mois.
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export function acreFacteurExoneration(input: {
  revenuAnnuelEstime: number
  moisDepuisCreation: number
}): number {
  const { acreSocietes } = LEGAL_FR_2026.tns
  const passAnnuel = LEGAL_FR_2026.salaries.pass.annuel
  if (input.moisDepuisCreation > acreSocietes.dureeMois) return 0
  const seuilExoTotale = acreSocietes.seuilExoTotalePctPASS * passAnnuel
  const seuilExoNulle = acreSocietes.seuilExoNullePctPASS * passAnnuel
  if (input.revenuAnnuelEstime < seuilExoTotale) return 1
  if (input.revenuAnnuelEstime >= seuilExoNulle) return 0
  return (seuilExoNulle - input.revenuAnnuelEstime) / (seuilExoNulle - seuilExoTotale)
}
