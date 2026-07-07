// Tests saisonnalité + macro-cycle : bornes, pas de marche, déterminisme.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import { facteurSaisonnier, evoluerMacroCycle } from '../../../src/engine/market/seasonality'
import { MARCHE_DESIGN } from '../../../src/data/archetypes'

const SAISONNALITE = [0.8, 0.85, 0.95, 1.0, 1.05, 1.1, 0.7, 0.6, 1.15, 1.2, 1.25, 1.4]

describe('facteurSaisonnier', () => {
  it('renvoie le multiplicateur attendu pour chacun des 12 mois calendaires', () => {
    for (let mois = 1; mois <= 12; mois++) {
      expect(facteurSaisonnier(SAISONNALITE, mois)).toBe(SAISONNALITE[mois - 1])
    }
  })

  it('rejette un mois hors de 1-12 ou non entier', () => {
    expect(() => facteurSaisonnier(SAISONNALITE, 0)).toThrow()
    expect(() => facteurSaisonnier(SAISONNALITE, 13)).toThrow()
    expect(() => facteurSaisonnier(SAISONNALITE, 6.5)).toThrow()
  })
})

describe('evoluerMacroCycle', () => {
  const { pas, min, max } = MARCHE_DESIGN.macro

  it('reste borné [0.85, 1.15] après 1000 itérations (plusieurs seeds)', () => {
    for (const seed of [1, 42, 987654]) {
      const rng = createRng(seed)
      let macro = 1
      for (let i = 0; i < 1000; i++) {
        macro = evoluerMacroCycle(macro, rng)
        expect(macro).toBeGreaterThanOrEqual(min)
        expect(macro).toBeLessThanOrEqual(max)
      }
    }
  })

  it('avance d’un pas de ±0.01 exactement quand les bornes ne mordent pas', () => {
    const rng = createRng(7)
    for (let i = 0; i < 20; i++) {
      const suivant = evoluerMacroCycle(1, rng)
      expect(Math.abs(Math.abs(suivant - 1) - pas)).toBeLessThan(1e-12)
    }
  })

  it('est écrêté aux bornes : depuis 0.85 on ne descend jamais plus bas', () => {
    const rng = createRng(3)
    for (let i = 0; i < 50; i++) {
      const suivant = evoluerMacroCycle(min, rng)
      expect(suivant === min || Math.abs(suivant - (min + pas)) < 1e-12).toBe(true)
    }
  })

  it('même seed ⇒ même trajectoire (déterminisme, 2 passes)', () => {
    const trajectoire = (seed: number): number[] => {
      const rng = createRng(seed)
      let macro = 1
      const points: number[] = []
      for (let i = 0; i < 100; i++) {
        macro = evoluerMacroCycle(macro, rng)
        points.push(macro)
      }
      return points
    }
    expect(trajectoire(2026)).toEqual(trajectoire(2026))
  })

  it('propriété : tout macro de départ dans les bornes y reste, |Δ| ≤ pas', () => {
    fc.assert(
      fc.property(
        fc.double({ min, max, noNaN: true }),
        fc.integer({ min: 0, max: 2 ** 31 }),
        (macro, seed) => {
          const suivant = evoluerMacroCycle(macro, createRng(seed))
          return suivant >= min && suivant <= max && Math.abs(suivant - macro) <= pas + 1e-12
        },
      ),
      { numRuns: 200 },
    )
  })
})
