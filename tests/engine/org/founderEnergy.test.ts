// Tests énergie du dirigeant (P4) : coût sans/avec délégation, prix du micro-management,
// facteur de capacité (formule P2 centralisée).
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { coutEnergieMensuel, facteurCapacite } from '../../../src/engine/org/founderEnergy'

const NUM_RUNS = { numRuns: 200 }

describe('coutEnergieMensuel', () => {
  it('sans délégation : 0.5 pt par salarié (aligné P2)', () => {
    expect(coutEnergieMensuel({ effectifOuETP: 0, delegationActive: false, nbDecisionsManuellesOverride: 0 })).toBe(0)
    expect(coutEnergieMensuel({ effectifOuETP: 8, delegationActive: false, nbDecisionsManuellesOverride: 0 })).toBe(4)
    expect(coutEnergieMensuel({ effectifOuETP: 60, delegationActive: false, nbDecisionsManuellesOverride: 0 })).toBe(30)
  })

  it('avec délégation : 0.15 pt/ETP + 3 pts par override', () => {
    expect(coutEnergieMensuel({ effectifOuETP: 60, delegationActive: true, nbDecisionsManuellesOverride: 0 })).toBeCloseTo(9, 9)
    expect(coutEnergieMensuel({ effectifOuETP: 60, delegationActive: true, nbDecisionsManuellesOverride: 4 })).toBeCloseTo(21, 9)
  })

  it('déléguer sans micro-manager coûte toujours moins que tout porter seul (effectif > 0)', () => {
    fc.assert(
      fc.property(fc.double({ min: 1, max: 500, noNaN: true }), (effectif) => {
        const seul = coutEnergieMensuel({ effectifOuETP: effectif, delegationActive: false, nbDecisionsManuellesOverride: 0 })
        const delegue = coutEnergieMensuel({ effectifOuETP: effectif, delegationActive: true, nbDecisionsManuellesOverride: 0 })
        expect(delegue).toBeLessThan(seul)
      }),
      NUM_RUNS,
    )
  })

  it('le micro-management brûle le dirigeant : chaque override ajoute 3 pts, et trop d’overrides coûtent plus cher que de ne pas déléguer', () => {
    const base = coutEnergieMensuel({ effectifOuETP: 60, delegationActive: true, nbDecisionsManuellesOverride: 0 })
    const unOverride = coutEnergieMensuel({ effectifOuETP: 60, delegationActive: true, nbDecisionsManuellesOverride: 1 })
    expect(unOverride - base).toBeCloseTo(3, 9)
    // 60 salariés : seul = 30 pts ; délégué + 8 overrides = 9 + 24 = 33 pts > 30.
    const microManager = coutEnergieMensuel({ effectifOuETP: 60, delegationActive: true, nbDecisionsManuellesOverride: 8 })
    const seul = coutEnergieMensuel({ effectifOuETP: 60, delegationActive: false, nbDecisionsManuellesOverride: 0 })
    expect(microManager).toBeGreaterThan(seul)
    // Sans délégation, il n'y a pas de politique à contredire : les overrides sont sans objet.
    expect(
      coutEnergieMensuel({ effectifOuETP: 60, delegationActive: false, nbDecisionsManuellesOverride: 8 }),
    ).toBe(seul)
  })

  it('entrées négatives neutralisées (garde-fou design)', () => {
    expect(coutEnergieMensuel({ effectifOuETP: -5, delegationActive: true, nbDecisionsManuellesOverride: -2 })).toBe(0)
  })
})

describe('facteurCapacite', () => {
  it('reprend la formule P2 : 0.5 + energie/200 — ×0.5 épuisé, ×1 plein régime', () => {
    expect(facteurCapacite(0)).toBe(0.5)
    expect(facteurCapacite(50)).toBe(0.75)
    expect(facteurCapacite(100)).toBe(1)
  })

  it('borné [0.5, 1] même pour une énergie hors bornes, et croissant', () => {
    expect(facteurCapacite(-20)).toBe(0.5)
    expect(facteurCapacite(250)).toBe(1)
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (a, b) => {
          const [bas, haut] = a <= b ? [a, b] : [b, a]
          expect(facteurCapacite(bas)).toBeLessThanOrEqual(facteurCapacite(haut))
          expect(facteurCapacite(a)).toBeGreaterThanOrEqual(0.5)
          expect(facteurCapacite(a)).toBeLessThanOrEqual(1)
        },
      ),
      NUM_RUNS,
    )
  })
})
