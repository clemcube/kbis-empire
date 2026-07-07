import { describe, expect, it } from 'vitest'
import { eligibleMereFille, dividendeMereFille } from '../../../src/engine/group/mereFille'
import { expectClose } from '../../helpers'

describe('régime mère-fille — éligibilité (5 %, 2 ans)', () => {
  it('éligible exactement aux bornes : détention 5 % et 24 mois', () => {
    expect(eligibleMereFille({ detentionPct: 0.05, dureeDetentionMois: 24 })).toBe(true)
  })

  it('inéligible juste sous la borne de détention (4,99 %)', () => {
    expect(eligibleMereFille({ detentionPct: 0.0499, dureeDetentionMois: 24 })).toBe(false)
  })

  it('inéligible juste sous la borne de durée (23 mois)', () => {
    expect(eligibleMereFille({ detentionPct: 0.05, dureeDetentionMois: 23 })).toBe(false)
  })

  it('éligible largement au-dessus des bornes (100 %, 10 ans)', () => {
    expect(eligibleMereFille({ detentionPct: 1, dureeDetentionMois: 120 })).toBe(true)
  })
})

describe('régime mère-fille — dividende (QPFC 5 %, IS taux normal)', () => {
  it('dividende 250 000 → QPFC 12 500 = base imposable, IS dû 3 125', () => {
    const r = dividendeMereFille({ dividende: 250_000 })
    expectClose(r.qpfc, 12_500)
    expectClose(r.baseImposable, 12_500)
    expectClose(r.isDu, 3_125)
  })

  it('dividende nul ou négatif → tout à zéro (clamp)', () => {
    const zero = dividendeMereFille({ dividende: 0 })
    expect(zero).toEqual({ qpfc: 0, baseImposable: 0, isDu: 0 })
    const negatif = dividendeMereFille({ dividende: -50_000 })
    expect(negatif).toEqual({ qpfc: 0, baseImposable: 0, isDu: 0 })
  })

  it('pureté : ne mute pas son entrée (gelée)', () => {
    const input = Object.freeze({ dividende: 100_000 })
    expect(() => dividendeMereFille(input)).not.toThrow()
  })
})
