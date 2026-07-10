// Tests unitaires Pilier 2 (annexe A15). Toutes les valeurs de test dérivent de
// INTL_2026.pilier2 (R1). Contrat golden : tests/golden/T20.pillar2.test.ts.
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { INTL_2026 } from '../../../src/data/countries2026'
import { assujettiPilier2, topUpGroupe, topUpJuridiction } from '../../../src/engine/intl/pillar2'
import { expectClose } from '../../helpers'

const SEUIL_CA = INTL_2026.pilier2.seuilCAConsolide
const TEI_MIN = INTL_2026.pilier2.teiMinimum
const SUBSTANCE = INTL_2026.pilier2.exclusionSubstance

describe('assujettiPilier2 — seuil de CA consolidé', () => {
  it('exactement au seuil : assujetti (comparaison large ≥) ; seuil − 1 € : hors champ', () => {
    expect(assujettiPilier2(SEUIL_CA)).toBe(true)
    expect(assujettiPilier2(SEUIL_CA - 1)).toBe(false)
    expect(assujettiPilier2(SEUIL_CA + 1)).toBe(true)
  })
})

describe('topUpJuridiction — bornes et cas dégénérés', () => {
  it('TEI exactement au minimum : top-up nul ; un cran en dessous : top-up strictement positif', () => {
    const profit = 1_000_000
    const auSeuil = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: TEI_MIN * profit })
    expect(auSeuil.tauxTopUp).toBe(0)
    expect(auSeuil.topUp).toBe(0)

    const sousSeuil = topUpJuridiction({
      profitAvantImpot: profit,
      impotsCouverts: TEI_MIN * profit - 1,
    })
    expect(sousSeuil.topUp).toBeGreaterThan(0)
  })

  it('TEI au-dessus du minimum : top-up nul, taux de top-up nul', () => {
    const r = topUpJuridiction({ profitAvantImpot: 1_000_000, impotsCouverts: 400_000 })
    expect(r.tauxTopUp).toBe(0)
    expect(r.topUp).toBe(0)
  })

  it('profit nul ou négatif : TEI = +∞, top-up nul, profit excédentaire nul', () => {
    for (const profit of [0, -500_000]) {
      const r = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: 0 })
      expect(r.tei).toBe(Number.POSITIVE_INFINITY)
      expect(r.topUp).toBe(0)
      expect(r.profitExcedentaire).toBe(0)
    }
  })

  it('impôts couverts négatifs : taux de top-up > TEI minimum (non plafonné, fidèle GloBE)', () => {
    const profit = 1_000_000
    const r = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: -profit * TEI_MIN })
    expectClose(r.tauxTopUp, 2 * TEI_MIN, 1e-9)
    expectClose(r.topUp, 2 * TEI_MIN * profit)
  })

  it('exclusion de substance : le top-up ne porte que sur le profit excédentaire', () => {
    const profit = 10_000_000
    const substance = { masseSalariale: 4_000_000, actifsCorporels: 2_000_000 }
    const exclusionAttendue =
      SUBSTANCE.pctMasseSalariale * substance.masseSalariale +
      SUBSTANCE.pctActifsCorporels * substance.actifsCorporels
    const r = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: 0, substance })
    expectClose(r.exclusionSubstance, exclusionAttendue)
    expectClose(r.profitExcedentaire, profit - exclusionAttendue)
    expectClose(r.topUp, TEI_MIN * (profit - exclusionAttendue))
  })

  it('exclusion de substance supérieure au profit : profit excédentaire plancher 0, top-up nul', () => {
    const r = topUpJuridiction({
      profitAvantImpot: 100_000,
      impotsCouverts: 0,
      substance: { masseSalariale: 10_000_000, actifsCorporels: 10_000_000 },
    })
    expect(r.profitExcedentaire).toBe(0)
    expect(r.topUp).toBe(0)
  })

  it('substance négative : clampée à 0 (pas d’exclusion négative)', () => {
    const r = topUpJuridiction({
      profitAvantImpot: 1_000_000,
      impotsCouverts: 0,
      substance: { masseSalariale: -5_000_000, actifsCorporels: -1 },
    })
    expect(r.exclusionSubstance).toBe(0)
    expectClose(r.topUp, TEI_MIN * 1_000_000)
  })
})

