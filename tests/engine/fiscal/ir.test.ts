import { describe, expect, it } from 'vitest'
import { irBareme, tmiPour } from '../../../src/engine/fiscal/ir'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const [t1, t2, t3, t4, t5] = LEGAL_FR_2026.ir.bareme
const decoteParams = LEGAL_FR_2026.ir.decote

const cumulFinT2 = (t2.jusqua - t1.jusqua) * t2.taux
const cumulFinT3 = cumulFinT2 + (t3.jusqua - t2.jusqua) * t3.taux
const cumulFinT4 = cumulFinT3 + (t4.jusqua - t3.jusqua) * t4.taux

function brutSeul(revenu: number, tauxTranche: number, seuilTranche: number, cumulAvant: number): number {
  return cumulAvant + (revenu - seuilTranche) * tauxTranche
}

describe('irBareme', () => {
  it('revenu nul → impôt 0, taux marginal 0', () => {
    const r = irBareme({ revenuImposable: 0, parts: 1 })
    expect(r.impot).toBe(0)
    expect(r.tauxMarginal).toBe(0)
  })

  it('revenu entièrement dans la 1re tranche → impôt 0', () => {
    const r = irBareme({ revenuImposable: t1.jusqua, parts: 1 })
    expect(r.impot).toBe(0)
    expect(r.tauxMarginal).toBe(t1.taux)
  })

  it('tranche 2 : barème appliqué au-delà du seuil, décote déduite', () => {
    const revenu = 25_000
    const brut = brutSeul(revenu, t2.taux, t1.jusqua, 0)
    const decoteAttendue = Math.max(0, decoteParams.forfaitSeul - decoteParams.taux * brut)
    const r = irBareme({ revenuImposable: revenu, parts: 1 })
    expectClose(r.impot, brut - decoteAttendue)
    expect(r.tauxMarginal).toBe(t2.taux)
  })

  it('tranche 3 : cumul des tranches précédentes (cas golden 40 000 → ≈ 5 104)', () => {
    const revenu = 40_000
    const r = irBareme({ revenuImposable: revenu, parts: 1 })
    expectClose(r.impot, brutSeul(revenu, t3.taux, t2.jusqua, cumulFinT2))
    expect(r.decote).toBe(0)
    expect(r.tauxMarginal).toBe(t3.taux)
  })

  it('tranche 4', () => {
    const revenu = 100_000
    const r = irBareme({ revenuImposable: revenu, parts: 1 })
    expectClose(r.impot, brutSeul(revenu, t4.taux, t3.jusqua, cumulFinT3))
    expect(r.tauxMarginal).toBe(t4.taux)
  })

  it('tranche 5 (dernière, sans plafond)', () => {
    const revenu = 250_000
    const r = irBareme({ revenuImposable: revenu, parts: 1 })
    expectClose(r.impot, brutSeul(revenu, t5.taux, t4.jusqua, cumulFinT4))
    expect(r.tauxMarginal).toBe(t5.taux)
  })

  it('parts = 2 : quotient familial → impôt = 2 × impôt par part, et moins cher que seul', () => {
    const revenu = 80_000
    const couple = irBareme({ revenuImposable: revenu, parts: 2 })
    expectClose(couple.impot, 2 * brutSeul(revenu / 2, t3.taux, t2.jusqua, cumulFinT2))
    expect(couple.tauxMarginal).toBe(t3.taux)
    expect(couple.impot).toBeLessThan(irBareme({ revenuImposable: revenu, parts: 1 }).impot)
  })

  it('décote totale : quotient ≈ 15 000 → decote > 0 et impôt ramené à 0', () => {
    const r = irBareme({ revenuImposable: 15_000, parts: 1 })
    expect(r.decote).toBeGreaterThan(0)
    expect(r.impot).toBe(0)
  })

  it('décote couple : forfaitCouple appliqué dès 2 parts', () => {
    const revenu = 50_000
    const brut = 2 * brutSeul(revenu / 2, t2.taux, t1.jusqua, 0)
    const decoteAttendue = Math.max(0, decoteParams.forfaitCouple - decoteParams.taux * brut)
    const r = irBareme({ revenuImposable: revenu, parts: 2 })
    expect(r.decote).toBeGreaterThan(0)
    expectClose(r.decote, decoteAttendue)
    expectClose(r.impot, brut - decoteAttendue)
  })
})

describe('tmiPour', () => {
  it('renvoie le taux marginal de la tranche du quotient', () => {
    expect(tmiPour(5_000, 1)).toBe(t1.taux)
    expect(tmiPour(15_000, 1)).toBe(t2.taux)
    expect(tmiPour(40_000, 1)).toBe(t3.taux)
    expect(tmiPour(80_000, 2)).toBe(t3.taux)
    expect(tmiPour(100_000, 1)).toBe(t4.taux)
    expect(tmiPour(250_000, 1)).toBe(t5.taux)
  })
})
