// Tests concurrents typés : stratégies, planchers, redistribution des parts (Σ = 1),
// déterminisme et non-mutation.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import { adapterConcurrents } from '../../../src/engine/market/competitors'
import type { Concurrent, TypeConcurrent } from '../../../src/engine/sim/state'
import { unConcurrent, procheRelatif } from './_fixtures'

const NUM_RUNS = { numRuns: 200 }

function adapter(concurrents: Concurrent[], sur: Partial<{ partJoueur: number; prixJoueur: number; prixReference: number; seed: number }> = {}) {
  return adapterConcurrents({
    concurrents,
    partJoueur: sur.partJoueur ?? 0.4,
    prixJoueur: sur.prixJoueur ?? 100,
    prixReference: sur.prixReference ?? 100,
    rng: createRng(sur.seed ?? 2026),
  })
}

describe('adapterConcurrents — stratégies par type', () => {
  it('AGRESSIF_PRIX baisse son prix de 1-3 % quand sa part recule', () => {
    // Part théorique avant adaptation = 1 − partJoueur = 0.4 < part stockée 0.5 ⇒ baisse.
    const agressif = unConcurrent({ type: 'AGRESSIF_PRIX', prix: 100, partMarche: 0.5 })
    for (const seed of [1, 2, 3, 42, 99]) {
      const [apres] = adapter([agressif], { partJoueur: 0.6, seed })
      const ratio = apres!.prix / agressif.prix
      expect(ratio).toBeGreaterThanOrEqual(0.97)
      expect(ratio).toBeLessThanOrEqual(0.99)
    }
  })

  it('AGRESSIF_PRIX ne descend jamais sous 0.75 × prix de référence', () => {
    const auPlancher = unConcurrent({ type: 'AGRESSIF_PRIX', prix: 75.5, partMarche: 0.5 })
    const [apres] = adapter([auPlancher], { partJoueur: 0.6, prixReference: 100 })
    expect(apres!.prix).toBe(75)
  })

  it('AGRESSIF_PRIX garde son prix si sa part ne baisse pas', () => {
    // Part théorique avant adaptation = 0.4 > part stockée 0.2 ⇒ pas de baisse.
    const agressif = unConcurrent({ type: 'AGRESSIF_PRIX', prix: 100, partMarche: 0.2 })
    const [apres] = adapter([agressif], { partJoueur: 0.6 })
    expect(apres!.prix).toBe(100)
  })

  it('PREMIUM ne touche pas son prix et gagne +0.02 de réputation par mois', () => {
    const premium = unConcurrent({ type: 'PREMIUM', prix: 150, reputation: 3 })
    const [apres] = adapter([premium])
    expect(apres!.prix).toBe(150)
    expect(apres!.reputation).toBeCloseTo(3.02, 12)
  })

  it('PREMIUM plafonne sa réputation à 5', () => {
    const presqueParfait = unConcurrent({ type: 'PREMIUM', reputation: 4.995 })
    const [apres] = adapter([presqueParfait])
    expect(apres!.reputation).toBe(5)
  })

  it('SUIVEUR converge de 10 % vers le prix moyen du marché (joueur inclus)', () => {
    const suiveur = unConcurrent({ type: 'SUIVEUR', prix: 200 })
    // Prix moyen = (100 + 200) / 2 = 150 ⇒ nouveau prix = 200 + 0.1 × (150 − 200) = 195.
    const [apres] = adapter([suiveur], { prixJoueur: 100 })
    expect(procheRelatif(apres!.prix, 195)).toBe(true)
  })

  it('PLATEFORME érode son prix de 0-1 % chaque mois', () => {
    const plateforme = unConcurrent({ type: 'PLATEFORME', prix: 100 })
    for (const seed of [1, 2, 3, 42, 99]) {
      const [apres] = adapter([plateforme], { seed })
      expect(apres!.prix).toBeLessThanOrEqual(100)
      expect(apres!.prix).toBeGreaterThanOrEqual(99)
    }
  })

  it('FONDS_PREDATEUR est inactif en actes I-II (prix, réputation, marketing intouchés)', () => {
    const fonds = unConcurrent({ type: 'FONDS_PREDATEUR', prix: 120, reputation: 3.5, marketingMensuel: 5000 })
    const [apres] = adapter([fonds])
    expect(apres!.prix).toBe(120)
    expect(apres!.reputation).toBe(3.5)
    expect(apres!.marketingMensuel).toBe(5000)
  })
})

