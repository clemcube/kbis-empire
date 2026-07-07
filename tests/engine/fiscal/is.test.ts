import { describe, expect, it } from 'vitest'
import { acomptesIS, calcIS, eligibleTauxReduitIS } from '../../../src/engine/fiscal/is'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const IS = LEGAL_FR_2026.is
const conditions = IS.conditionsTauxReduit

describe('calcIS', () => {
  it('bénéfice nul ou négatif → tout à 0', () => {
    expect(calcIS({ benefice: 0, pmeEligible: true })).toEqual({ impot: 0, partTauxReduit: 0, partTauxNormal: 0 })
    expect(calcIS({ benefice: -12_000, pmeEligible: false })).toEqual({ impot: 0, partTauxReduit: 0, partTauxNormal: 0 })
  })

  it('PME sous le plafond → tout au taux réduit', () => {
    const benefice = IS.plafondTauxReduit / 2
    const r = calcIS({ benefice, pmeEligible: true })
    expectClose(r.impot, benefice * IS.tauxReduit)
    expectClose(r.partTauxReduit, benefice * IS.tauxReduit)
    expect(r.partTauxNormal).toBe(0)
  })

  it('PME au plafond exact → plafond × taux réduit, rien au taux normal', () => {
    const r = calcIS({ benefice: IS.plafondTauxReduit, pmeEligible: true })
    expectClose(r.impot, IS.plafondTauxReduit * IS.tauxReduit)
    expect(r.partTauxNormal).toBe(0)
  })

  it('PME au-dessus du plafond → deux tranches, impot = partTauxReduit + partTauxNormal', () => {
    const depassement = 10_000
    const r = calcIS({ benefice: IS.plafondTauxReduit + depassement, pmeEligible: true })
    expectClose(r.partTauxReduit, IS.plafondTauxReduit * IS.tauxReduit)
    expectClose(r.partTauxNormal, depassement * IS.tauxNormal)
    expectClose(r.impot, r.partTauxReduit + r.partTauxNormal)
  })

  it('continuité au plafond : impot(plafond+1) − impot(plafond) < 1', () => {
    const auPlafond = calcIS({ benefice: IS.plafondTauxReduit, pmeEligible: true })
    const juste_au_dessus = calcIS({ benefice: IS.plafondTauxReduit + 1, pmeEligible: true })
    expect(juste_au_dessus.impot - auPlafond.impot).toBeLessThan(1)
    expect(juste_au_dessus.impot).toBeGreaterThan(auPlafond.impot)
  })

  it('non-PME → tout au taux normal même sous le plafond', () => {
    const benefice = IS.plafondTauxReduit / 2
    const r = calcIS({ benefice, pmeEligible: false })
    expect(r.partTauxReduit).toBe(0)
    expectClose(r.partTauxNormal, benefice * IS.tauxNormal)
    expectClose(r.impot, benefice * IS.tauxNormal)
  })
})

describe('eligibleTauxReduitIS', () => {
  const eligible = {
    ca: conditions.caMax,
    capitalEntierementLibere: true,
    detentionPersonnesPhysiques: conditions.detentionPersonnesPhysiquesMin,
  }

  it('les 3 conditions remplies (aux bornes exactes) → true', () => {
    expect(eligibleTauxReduitIS(eligible)).toBe(true)
  })

  it('CA au-delà du plafond → false', () => {
    expect(eligibleTauxReduitIS({ ...eligible, ca: conditions.caMax + 1 })).toBe(false)
  })

  it('capital non entièrement libéré → false', () => {
    expect(eligibleTauxReduitIS({ ...eligible, capitalEntierementLibere: false })).toBe(false)
  })

  it('détention par personnes physiques sous le minimum → false', () => {
    expect(
      eligibleTauxReduitIS({ ...eligible, detentionPersonnesPhysiques: conditions.detentionPersonnesPhysiquesMin - 0.01 }),
    ).toBe(false)
  })
})

describe('acomptesIS', () => {
  it('IS N-1 sous le seuil de dispense → aucun acompte', () => {
    expect(acomptesIS(IS.acomptes.dispenseSeuilISN1 - 1)).toEqual([])
    expect(acomptesIS(0)).toEqual([])
  })

  it('IS N-1 au seuil → un acompte par date, chacun = IS N-1 / nombre de dates', () => {
    const isN1 = IS.acomptes.dispenseSeuilISN1
    const acomptes = acomptesIS(isN1)
    expect(acomptes).toHaveLength(IS.acomptes.dates.length)
    for (const acompte of acomptes) expectClose(acompte.montant, isN1 / IS.acomptes.dates.length)
  })

  it('dates dans l’ordre du calendrier légal et somme = IS N-1', () => {
    const isN1 = 20_000
    const acomptes = acomptesIS(isN1)
    expect(acomptes.map((a) => a.date)).toEqual([...IS.acomptes.dates])
    const somme = acomptes.reduce((total, a) => total + a.montant, 0)
    expectClose(somme, isN1)
  })
})
