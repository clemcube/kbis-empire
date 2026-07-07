// P5 — M&A : cible seedée déterministe (prix ± 20 %, squelettes 30 %), due diligence par
// budget, négociation à 90 % avec earn-out, GAP clampée à la fenêtre légale, contrôle des
// concentrations (4 combinaisons + seuils exacts), intégration post-acquisition bornée.
import { describe, expect, it } from 'vitest'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { createRng } from '../../../src/engine/rng'
import { multiplesSectoriels } from '../../../src/engine/finance/valuation'
import {
  activerGarantieActifPassif,
  controleConcentrations,
  dueDiligence,
  genererCible,
  integrationPostAcquisition,
  negocierAcquisition,
} from '../../../src/engine/group/manda'
import type { CibleMA } from '../../../src/engine/group/manda'
import { expectClose } from '../../helpers'

function cibleDeTest(surcharges: Partial<CibleMA> = {}): CibleMA {
  return {
    id: 'cible-test',
    nom: 'Cible de test',
    archetypeId: 'boulangerie',
    ebitdaAnnuel: 500_000,
    prixDemande: 2_000_000,
    squelettesCaches: { passifFiscal: 300_000, litigePrudhomal: 150_000 },
    ...surcharges,
  }
}

describe('genererCible', () => {
  it('même seed ⇒ même cible (déterminisme R6) ; seeds différents ⇒ prix différents', () => {
    const a = genererCible({ rng: createRng(42), archetypeId: 'boulangerie', ebitdaVendeur: 400_000 })
    const b = genererCible({ rng: createRng(42), archetypeId: 'boulangerie', ebitdaVendeur: 400_000 })
    const c = genererCible({ rng: createRng(43), archetypeId: 'boulangerie', ebitdaVendeur: 400_000 })
    expect(a).toEqual(b)
    expect(a.prixDemande).not.toBe(c.prixDemande)
  })

  it('prix demandé ∈ multiple sectoriel × EBITDA × [0,8 ; 1,2] ; EBITDA et archétype conservés', () => {
    const multiple = multiplesSectoriels('boulangerie')
    for (let seed = 1; seed <= 50; seed++) {
      const cible = genererCible({ rng: createRng(seed), archetypeId: 'boulangerie', ebitdaVendeur: 400_000 })
      const base = 400_000 * multiple
      expect(cible.prixDemande).toBeGreaterThanOrEqual(base * 0.8)
      expect(cible.prixDemande).toBeLessThanOrEqual(base * 1.2)
      expect(cible.ebitdaAnnuel).toBe(400_000)
      expect(cible.archetypeId).toBe('boulangerie')
      expect(cible.id).toMatch(/^cible-\d{6}$/)
      expect(cible.nom.length).toBeGreaterThan(0)
    }
  })

  it('squelettes : présents ~30 % du temps (chacun), montants ∈ [5 % ; 25 %] du prix demandé', () => {
    let avecPassif = 0
    let avecLitige = 0
    for (let seed = 1; seed <= 400; seed++) {
      const cible = genererCible({ rng: createRng(seed), archetypeId: 'saas-b2b', ebitdaVendeur: 1_000_000 })
      for (const montant of [cible.squelettesCaches.passifFiscal, cible.squelettesCaches.litigePrudhomal]) {
        if (montant !== undefined) {
          expect(montant).toBeGreaterThanOrEqual(cible.prixDemande * 0.05)
          expect(montant).toBeLessThanOrEqual(cible.prixDemande * 0.25)
        }
      }
      if (cible.squelettesCaches.passifFiscal !== undefined) avecPassif++
      if (cible.squelettesCaches.litigePrudhomal !== undefined) avecLitige++
    }
    expect(avecPassif).toBeGreaterThanOrEqual(80)
    expect(avecPassif).toBeLessThanOrEqual(160)
    expect(avecLitige).toBeGreaterThanOrEqual(80)
    expect(avecLitige).toBeLessThanOrEqual(160)
  })
})

