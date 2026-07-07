// Annexe A7 — ARE (maintien avec cumul) et ARCE (capitalisation du reliquat).
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export function arce(reliquatARE: number): { total: number; versements: [number, number] } {
  const total = reliquatARE * LEGAL_FR_2026.aidesCreateur.arce.tauxDuReliquat
  const moitie = total / 2
  return { total, versements: [moitie, moitie] }
}

export function areMaintien(input: {
  allocationJournaliere: number
  joursDansMois: number
  remunerationBruteMensuelle: number
}): { montant: number; joursIndemnises: number } {
  const { allocationJournaliere, joursDansMois, remunerationBruteMensuelle } = input
  if (remunerationBruteMensuelle <= 0) {
    return { montant: allocationJournaliere * joursDansMois, joursIndemnises: joursDansMois }
  }
  const joursNonIndemnisables = Math.ceil(
    (LEGAL_FR_2026.aidesCreateur.are.abattementCumulPartiel * remunerationBruteMensuelle) /
      allocationJournaliere,
  )
  const joursIndemnises = Math.max(0, joursDansMois - joursNonIndemnisables)
  return { montant: allocationJournaliere * joursIndemnises, joursIndemnises }
}
