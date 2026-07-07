import { describe, it, expect } from 'vitest'
import {
  penalitesRetard,
  etapeRelance,
  coutInjonction,
  coutAffacturage,
  delaiPaiementLegal,
} from '../../../src/engine/finance/receivables'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const E = LEGAL_FR_2026.encaissements
const tauxJournalier = (E.tauxBCE + E.majorationPenalites) / 365

describe('penalitesRetard', () => {
  for (const { montant, jours } of [
    { montant: 5_000, jours: 1 },
    { montant: 12_500, jours: 45 },
    { montant: 800, jours: 120 },
  ]) {
    it(`montant=${montant}, j=${jours} → indemnité + intérêts journaliers`, () => {
      const r = penalitesRetard({ montant, joursRetard: jours })
      expect(r.indemniteForfaitaire).toBe(E.indemniteForfaitaireParFacture)
      expectClose(r.interets, tauxJournalier * jours * montant, 0.01)
      expectClose(r.total, E.indemniteForfaitaireParFacture + tauxJournalier * jours * montant, 0.01)
    })
  }

  it('intérêts linéaires en jours : interets(90) = 3 × interets(30)', () => {
    const r30 = penalitesRetard({ montant: 10_000, joursRetard: 30 })
    const r90 = penalitesRetard({ montant: 10_000, joursRetard: 90 })
    expectClose(r90.interets, 3 * r30.interets, 0.01)
  })

  it('joursRetard = 0 → intérêts nuls, indemnité forfaitaire due', () => {
    const r = penalitesRetard({ montant: 10_000, joursRetard: 0 })
    expect(r.interets).toBe(0)
    expect(r.total).toBe(E.indemniteForfaitaireParFacture)
  })
})

describe('etapeRelance — bornes exactes', () => {
  const { relanceJours, miseEnDemeureJours, injonctionJours } = E.relance

  it(`j=${relanceJours - 1} → AUCUNE`, () => {
    expect(etapeRelance(relanceJours - 1)).toBe('AUCUNE')
  })

  it(`j=${relanceJours} → RELANCE`, () => {
    expect(etapeRelance(relanceJours)).toBe('RELANCE')
  })

  it(`j=${miseEnDemeureJours - 1} → RELANCE`, () => {
    expect(etapeRelance(miseEnDemeureJours - 1)).toBe('RELANCE')
  })

  it(`j=${miseEnDemeureJours} → MISE_EN_DEMEURE`, () => {
    expect(etapeRelance(miseEnDemeureJours)).toBe('MISE_EN_DEMEURE')
  })

  it(`j=${injonctionJours - 1} → MISE_EN_DEMEURE`, () => {
    expect(etapeRelance(injonctionJours - 1)).toBe('MISE_EN_DEMEURE')
  })

  it(`j=${injonctionJours} → INJONCTION`, () => {
    expect(etapeRelance(injonctionJours)).toBe('INJONCTION')
  })
})

describe('coutInjonction', () => {
  it('renvoie le coût paramétré', () => {
    expect(coutInjonction()).toBe(E.coutInjonction)
  })
})

describe('coutAffacturage — clamp du taux', () => {
  it('taux sous le plancher → clampé à tauxMin', () => {
    expectClose(coutAffacturage(100_000, 0), 100_000 * E.affacturage.tauxMin, 0.01)
  })

  it('taux au-dessus du plafond → clampé à tauxMax', () => {
    expectClose(coutAffacturage(100_000, 0.5), 100_000 * E.affacturage.tauxMax, 0.01)
  })

  it('taux dans la plage → appliqué tel quel', () => {
    const taux = (E.affacturage.tauxMin + E.affacturage.tauxMax) / 2
    expectClose(coutAffacturage(50_000, taux), 50_000 * taux, 0.01)
  })
})

describe('delaiPaiementLegal', () => {
  it(`FACTURE négocié ${E.delaiMaxFactureJours} → légal, appliqué tel quel`, () => {
    const r = delaiPaiementLegal({ type: 'FACTURE', delaiNegocieJours: E.delaiMaxFactureJours })
    expect(r.legal).toBe(true)
    expect(r.delaiApplique).toBe(E.delaiMaxFactureJours)
  })

  it(`FACTURE négocié ${E.delaiMaxFactureJours + 1} → illégal, plafonné à ${E.delaiMaxFactureJours}`, () => {
    const r = delaiPaiementLegal({ type: 'FACTURE', delaiNegocieJours: E.delaiMaxFactureJours + 1 })
    expect(r.legal).toBe(false)
    expect(r.delaiApplique).toBe(E.delaiMaxFactureJours)
  })

  it(`FIN_DE_MOIS négocié ${E.delaiMaxFinDeMoisJours} → légal`, () => {
    const r = delaiPaiementLegal({ type: 'FIN_DE_MOIS', delaiNegocieJours: E.delaiMaxFinDeMoisJours })
    expect(r.legal).toBe(true)
    expect(r.delaiApplique).toBe(E.delaiMaxFinDeMoisJours)
  })

  it(`FIN_DE_MOIS négocié 90 → illégal, plafonné à ${E.delaiMaxFinDeMoisJours}`, () => {
    const r = delaiPaiementLegal({ type: 'FIN_DE_MOIS', delaiNegocieJours: 90 })
    expect(r.legal).toBe(false)
    expect(r.delaiApplique).toBe(E.delaiMaxFinDeMoisJours)
  })

  it('délai négocié court → appliqué tel quel', () => {
    const r = delaiPaiementLegal({ type: 'FACTURE', delaiNegocieJours: 30 })
    expect(r.legal).toBe(true)
    expect(r.delaiApplique).toBe(30)
  })
})