describe('adapterConcurrents — redistribution des parts', () => {
  it('propriété : partJoueur + Σ parts concurrents = 1 (±1e-6)', () => {
    const arbConcurrent = fc
      .record({
        type: fc.constantFrom<TypeConcurrent>('AGRESSIF_PRIX', 'PREMIUM', 'SUIVEUR', 'PLATEFORME', 'FONDS_PREDATEUR'),
        prix: fc.double({ min: 10, max: 500, noNaN: true }),
        reputation: fc.double({ min: 0, max: 5, noNaN: true }),
        marketingMensuel: fc.double({ min: 0, max: 10_000, noNaN: true }),
        partMarche: fc.double({ min: 0, max: 1, noNaN: true }),
      })
      .map((c) => unConcurrent(c))
    fc.assert(
      fc.property(
        fc.array(arbConcurrent, { minLength: 1, maxLength: 5 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 2 ** 31 }),
        (concurrents, partJoueur, seed) => {
          const apres = adapter(concurrents, { partJoueur, seed })
          const somme = partJoueur + apres.reduce((a, c) => a + c.partMarche, 0)
          return Math.abs(somme - 1) <= 1e-6
        },
      ),
      NUM_RUNS,
    )
  })

  it('deux concurrents identiques se partagent le reste du marché à parts égales', () => {
    const jumeaux = [
      unConcurrent({ id: 'a', type: 'SUIVEUR', prix: 120, reputation: 3 }),
      unConcurrent({ id: 'b', type: 'SUIVEUR', prix: 120, reputation: 3 }),
    ]
    const apres = adapter(jumeaux, { partJoueur: 0.4 })
    expect(procheRelatif(apres[0]!.partMarche, 0.3)).toBe(true)
    expect(procheRelatif(apres[1]!.partMarche, 0.3)).toBe(true)
  })

  it('un concurrent moins cher obtient une part plus grande qu’un concurrent plus cher', () => {
    const apres = adapter([
      unConcurrent({ id: 'cher', type: 'PREMIUM', prix: 150 }),
      unConcurrent({ id: 'abordable', type: 'PREMIUM', prix: 80 }),
    ])
    expect(apres[1]!.partMarche).toBeGreaterThan(apres[0]!.partMarche)
  })
})

describe('adapterConcurrents — pureté', () => {
  const roster = (): Concurrent[] => [
    unConcurrent({ id: 'a', type: 'AGRESSIF_PRIX', prix: 90, partMarche: 0.5 }),
    unConcurrent({ id: 'b', type: 'PREMIUM', prix: 150, reputation: 4 }),
    unConcurrent({ id: 'c', type: 'SUIVEUR', prix: 200 }),
    unConcurrent({ id: 'd', type: 'PLATEFORME', prix: 70 }),
    unConcurrent({ id: 'e', type: 'FONDS_PREDATEUR', prix: 100 }),
  ]

  it('déterminisme : même seed ⇒ mêmes concurrents (2 appels indépendants)', () => {
    expect(adapter(roster(), { partJoueur: 0.6, seed: 314 })).toEqual(
      adapter(roster(), { partJoueur: 0.6, seed: 314 }),
    )
  })

  it('ne mute pas les entrées (deep equal avant/après) et préserve l’ordre', () => {
    const concurrents = roster()
    const temoin = structuredClone(concurrents)
    const apres = adapter(concurrents, { partJoueur: 0.6 })
    expect(concurrents).toEqual(temoin)
    expect(apres.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(apres[0]).not.toBe(concurrents[0])
  })
})
