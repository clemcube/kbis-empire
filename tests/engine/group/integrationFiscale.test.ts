import { describe, expect, it } from 'vitest'
import {
  eligibleIntegration,
  dividendeIntragroupeIntegre,
  resultatEnsemble,
  optionIntegration,
} from '../../../src/engine/group/integrationFiscale'
import { expectClose } from '../../helpers'

describe('intégration fiscale — éligibilité (95 %)', () => {
  it('éligible exactement à la borne : détention 95 %', () => {
    expect(eligibleIntegration({ detentionPct: 0.95 })).toBe(true)
  })

  it('inéligible juste sous la borne (94,99 %)', () => {
    expect(eligibleIntegration({ detentionPct: 0.9499 })).toBe(false)
  })
})

describe('intégration fiscale — dividende intragroupe (QPFC 1 %)', () => {
  it('dividende 250 000 → QPFC 2 500 = base imposable', () => {
    const r = dividendeIntragroupeIntegre({ dividende: 250_000 })
    expectClose(r.qpfc, 2_500)
    expectClose(r.baseImposable, 2_500)
  })

  it('dividende négatif → zéro (clamp)', () => {
    expect(dividendeIntragroupeIntegre({ dividende: -10_000 })).toEqual({
      qpfc: 0,
      baseImposable: 0,
    })
  })
})

describe('intégration fiscale — résultat d’ensemble', () => {
  it('2 profits + 1 déficit : somme algébrique, déficit intégralement imputé', () => {
    const r = resultatEnsemble({
      resultats: [
        { societeId: 'holding', resultatFiscal: 300_000 },
        { societeId: 'fille-a', resultatFiscal: 100_000 },
        { societeId: 'fille-b', resultatFiscal: -150_000 },
      ],
      pmeEligible: false,
    })
    expectClose(r.resultatEnsemble, 250_000)
    expectClose(r.deficitsImputes, 150_000)
    expectClose(r.isGroupe, 62_500) // 250 000 × 25 % (taux normal)
  })

  it('groupe PME : barème 15 % jusqu’à 42 500 puis 25 % via calcIS', () => {
    const r = resultatEnsemble({
      resultats: [{ societeId: 'holding', resultatFiscal: 100_000 }],
      pmeEligible: true,
    })
    expectClose(r.isGroupe, 42_500 * 0.15 + 57_500 * 0.25) // 20 750
  })

  it('déficits > profits : résultat d’ensemble négatif, IS nul, imputation plafonnée aux profits', () => {
    const r = resultatEnsemble({
      resultats: [
        { societeId: 'fille-a', resultatFiscal: 100_000 },
        { societeId: 'fille-b', resultatFiscal: -300_000 },
      ],
      pmeEligible: true,
    })
    expectClose(r.resultatEnsemble, -200_000)
    expectClose(r.deficitsImputes, 100_000)
    expect(r.isGroupe).toBe(0)
  })

  it('aucun profit : rien à imputer, IS nul', () => {
    const r = resultatEnsemble({
      resultats: [
        { societeId: 'fille-a', resultatFiscal: -50_000 },
        { societeId: 'fille-b', resultatFiscal: -20_000 },
      ],
      pmeEligible: true,
    })
    expectClose(r.resultatEnsemble, -70_000)
    expect(r.deficitsImputes).toBe(0)
    expect(r.isGroupe).toBe(0)
  })

  it('périmètre vide : tout à zéro', () => {
    expect(resultatEnsemble({ resultats: [], pmeEligible: true })).toEqual({
      resultatEnsemble: 0,
      deficitsImputes: 0,
      isGroupe: 0,
    })
  })

  it('pureté : ne mute pas son entrée (gelée)', () => {
    const resultats = Object.freeze([
      Object.freeze({ societeId: 'a', resultatFiscal: 10_000 }),
      Object.freeze({ societeId: 'b', resultatFiscal: -5_000 }),
    ]) as unknown as { societeId: string; resultatFiscal: number }[]
    expect(() => resultatEnsemble({ resultats, pmeEligible: true })).not.toThrow()
  })
})

describe('intégration fiscale — option 5 ans', () => {
  it('année de l’option : active, 5 ans restants', () => {
    expect(optionIntegration({ anneeOption: 2026, anneeCourante: 2026 })).toEqual({
      active: true,
      anneesRestantes: 5,
    })
  })

  it('dernière année couverte (option + 4) : active, 1 an restant', () => {
    expect(optionIntegration({ anneeOption: 2026, anneeCourante: 2030 })).toEqual({
      active: true,
      anneesRestantes: 1,
    })
  })

  it('au terme (option + 5) : expirée', () => {
    expect(optionIntegration({ anneeOption: 2026, anneeCourante: 2031 })).toEqual({
      active: false,
      anneesRestantes: 0,
    })
  })

  it('avant l’année d’option : inactive', () => {
    expect(optionIntegration({ anneeOption: 2026, anneeCourante: 2025 })).toEqual({
      active: false,
      anneesRestantes: 0,
    })
  })
})
