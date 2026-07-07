import { describe, it, expect } from 'vitest'
import { cotisationsTNS, tauxEffectifTNS } from '../../../src/engine/fiscal/tnsContribs'
import { expectClose } from '../../helpers'

describe('Cotisations TNS — réforme d’assiette 2026 (A5)', () => {
  it('revenu 0 → cotisation minimale appliquée', () => {
    const r = cotisationsTNS({ revenuNet: 0 })
    expect(r.assiette).toBe(0)
    expect(r.minimaleAppliquee).toBe(true)
    expectClose(r.total, 1_200)
  })

  it('revenu 40 000 → taux effectif entre 40 % et 48 % (calibration)', () => {
    const r = cotisationsTNS({ revenuNet: 40_000 })
    const ratio = r.total / 40_000
    expect(ratio).toBeGreaterThanOrEqual(0.40)
    expect(ratio).toBeLessThanOrEqual(0.48)
    expect(r.minimaleAppliquee).toBe(false)
    expectClose(r.assiette, 29_600)
  })

  it('revenu 300 000 → plafonds atteints (retraite complémentaire à 4 PASS, AF taux plein)', () => {
    const r = cotisationsTNS({ revenuNet: 300_000 })
    expectClose(r.assiette, 222_000)
    expectClose(r.detail.retraiteComplementaire, 17_493.84)
    expectClose(r.detail.retraiteBase, 9_840.69)
    expectClose(r.detail.allocationsFamiliales, 6_882)
  })

  it('AF progressives entre 1,1 et 1,4 PASS', () => {
    const r = cotisationsTNS({ revenuNet: 81_182.43 })
    expectClose(r.detail.allocationsFamiliales, 931.16)
  })

  it('facteurAcre = 1 → pas de minimale, CSG et retraite complémentaire dues', () => {
    const r = cotisationsTNS({ revenuNet: 3_000, facteurAcre: 1 })
    expect(r.detail.maladie).toBe(0)
    expect(r.detail.retraiteBase).toBe(0)
    expect(r.detail.invaliditeDeces).toBe(0)
    expect(r.detail.allocationsFamiliales).toBe(0)
    expect(r.detail.csgCrds).toBeGreaterThan(0)
    expect(r.detail.retraiteComplementaire).toBeGreaterThan(0)
    expect(r.minimaleAppliquee).toBe(false)
    expectClose(r.total, 626.19)
  })

  it('facteurAcre = 0,5 → cotisations exonérables réduites de moitié', () => {
    const plein = cotisationsTNS({ revenuNet: 40_000 })
    const demi = cotisationsTNS({ revenuNet: 40_000, facteurAcre: 0.5 })
    expectClose(demi.detail.maladie, plein.detail.maladie / 2)
    expectClose(demi.detail.retraiteBase, plein.detail.retraiteBase / 2)
    expectClose(demi.detail.retraiteComplementaire, plein.detail.retraiteComplementaire)
    expectClose(demi.detail.cfp, plein.detail.cfp)
  })

  it('tauxEffectifTNS : 0 si revenu nul ou négatif, cohérent sinon', () => {
    expect(tauxEffectifTNS(0)).toBe(0)
    expect(tauxEffectifTNS(-5_000)).toBe(0)
    const r = cotisationsTNS({ revenuNet: 40_000 })
    expect(tauxEffectifTNS(40_000)).toBeCloseTo(r.total / 40_000, 10)
  })
})