describe('dueDiligence', () => {
  it('fiabilité : 0,4 à budget nul, 0,9 dès 1,5 % du prix, interpolation entre les deux', () => {
    const cible = cibleDeTest()
    expectClose(dueDiligence({ cible, budgetAudit: 0, rng: createRng(1) }).fiabilite, 0.4, 1e-9)
    const budgetPlein = cible.prixDemande * 0.015
    expectClose(dueDiligence({ cible, budgetAudit: budgetPlein, rng: createRng(1) }).fiabilite, 0.9, 1e-9)
    expectClose(dueDiligence({ cible, budgetAudit: budgetPlein * 10, rng: createRng(1) }).fiabilite, 0.9, 1e-9)
    expectClose(dueDiligence({ cible, budgetAudit: budgetPlein / 2, rng: createRng(1) }).fiabilite, 0.65, 1e-9)
  })

  it('budget élevé révèle ~90 % des squelettes, budget nul ~40 % (statistique seedée)', () => {
    const cible = cibleDeTest()
    const budgetPlein = cible.prixDemande * 0.015
    let revelesPlein = 0
    let revelesNul = 0
    for (let seed = 1; seed <= 300; seed++) {
      const plein = dueDiligence({ cible, budgetAudit: budgetPlein, rng: createRng(seed) })
      const nul = dueDiligence({ cible, budgetAudit: 0, rng: createRng(seed) })
      if (plein.squelettesReveles.includes('passifFiscal')) revelesPlein++
      if (nul.squelettesReveles.includes('passifFiscal')) revelesNul++
    }
    expect(revelesPlein / 300).toBeGreaterThanOrEqual(0.8)
    expect(revelesNul / 300).toBeGreaterThanOrEqual(0.25)
    expect(revelesNul / 300).toBeLessThanOrEqual(0.55)
    expect(revelesPlein).toBeGreaterThan(revelesNul)
  })

  it('ne révèle que des squelettes existants — cible saine → aucune révélation', () => {
    const saine = cibleDeTest({ squelettesCaches: {} })
    const r = dueDiligence({ cible: saine, budgetAudit: 1_000_000, rng: createRng(7) })
    expect(r.squelettesReveles).toEqual([])
    const partielle = cibleDeTest({ squelettesCaches: { passifFiscal: 100_000 } })
    for (let seed = 1; seed <= 20; seed++) {
      const reveles = dueDiligence({ cible: partielle, budgetAudit: 1_000_000, rng: createRng(seed) }).squelettesReveles
      expect(reveles.every((type) => type === 'passifFiscal')).toBe(true)
    }
  })

  it('pureté : la cible (gelée) n’est pas mutée', () => {
    const cible = cibleDeTest()
    Object.freeze(cible.squelettesCaches)
    Object.freeze(cible)
    const avant = structuredClone(cible)
    dueDiligence({ cible, budgetAudit: 50_000, rng: createRng(3) })
    negocierAcquisition({ cible, offre: cible.prixDemande, earnOutPct: 0.2, rng: createRng(3) })
    expect(cible).toEqual(avant)
  })
})

describe('negocierAcquisition', () => {
  const cible = cibleDeTest()

  it('offre à 89 % du prix demandé → refusée (prixFinal 0, cash 0, pas d’earn-out)', () => {
    const r = negocierAcquisition({ cible, offre: cible.prixDemande * 0.89, rng: createRng(1) })
    expect(r.accepte).toBe(false)
    expect(r.prixFinal).toBe(0)
    expect(r.cashUpfront).toBe(0)
    expect(r.earnOut).toBeNull()
  })

  it('offre exactement à 90 % → acceptée au prix offert', () => {
    const offre = cible.prixDemande * 0.9
    const r = negocierAcquisition({ cible, offre, rng: createRng(1) })
    expect(r.accepte).toBe(true)
    expect(r.prixFinal).toBe(offre)
    expect(r.cashUpfront).toBe(offre)
    expect(r.earnOut).toBeNull()
  })

  it('earn-out 30 % → cash au closing réduit à 70 % du prix, durée seedée dans les bornes design', () => {
    const r = negocierAcquisition({ cible, offre: cible.prixDemande, earnOutPct: 0.3, rng: createRng(5) })
    expect(r.accepte).toBe(true)
    expect(r.earnOut).not.toBeNull()
    expectClose(r.cashUpfront, r.prixFinal * 0.7, 1e-6)
    expect(r.cashUpfront).toBeLessThan(r.prixFinal)
    expect(r.earnOut!.pct).toBe(0.3)
    expect(r.earnOut!.dureeMois).toBeGreaterThanOrEqual(12)
    expect(r.earnOut!.dureeMois).toBeLessThanOrEqual(24)
  })

  it('earn-out demandé à 90 % → clampé au plafond design 50 %', () => {
    const r = negocierAcquisition({ cible, offre: cible.prixDemande, earnOutPct: 0.9, rng: createRng(5) })
    expect(r.earnOut!.pct).toBe(0.5)
    expectClose(r.cashUpfront, r.prixFinal * 0.5, 1e-6)
  })
})

