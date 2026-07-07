import { describe, it, expect } from 'vitest'
import { acreFacteurExoneration } from '../../../src/engine/social/acre'

describe('ACRE sociétés / EI réel (A7)', () => {
  it('revenu sous 0,75 PASS → exonération totale', () => {
    expect(acreFacteurExoneration({ revenuAnnuelEstime: 20_000, moisDepuisCreation: 3 })).toBe(1)
  })

  it('revenu à mi-chemin entre 0,75 et 1 PASS → facteur 0,5', () => {
    expect(
      acreFacteurExoneration({ revenuAnnuelEstime: 42_052.5, moisDepuisCreation: 6 }),
    ).toBeCloseTo(0.5, 6)
  })

  it('revenu au PASS ou au-delà → exonération nulle', () => {
    expect(acreFacteurExoneration({ revenuAnnuelEstime: 48_060, moisDepuisCreation: 6 })).toBe(0)
    expect(acreFacteurExoneration({ revenuAnnuelEstime: 90_000, moisDepuisCreation: 1 })).toBe(0)
  })

  it('au-delà de 12 mois → exonération expirée même à revenu faible', () => {
    expect(acreFacteurExoneration({ revenuAnnuelEstime: 10_000, moisDepuisCreation: 13 })).toBe(0)
  })

  it('mois 12 exactement → encore exonéré', () => {
    expect(acreFacteurExoneration({ revenuAnnuelEstime: 10_000, moisDepuisCreation: 12 })).toBe(1)
  })
})
