import { describe, it, expect } from 'vitest'
import {
  tauxPatronal,
  coutEmployeur,
  coutApprenti,
  primeFinCDD,
  deductionHeuresSupp,
  coutInterim,
  contributionRuptureConventionnelle,
} from '../../../src/engine/fiscal/salaryCost'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const SMIC = LEGAL_FR_2026.salaries.smic.mensuelBrut

describe('Taux patronal — courbe 2026 (A6)', () => {
  it('au SMIC ≈ 10,5 %', () => {
    expect(tauxPatronal(SMIC)).toBeCloseTo(0.105, 2)
  })

  it('sous le SMIC → clamp au premier point', () => {
    expect(tauxPatronal(0.8 * SMIC)).toBeCloseTo(0.105, 6)
  })

  it('à 1,3 SMIC ≈ 27,5 %', () => {
    expect(Math.abs(tauxPatronal(1.3 * SMIC) - 0.275)).toBeLessThanOrEqual(0.02)
  })

  it('interpolation linéaire à 1,05 SMIC', () => {
    expect(tauxPatronal(1.05 * SMIC)).toBeCloseTo(0.1325, 4)
  })

  it('à 2 SMIC et 3 SMIC → plateau', () => {
    expect(tauxPatronal(2 * SMIC)).toBeCloseTo(0.42, 6)
    expect(tauxPatronal(3 * SMIC)).toBeCloseTo(0.42, 6)
  })
})

describe('Coût employeur (A6)', () => {
  it('brut 2 500 € : coutTotal > brut > net et décomposition cohérente', () => {
    const r = coutEmployeur({ brutMensuel: 2_500, effectif: 10 })
    expect(r.coutTotal).toBeGreaterThan(r.brut)
    expect(r.brut).toBeGreaterThan(r.net)
    expect(r.net).toBeGreaterThan(0)
    expectClose(r.net, 1_950)
    expectClose(r.chargesSalariales, 550)
    expectClose(r.coutTotal, r.brut + r.chargesPatronales)
    expectClose(r.chargesPatronales, r.brut * r.tauxPatronal)
  })
})

describe('Apprenti (A6)', () => {
  it('année 1, effectif 10 → aide 5 000/12 et zéro charge salariale', () => {
    const r = coutApprenti({ anneeContrat: 1, effectif: 10 })
    expectClose(r.remunerationBrute, 783.9)
    expect(r.chargesSalariales).toBe(0)
    expectClose(r.aideMensuelle, 416.67)
    expectClose(r.coutMensuelNet, 449.55)
  })

  it('année 1, effectif 250 → pas d’aide', () => {
    const r = coutApprenti({ anneeContrat: 1, effectif: 250 })
    expect(r.aideMensuelle).toBe(0)
    expectClose(r.coutMensuelNet, 866.21)
  })

  it('année 3 → rému au-delà du plafond d’exo, charges salariales sur l’excédent', () => {
    const r = coutApprenti({ anneeContrat: 3, effectif: 10 })
    expectClose(r.remunerationBrute, 1_221.43)
    expectClose(r.chargesSalariales, 68.18)
    expect(r.aideMensuelle).toBe(0)
  })
})

describe('CDD, heures supp, intérim, rupture conventionnelle (A6)', () => {
  it('prime de fin de CDD : 10 % des bruts versés', () => {
    expectClose(primeFinCDD(10_000), 1_000)
  })

  it('déduction HS : effectif < 20 → 1,50 €/h, sinon 0', () => {
    expectClose(deductionHeuresSupp({ heures: 20, effectif: 10 }), 30)
    expect(deductionHeuresSupp({ heures: 20, effectif: 20 })).toBe(0)
    expect(deductionHeuresSupp({ heures: 20, effectif: 25 })).toBe(0)
  })

  it('intérim : coefficient par défaut 2,0 ou explicite', () => {
    expectClose(coutInterim(2_000), 4_000)
    expectClose(coutInterim(2_000, 1.8), 3_600)
  })

  it('rupture conventionnelle : contribution patronale 40 % de l’indemnité', () => {
    expectClose(contributionRuptureConventionnelle(5_000), 2_000)
  })
})