describe('topUpGroupe — agrégation par juridiction', () => {
  it('groupe sous le seuil de CA : hors champ, top-up nul, aucune juridiction', () => {
    const r = topUpGroupe({
      caConsolideAnnuel: SEUIL_CA - 1,
      entites: [{ pays: 'MA', profitAvantImpot: 10_000_000, impotsCouverts: 0 }],
    })
    expect(r).toEqual({ assujetti: false, topUpTotal: 0, parJuridiction: [] })
  })

  it('deux entités du même pays : profits et impôts agrégés AVANT le calcul du TEI', () => {
    // Entité A : profit 1 M, impôts 0 (TEI 0 %) ; entité B : profit 1 M, impôts 300 k (TEI 30 %).
    // Agrégé : profit 2 M, impôts 300 k → TEI 15 % → top-up nul (alors qu'entité par entité,
    // A seule aurait généré un top-up).
    const r = topUpGroupe({
      caConsolideAnnuel: SEUIL_CA,
      entites: [
        { pays: 'PL', profitAvantImpot: 1_000_000, impotsCouverts: 0 },
        { pays: 'PL', profitAvantImpot: 1_000_000, impotsCouverts: 2 * TEI_MIN * 1_000_000 },
      ],
    })
    expect(r.assujetti).toBe(true)
    expect(r.parJuridiction).toHaveLength(1)
    expectClose(r.parJuridiction[0]?.resultat.tei ?? Number.NaN, TEI_MIN, 1e-9)
    expectClose(r.topUpTotal, 0, 1e-6)
  })

  it('juridictions mixtes : total = Σ des top-up, juridiction déficitaire inerte', () => {
    const profitMA = 5_000_000
    const teiMA = TEI_MIN / 3
    const r = topUpGroupe({
      caConsolideAnnuel: SEUIL_CA,
      entites: [
        { pays: 'MA', profitAvantImpot: profitMA, impotsCouverts: teiMA * profitMA },
        { pays: 'DE', profitAvantImpot: -2_000_000, impotsCouverts: 0 },
        { pays: 'FR', profitAvantImpot: 1_000_000, impotsCouverts: 2 * TEI_MIN * 1_000_000 },
      ],
    })
    expect(r.parJuridiction).toHaveLength(3)
    expectClose(r.topUpTotal, (TEI_MIN - teiMA) * profitMA)
  })

  it('déterminisme (R6) : ordre canonique des pays quelle que soit l’entrée', () => {
    const entites = [
      { pays: 'CN' as const, profitAvantImpot: 1_000_000, impotsCouverts: 0 },
      { pays: 'DE' as const, profitAvantImpot: 1_000_000, impotsCouverts: 0 },
    ]
    const r1 = topUpGroupe({ caConsolideAnnuel: SEUIL_CA, entites })
    const r2 = topUpGroupe({ caConsolideAnnuel: SEUIL_CA, entites: [...entites].reverse() })
    expect(r1).toEqual(r2)
    expect(r1.parJuridiction.map((j) => j.pays)).toEqual(['DE', 'CN'])
  })
})

describe('propriétés (fast-check)', () => {
  it('propriété : top-up nul ⟺ TEI ≥ TEI minimum (profit > 0, sans substance)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 1e9, noNaN: true }),
        fc.double({ min: 0, max: 0.5, noNaN: true }),
        (profit, tei) => {
          const r = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: tei * profit })
          return (r.topUp === 0) === (r.tei >= TEI_MIN)
        },
      ),
      { numRuns: 300 },
    )
  })

  it('propriété : 0 ≤ top-up ≤ TEI minimum × profit (impôts couverts ≥ 0)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 1e9, noNaN: true }),
        fc.double({ min: 0, max: 1e8, noNaN: true }),
        fc.double({ min: 0, max: 1e9, noNaN: true }),
        fc.double({ min: 0, max: 1e9, noNaN: true }),
        (profit, impots, masseSalariale, actifsCorporels) => {
          const r = topUpJuridiction({
            profitAvantImpot: profit,
            impotsCouverts: impots,
            substance: { masseSalariale, actifsCorporels },
          })
          return r.topUp >= 0 && r.topUp <= TEI_MIN * profit + 1e-6
        },
      ),
      { numRuns: 300 },
    )
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('topUpGroupe laisse ses entrées gelées intactes', () => {
    const entites = Object.freeze([
      Object.freeze({ pays: 'MA' as const, profitAvantImpot: 1_000_000, impotsCouverts: 0 }),
    ])
    expect(() =>
      topUpGroupe({ caConsolideAnnuel: SEUIL_CA, entites: entites as never }),
    ).not.toThrow()
    expect(entites[0]).toEqual({ pays: 'MA', profitAvantImpot: 1_000_000, impotsCouverts: 0 })
  })
})
