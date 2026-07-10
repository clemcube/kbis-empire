// Tests unitaires change (annexe A15). Toutes les valeurs de test dérivent de FX_2026 /
// COUNTRIES_2026 (R1). Contrat golden : tests/golden/T21.fx.test.ts.
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { COUNTRIES_2026, FX_2026 } from '../../../src/data/countries2026'
import type { CodeDevise } from '../../../src/data/countries2026'
import {
  coursDepart,
  depuisEuros,
  devisePays,
  expositionNette,
  resultatChange,
  versEuros,
} from '../../../src/engine/intl/fx'
import { expectClose } from '../../helpers'

const FORWARD = FX_2026.couvertureForward

describe('conversions élémentaires', () => {
  it('versEuros / depuisEuros au cours de départ des données', () => {
    const coursUSD = FX_2026.coursDepart.USD
    expectClose(versEuros(coursUSD, coursUSD), 1, 1e-9) // « coursUSD » dollars = 1 €
    expectClose(depuisEuros(1, coursUSD), coursUSD, 1e-9)
  })

  it('devisePays et coursDepart couvrent les 9 pays des données', () => {
    for (const pays of Object.keys(COUNTRIES_2026) as (keyof typeof COUNTRIES_2026)[]) {
      const devise = devisePays(pays)
      expect(coursDepart(devise)).toBeGreaterThan(0)
    }
    expect(devisePays('US')).toBe('USD')
    expect(coursDepart('EUR')).toBe(1)
  })

  it('propriété : conversion aller-retour au même cours = identité (±1e-6 relatif)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e9, max: 1e9, noNaN: true }),
        fc.double({ min: 0.01, max: 100, noNaN: true }),
        (montant, cours) => {
          const allerRetour = depuisEuros(versEuros(montant, cours), cours)
          return Math.abs(allerRetour - montant) <= Math.max(1e-6, Math.abs(montant) * 1e-9)
        },
      ),
      { numRuns: 300 },
    )
  })
})

describe('resultatChange — sans couverture', () => {
  it('devise qui se déprécie (cours qui monte) : écart de conversion négatif', () => {
    const r = resultatChange({ montantDevise: 108_000, coursInitial: 1.08, coursCloture: 1.2 })
    expectClose(r.valeurInitialeEUR, 100_000)
    expect(r.ecartConversion).toBeLessThan(0)
    expectClose(r.ecartConversion, 108_000 / 1.2 - 100_000)
    expect(r.coutCouverture).toBe(0)
  })

  it('cours inchangé : écart nul', () => {
    const r = resultatChange({ montantDevise: 500_000, coursInitial: 1.08, coursCloture: 1.08 })
    expectClose(r.ecartConversion, 0, 0)
    expectClose(r.resultatNet, 0, 0)
  })

  it('flux négatif (dette en devise) : le gain et la perte s’inversent', () => {
    const gain = resultatChange({ montantDevise: 1_000_000, coursInitial: 1.1, coursCloture: 1.05 })
    const perte = resultatChange({ montantDevise: -1_000_000, coursInitial: 1.1, coursCloture: 1.05 })
    expectClose(perte.ecartConversion, -gain.ecartConversion, 1e-6)
  })
})

describe('resultatChange — couverture forward', () => {
  it('le coût annuel est clampé aux bornes de la donnée (min et max)', () => {
    const base = { montantDevise: 1_000_000, coursInitial: 1.1, coursCloture: 1.3 }
    const notionnelEUR = 1_000_000 / 1.1
    const sousMin = resultatChange({ ...base, couverture: { coutAnnuelPct: 0 } })
    expectClose(sousMin.coutCouverture, notionnelEUR * FORWARD.coutAnnuelMin)
    const surMax = resultatChange({ ...base, couverture: { coutAnnuelPct: 1 } })
    expectClose(surMax.coutCouverture, notionnelEUR * FORWARD.coutAnnuelMax)
  })

  it('le coût est proraté par la durée (6 mois = moitié du coût annuel)', () => {
    const base = { montantDevise: 1_000_000, coursInitial: 1.1, coursCloture: 1.3 }
    const annuel = resultatChange({
      ...base,
      couverture: { coutAnnuelPct: FORWARD.coutAnnuelMin, dureeMois: 12 },
    })
    const semestriel = resultatChange({
      ...base,
      couverture: { coutAnnuelPct: FORWARD.coutAnnuelMin, dureeMois: 6 },
    })
    expectClose(semestriel.coutCouverture, annuel.coutCouverture / 2, 1e-6)
  })

  it('couvert, l’écart de conversion est nul quel que soit le cours de clôture', () => {
    for (const coursCloture of [0.9, 1.1, 1.5]) {
      const r = resultatChange({
        montantDevise: 250_000,
        coursInitial: 1.1,
        coursCloture,
        couverture: { coutAnnuelPct: FORWARD.coutAnnuelMin },
      })
      expect(r.ecartConversion).toBe(0)
      expect(r.valeurClotureEUR).toBe(r.valeurInitialeEUR)
    }
  })

  it('flux négatif couvert : coût positif (assis sur |notionnel|), résultat net négatif', () => {
    const r = resultatChange({
      montantDevise: -1_000_000,
      coursInitial: 1.1,
      coursCloture: 1.05,
      couverture: { coutAnnuelPct: FORWARD.coutAnnuelMin },
    })
    expect(r.coutCouverture).toBeGreaterThan(0)
    expectClose(r.resultatNet, -r.coutCouverture, 0)
  })
})

describe('expositionNette', () => {
  it('EUR exclu, devises à flux nul ignorées, total = Σ des |contre-valeurs|', () => {
    const r = expositionNette({
      fluxParDevise: { EUR: 1_000_000, USD: FX_2026.coursDepart.USD * 100_000, GBP: 0, PLN: -FX_2026.coursDepart.PLN * 50_000 },
    })
    expect(r.parDevise.map((e) => e.devise)).toEqual(['USD', 'PLN'])
    expectClose(r.parDevise[0]?.contreValeurEUR ?? Number.NaN, 100_000)
    expectClose(r.parDevise[1]?.contreValeurEUR ?? Number.NaN, -50_000)
    expectClose(r.expositionTotaleEUR, 150_000)
  })

  it('cours fournis par l’appelant prioritaires sur le cours de départ', () => {
    const r = expositionNette({ fluxParDevise: { USD: 1_000_000 }, cours: { USD: 2 } })
    expectClose(r.parDevise[0]?.contreValeurEUR ?? Number.NaN, 500_000)
  })

  it('aucun flux : exposition vide et nulle', () => {
    expect(expositionNette({ fluxParDevise: {} })).toEqual({ parDevise: [], expositionTotaleEUR: 0 })
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('resultatChange et expositionNette laissent leurs entrées gelées intactes', () => {
    const flux = Object.freeze({ USD: 123_456, PLN: -7_890 }) as Partial<Record<CodeDevise, number>>
    const couverture = Object.freeze({ coutAnnuelPct: FORWARD.coutAnnuelMin, dureeMois: 6 })
    expect(() =>
      resultatChange({ montantDevise: 1, coursInitial: 1.1, coursCloture: 1.2, couverture }),
    ).not.toThrow()
    expect(() => expositionNette({ fluxParDevise: flux })).not.toThrow()
    expect(flux).toEqual({ USD: 123_456, PLN: -7_890 })
  })
})