describe('activerGarantieActifPassif', () => {
  const gap = { plafondPctPrix: 0.2, prixAcquisition: 1_000_000, dureeMois: 24 }

  it('passif sous le plafond → indemnisation intégrale ; dernier mois de la fenêtre inclus', () => {
    const r = activerGarantieActifPassif({ passifRevele: 100_000, moisApresClosing: 24, gap })
    expect(r.active).toBe(true)
    expectClose(r.indemnisation, 100_000)
  })

  it('durée négociée clampée à la fenêtre légale : 60 mois → 36 ; 6 mois → 12', () => {
    const gapLong = { ...gap, dureeMois: 60 }
    expect(activerGarantieActifPassif({ passifRevele: 50_000, moisApresClosing: 40, gap: gapLong }).active).toBe(false)
    expect(activerGarantieActifPassif({ passifRevele: 50_000, moisApresClosing: 36, gap: gapLong }).active).toBe(true)
    const gapCourt = { ...gap, dureeMois: 6 }
    const r = activerGarantieActifPassif({ passifRevele: 50_000, moisApresClosing: 10, gap: gapCourt })
    expect(r.active).toBe(true)
    expectClose(r.indemnisation, 50_000)
  })

  it('aucun passif révélé → garantie inerte', () => {
    const r = activerGarantieActifPassif({ passifRevele: 0, moisApresClosing: 6, gap })
    expect(r.active).toBe(false)
    expect(r.indemnisation).toBe(0)
  })
})

describe('controleConcentrations', () => {
  const seuils = GROWTH_2026.holdings.controleConcentrations

  it('CA mondial > 150 M ET 2 parties > 50 M en France → notification requise', () => {
    expect(
      controleConcentrations({ caMondialCumule: 200_000_000, caFranceParties: [60_000_000, 55_000_000] })
        .notificationRequise,
    ).toBe(true)
  })

  it('CA mondial sous le seuil → pas de notification (même avec 2 parties > 50 M France)', () => {
    expect(
      controleConcentrations({ caMondialCumule: 100_000_000, caFranceParties: [60_000_000, 55_000_000] })
        .notificationRequise,
    ).toBe(false)
  })

  it('une seule partie > 50 M en France → pas de notification (même à 200 M mondial)', () => {
    expect(
      controleConcentrations({ caMondialCumule: 200_000_000, caFranceParties: [60_000_000, 40_000_000] })
        .notificationRequise,
    ).toBe(false)
  })

  it('aucun seuil franchi → pas de notification ; seuils exactement atteints (stricts) → non plus', () => {
    expect(
      controleConcentrations({ caMondialCumule: 100_000_000, caFranceParties: [40_000_000, 30_000_000] })
        .notificationRequise,
    ).toBe(false)
    expect(
      controleConcentrations({
        caMondialCumule: seuils.caMondialCumule,
        caFranceParties: [seuils.caFranceParPartie, seuils.caFranceParPartie],
      }).notificationRequise,
    ).toBe(false)
  })
})

describe('integrationPostAcquisition', () => {
  it('sans synergies ni choc → facteur 1 ; synergies 10 % → 1,1 ; choc plein → 0,8', () => {
    expectClose(integrationPostAcquisition({ synergiesPct: 0, chocCulture: 0 }).facteurEbitdaCombine, 1, 1e-9)
    expectClose(integrationPostAcquisition({ synergiesPct: 0.1, chocCulture: 0 }).facteurEbitdaCombine, 1.1, 1e-9)
    expectClose(integrationPostAcquisition({ synergiesPct: 0, chocCulture: 1 }).facteurEbitdaCombine, 0.8, 1e-9)
  })

  it('bornes design : synergies clampées à +30 %, choc clampé à 1 → facteur ∈ [0,8 ; 1,3]', () => {
    expectClose(integrationPostAcquisition({ synergiesPct: 5, chocCulture: 0 }).facteurEbitdaCombine, 1.3, 1e-9)
    expectClose(integrationPostAcquisition({ synergiesPct: -2, chocCulture: 3 }).facteurEbitdaCombine, 0.8, 1e-9)
    for (const synergiesPct of [0, 0.15, 0.3, 1]) {
      for (const chocCulture of [0, 0.5, 1, 2]) {
        const { facteurEbitdaCombine } = integrationPostAcquisition({ synergiesPct, chocCulture })
        expect(facteurEbitdaCombine).toBeGreaterThanOrEqual(0.8)
        expect(facteurEbitdaCombine).toBeLessThanOrEqual(1.3)
      }
    }
  })
})
