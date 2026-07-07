// Tests unitaires CFE — paramètres 2026 : exonération année de création, seuil CA 5 000 €, réduction 50 % en 1re année d'imposition.
import { describe, it, expect } from 'vitest'
import { calcCFE, baseCommunaleDepuisSeed, echeanceCFE } from '../../../src/engine/fiscal/cfe'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

describe('calcCFE', () => {
  it('année de création → montant 0, exonération ANNEE_CREATION', () => {
    const r = calcCFE({ annee: 2026, anneeCreation: 2026, ca: 100_000, baseCommunale: 1_000 })
    expect(r.montant).toBe(0)
    expect(r.exoneration).toBe('ANNEE_CREATION')
    expect(r.reductionPremiereAnnee).toBe(false)
  })

  it('CA ≤ 5 000 € → montant 0, exonération CA_FAIBLE', () => {
    const r = calcCFE({ annee: 2029, anneeCreation: 2026, ca: 5_000, baseCommunale: 1_000 })
    expect(r.montant).toBe(0)
    expect(r.exoneration).toBe('CA_FAIBLE')
    expect(r.reductionPremiereAnnee).toBe(false)
  })

  it('première année d’imposition → base réduite de moitié', () => {
    const r = calcCFE({ annee: 2027, anneeCreation: 2026, ca: 100_000, baseCommunale: 1_000 })
    expectClose(r.montant, 500)
    expect(r.exoneration).toBeNull()
    expect(r.reductionPremiereAnnee).toBe(true)
  })

  it('régime de croisière → base communale pleine', () => {
    const r = calcCFE({ annee: 2028, anneeCreation: 2026, ca: 100_000, baseCommunale: 1_000 })
    expectClose(r.montant, 1_000)
    expect(r.exoneration).toBeNull()
    expect(r.reductionPremiereAnnee).toBe(false)
  })

  it('exonération CA_FAIBLE prime sur la réduction première année', () => {
    const r = calcCFE({ annee: 2027, anneeCreation: 2026, ca: 4_000, baseCommunale: 1_000 })
    expect(r.montant).toBe(0)
    expect(r.exoneration).toBe('CA_FAIBLE')
    expect(r.reductionPremiereAnnee).toBe(false)
  })
})

describe('baseCommunaleDepuisSeed', () => {
  it('u = 0 → base minimale basse', () => {
    expectClose(baseCommunaleDepuisSeed(0), LEGAL_FR_2026.cfe.baseMinimaleMin)
  })

  it('u proche de 1 → proche de la base minimale haute', () => {
    expectClose(baseCommunaleDepuisSeed(0.9999), LEGAL_FR_2026.cfe.baseMinimaleMax)
  })

  it('u = 0.5 → milieu de fourchette', () => {
    const attendu = (LEGAL_FR_2026.cfe.baseMinimaleMin + LEGAL_FR_2026.cfe.baseMinimaleMax) / 2
    expectClose(baseCommunaleDepuisSeed(0.5), attendu)
  })
})

describe('echeanceCFE', () => {
  it('renvoie l’échéance légale', () => {
    expect(echeanceCFE()).toBe(LEGAL_FR_2026.cfe.echeance)
  })
})
