// Annexe A8 — impayés clients & délais de paiement (France 2026).
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const { encaissements } = LEGAL_FR_2026

export type EtapeRelance = 'AUCUNE' | 'RELANCE' | 'MISE_EN_DEMEURE' | 'INJONCTION'

export function penalitesRetard(input: { montant: number; joursRetard: number }): {
  indemniteForfaitaire: number
  interets: number
  total: number
} {
  const indemniteForfaitaire = encaissements.indemniteForfaitaireParFacture
  const interets =
    input.joursRetard <= 0
      ? 0
      : ((encaissements.tauxBCE + encaissements.majorationPenalites) / 365) *
        input.joursRetard *
        input.montant
  return { indemniteForfaitaire, interets, total: indemniteForfaitaire + interets }
}

export function etapeRelance(joursRetard: number): EtapeRelance {
  const { relanceJours, miseEnDemeureJours, injonctionJours } = encaissements.relance
  if (joursRetard >= injonctionJours) return 'INJONCTION'
  if (joursRetard >= miseEnDemeureJours) return 'MISE_EN_DEMEURE'
  if (joursRetard >= relanceJours) return 'RELANCE'
  return 'AUCUNE'
}

export function coutInjonction(): number {
  return encaissements.coutInjonction
}

export function coutAffacturage(caCede: number, taux: number): number {
  const { tauxMin, tauxMax } = encaissements.affacturage
  const tauxApplique = Math.min(Math.max(taux, tauxMin), tauxMax)
  return caCede * tauxApplique
}

export function delaiPaiementLegal(input: {
  type: 'FACTURE' | 'FIN_DE_MOIS'
  delaiNegocieJours: number
}): { legal: boolean; delaiApplique: number } {
  const plafond =
    input.type === 'FACTURE'
      ? encaissements.delaiMaxFactureJours
      : encaissements.delaiMaxFinDeMoisJours
  return {
    legal: input.delaiNegocieJours <= plafond,
    delaiApplique: Math.min(input.delaiNegocieJours, plafond),
  }
}
