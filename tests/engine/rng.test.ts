// Déterminisme du RNG seedé (règle R6 : même seed ⇒ même empire).
import { describe, it, expect } from 'vitest'
import { createRng } from '../../src/engine/rng'
import type { Rng } from '../../src/engine/rng'

function tirages(rng: Rng, n: number): number[] {
  return Array.from({ length: n }, () => rng.next())
}

describe('rng — déterminisme', () => {
  it('même seed numérique ⇒ mêmes 1 000 tirages', () => {
    const a = tirages(createRng(20260707), 1_000)
    const b = tirages(createRng(20260707), 1_000)
    expect(a).toEqual(b)
  })

  it('seeds différentes ⇒ séquences différentes', () => {
    const paires: [number, number][] = [
      [1, 2],
      [0, 42],
      [123456, 654321],
    ]
    for (const [s1, s2] of paires) {
      expect(tirages(createRng(s1), 100)).not.toEqual(tirages(createRng(s2), 100))
    }
  })

  it('seed string déterministe : même string ⇒ même flux, strings différentes ⇒ flux différents', () => {
    expect(tirages(createRng('kbis-empire'), 500)).toEqual(tirages(createRng('kbis-empire'), 500))
    expect(tirages(createRng('kbis-empire'), 100)).not.toEqual(tirages(createRng('empire-kbis'), 100))
  })
})

describe('rng — forks', () => {
  it('forks déterministes : même seed et même label ⇒ même flux', () => {
    const a = createRng(42).fork('evenements')
    const b = createRng(42).fork('evenements')
    expect(tirages(a, 500)).toEqual(tirages(b, 500))
  })

  it('fork indépendant de la consommation du parent', () => {
    const parentVierge = createRng(42)
    const parentConsomme = createRng(42)
    tirages(parentConsomme, 250)
    expect(tirages(parentVierge.fork('marche'), 200)).toEqual(
      tirages(parentConsomme.fork('marche'), 200),
    )
  })

  it('forks indépendants : labels différents ⇒ flux différents', () => {
    const parent = createRng(42)
    expect(tirages(parent.fork('evenements'), 100)).not.toEqual(tirages(parent.fork('marche'), 100))
  })
})

describe('rng — bornes et exceptions', () => {
  it('next() ∈ [0, 1) sur 10 000 tirages', () => {
    const rng = createRng(7)
    for (let i = 0; i < 10_000; i++) {
      const u = rng.next()
      expect(u).toBeGreaterThanOrEqual(0)
      expect(u).toBeLessThan(1)
    }
  })

  it('int(min, max) respecte les bornes incluses et retourne des entiers', () => {
    const rng = createRng(99)
    const cas: [number, number][] = [
      [0, 0],
      [0, 1],
      [-5, 5],
      [1, 12],
      [100, 1_000],
    ]
    for (const [min, max] of cas) {
      for (let i = 0; i < 1_000; i++) {
        const v = rng.int(min, max)
        expect(Number.isInteger(v)).toBe(true)
        expect(v).toBeGreaterThanOrEqual(min)
        expect(v).toBeLessThanOrEqual(max)
      }
    }
  })

  it('range(min, max) reste dans [min, max)', () => {
    const rng = createRng(13)
    for (let i = 0; i < 1_000; i++) {
      const v = rng.range(-10, 10)
      expect(v).toBeGreaterThanOrEqual(-10)
      expect(v).toBeLessThan(10)
    }
  })

  it('pick lève sur tableau vide', () => {
    const rng = createRng(1)
    expect(() => rng.pick([])).toThrow()
  })

  it('pick retourne toujours un élément du tableau', () => {
    const rng = createRng(5)
    const items = ['MICRO', 'EURL', 'SASU'] as const
    for (let i = 0; i < 1_000; i++) {
      expect(items).toContain(rng.pick(items))
    }
  })
})
