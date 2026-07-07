// P5 — Valorisation : multiple d'EBITDA, prime de contrôle / décote de minorité, plancher 0,
// table des multiples sectoriels (design 4-8×, SaaS en tête) couvrant tous les archétypes.
import { describe, expect, it } from 'vitest'
import { ARCHETYPES } from '../../../src/data/archetypes'
import { multiplesSectoriels, valorisationEbitda } from '../../../src/engine/finance/valuation'
import { expectClose } from '../../helpers'

describe('valorisationEbitda', () => {
  it('EBITDA 1 M × multiple 5 → 5 M (sans prime ni décote)', () => {
    expectClose(valorisationEbitda({ ebitdaAnnuel: 1_000_000, multiple: 5 }), 5_000_000)
  })

  it('prime de contrôle 20 % → ×1,2 ; décote de minorité 25 % → ×0,75 ; cumul multiplicatif', () => {
    const base = { ebitdaAnnuel: 1_000_000, multiple: 5 }
    expectClose(valorisationEbitda({ ...base, primeControle: 0.2 }), 6_000_000)
    expectClose(valorisationEbitda({ ...base, decoteMinoritaire: 0.25 }), 3_750_000)
    expectClose(
      valorisationEbitda({ ...base, primeControle: 0.2, decoteMinoritaire: 0.25 }),
      4_500_000,
    )
  })

  it('EBITDA négatif → 0 (plancher, entreprise invendable par ce critère)', () => {
    expect(valorisationEbitda({ ebitdaAnnuel: -300_000, multiple: 6 })).toBe(0)
    expect(valorisationEbitda({ ebitdaAnnuel: -300_000, multiple: 6, primeControle: 0.3 })).toBe(0)
  })
})

describe('multiplesSectoriels', () => {
  it('tous les archétypes du jeu ont un multiple dans la fourchette design 4-8×', () => {
    for (const archetypeId of Object.keys(ARCHETYPES)) {
      const multiple = multiplesSectoriels(archetypeId)
      expect(multiple, archetypeId).toBeGreaterThanOrEqual(4)
      expect(multiple, archetypeId).toBeLessThanOrEqual(8)
    }
  })

  it('le SaaS porte le multiple le plus élevé de la table', () => {
    const saas = multiplesSectoriels('saas-b2b')
    for (const archetypeId of Object.keys(ARCHETYPES)) {
      expect(multiplesSectoriels(archetypeId)).toBeLessThanOrEqual(saas)
    }
    expect(saas).toBeGreaterThan(multiplesSectoriels('boulangerie'))
  })

  it('archétype hors table → multiple par défaut, lui aussi dans la fourchette 4-8×', () => {
    const defaut = multiplesSectoriels('archetype-inconnu')
    expect(defaut).toBeGreaterThanOrEqual(4)
    expect(defaut).toBeLessThanOrEqual(8)
  })
})
