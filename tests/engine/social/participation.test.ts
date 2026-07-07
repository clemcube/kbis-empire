import { describe, expect, it } from 'vitest'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import {
  calculParticipation,
  plafondsAbondement,
  repartitionParticipation,
  tauxForfaitSocial,
} from '../../../src/engine/social/participation'
import { seuilEffectif } from '../../../src/engine/social/thresholds'
import { expectClose } from '../../helpers'

const S50 = seuilEffectif('s50')
const S250 = seuilEffectif('s250')

describe('calculParticipation (A12 — réserve spéciale de participation)', () => {
  it('B exactement égal à la rémunération des capitaux propres → RSP nulle', () => {
    const capitauxPropres = 800_000
    const r = calculParticipation({
      beneficeNetFiscal: GROWTH_2026.participation.tauxRemunerationCapitauxPropres * capitauxPropres,
      capitauxPropres,
      salaires: 500_000,
      valeurAjoutee: 900_000,
    })
    expect(r.rsp).toBe(0)
  })

  it('B sous la rémunération des capitaux propres → RSP nulle, jamais négative', () => {
    const r = calculParticipation({
      beneficeNetFiscal: 10_000,
      capitauxPropres: 1_000_000,
      salaires: 600_000,
      valeurAjoutee: 1_000_000,
    })
    expect(r.rsp).toBe(0)
  })

  it('valeur ajoutée nulle → RSP nulle (pas de division par zéro)', () => {
    const r = calculParticipation({
      beneficeNetFiscal: 200_000,
      capitauxPropres: 100_000,
      salaires: 300_000,
      valeurAjoutee: 0,
    })
    expect(r.rsp).toBe(0)
  })

  it('valeur ajoutée négative → RSP nulle', () => {
    const r = calculParticipation({
      beneficeNetFiscal: 200_000,
      capitauxPropres: 100_000,
      salaires: 300_000,
      valeurAjoutee: -50_000,
    })
    expect(r.rsp).toBe(0)
  })

  it('cas nominal : B=300 000, C=1 000 000, S/VA=0,5 → RSP = ½×250 000×0,5 = 62 500', () => {
    const r = calculParticipation({
      beneficeNetFiscal: 300_000,
      capitauxPropres: 1_000_000,
      salaires: 700_000,
      valeurAjoutee: 1_400_000,
    })
    expectClose(r.rsp, 62_500)
  })
})

describe('tauxForfaitSocial (A12 — effectifs dérivés des seuils ±1)', () => {
  it(`participation sous le seuil s50 (effectif ${S50 - 1}) → 0`, () => {
    expect(tauxForfaitSocial({ dispositif: 'PARTICIPATION', effectif: S50 - 1 })).toBe(0)
  })

  it(`participation au seuil s50 (effectif ${S50}) → taux par défaut 20 %`, () => {
    expect(tauxForfaitSocial({ dispositif: 'PARTICIPATION', effectif: S50 })).toBe(0.2)
  })

  it(`intéressement entre s50 et s250 exclu (effectifs ${S50} et ${S250 - 1}) → 0`, () => {
    expect(tauxForfaitSocial({ dispositif: 'INTERESSEMENT', effectif: S50 })).toBe(0)
    expect(tauxForfaitSocial({ dispositif: 'INTERESSEMENT', effectif: S250 - 1 })).toBe(0)
  })

  it(`intéressement au seuil s250 (effectif ${S250}) → taux par défaut 20 %`, () => {
    expect(tauxForfaitSocial({ dispositif: 'INTERESSEMENT', effectif: S250 })).toBe(0.2)
  })

  it(`intéressement sous s50 (effectif ${S50 - 1}) → 0`, () => {
    expect(tauxForfaitSocial({ dispositif: 'INTERESSEMENT', effectif: S50 - 1 })).toBe(0)
  })
})

describe('plafondsAbondement (A12 — % du PASS)', () => {
  it('PASS 2026 → PEE 3 844,80 € et PERCO 7 689,60 €', () => {
    const r = plafondsAbondement(LEGAL_FR_2026.salaries.pass.annuel)
    expectClose(r.pee, 3_844.8)
    expectClose(r.perco, 7_689.6)
  })

  it('proportionnel au PASS fourni (double PASS → plafonds doublés)', () => {
    const pass = LEGAL_FR_2026.salaries.pass.annuel
    const simple = plafondsAbondement(pass)
    const double = plafondsAbondement(2 * pass)
    expectClose(double.pee, 2 * simple.pee)
    expectClose(double.perco, 2 * simple.perco)
  })
})

describe('repartitionParticipation (APPROX répartition uniforme)', () => {
  it('RSP 52 500 € pour 100 salariés → 525 € par salarié', () => {
    expectClose(repartitionParticipation({ rsp: 52_500, effectif: 100 }).parSalarie, 525)
  })

  it('effectif nul → 0 (pas de division par zéro)', () => {
    expect(repartitionParticipation({ rsp: 52_500, effectif: 0 }).parSalarie).toBe(0)
  })
})
