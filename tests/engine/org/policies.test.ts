// Tests politiques de délégation (P4) : décisions bornées et cohérentes
// (AGRESSIF < MARCHE < PREMIUM), convergence du prix, marketing plafonné,
// recrutement conditionné à la trésorerie, qualité d'exécution, déterminisme, pureté.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import { decisionsDepuisPolitiques, type Politiques } from '../../../src/engine/org/policies'
import type { PosteDirecteur } from '../../../src/engine/org/orgchart'

const NUM_RUNS = { numRuns: 100 }

function politiques(sur: Partial<Politiques> = {}): Politiques {
  return {
    pricing: 'MARCHE',
    recrutementCibleETP: 60,
    marketingPctCA: 0.05,
    distributionDividendes: 'AUCUNE',
    ...sur,
  }
}

function etatResume(sur: Partial<Parameters<typeof decisionsDepuisPolitiques>[0]['etatResume']> = {}) {
  return {
    prixReference: 100,
    prixCourant: 100,
    caMensuel: 200_000,
    etpActuels: 55,
    tresoMoisDeCharges: 4,
    ...sur,
  }
}

function couverture(sur: Partial<Record<PosteDirecteur, number>> = {}): Record<PosteDirecteur, number> {
  return { COMMERCIAL: 0.7, PRODUCTION: 0.7, RH: 0.7, FINANCE: 0.7, ...sur }
}

function decide(sur: {
  politiques?: Partial<Politiques>
  etatResume?: Partial<Parameters<typeof decisionsDepuisPolitiques>[0]['etatResume']>
  couverture?: Partial<Record<PosteDirecteur, number>>
  seed?: number
} = {}) {
  return decisionsDepuisPolitiques({
    politiques: politiques(sur.politiques),
    etatResume: etatResume(sur.etatResume),
    couverture: couverture(sur.couverture),
    rng: createRng(sur.seed ?? 2026).fork('politiques'),
  })
}

describe('pricing délégué', () => {
  it('AGRESSIF < MARCHE < PREMIUM pour toute compétence commerciale et tout prix de départ', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 10, max: 1000, noNaN: true }),
        fc.double({ min: 0.5, max: 1.5, noNaN: true }),
        (competence, prixReference, ratioCourant) => {
          const resume = { prixReference, prixCourant: prixReference * ratioCourant }
          const prix = (pricing: Politiques['pricing']) => {
            const d = decide({
              politiques: { pricing },
              etatResume: resume,
              couverture: { COMMERCIAL: competence },
            })
            return d.prixVente ?? resume.prixCourant
          }
          const agressif = prix('AGRESSIF')
          const marche = prix('MARCHE')
          const premium = prix('PREMIUM')
          expect(agressif).toBeLessThan(marche)
          expect(marche).toBeLessThan(premium)
          expect(agressif).toBeGreaterThan(0)
        },
      ),
      NUM_RUNS,
    )
  })

  it('le prix converge vers la cible (−8 % / référence / +10 %) sans jamais la dépasser', () => {
    const d = decide({ politiques: { pricing: 'AGRESSIF' }, etatResume: { prixCourant: 100, prixReference: 100 } })
    expect(d.prixVente).toBeLessThan(100)
    expect(d.prixVente).toBeGreaterThanOrEqual(92) // cible AGRESSIF = 92
    const p = decide({ politiques: { pricing: 'PREMIUM' }, etatResume: { prixCourant: 100, prixReference: 100 } })
    expect(p.prixVente).toBeGreaterThan(100)
    expect(p.prixVente).toBeLessThanOrEqual(110) // cible PREMIUM = 110
  })

  it('un COMMERCIAL compétent exécute le repositionnement plus vite qu’un poste vacant', () => {
    const lent = decide({
      politiques: { pricing: 'PREMIUM' },
      couverture: { COMMERCIAL: 0 },
      etatResume: { prixCourant: 100, prixReference: 100 },
    })
    const rapide = decide({
      politiques: { pricing: 'PREMIUM' },
      couverture: { COMMERCIAL: 1 },
      etatResume: { prixCourant: 100, prixReference: 100 },
    })
    expect(rapide.prixVente ?? 0).toBeGreaterThan(lent.prixVente ?? 0)
  })

  it('prix déjà sur la cible MARCHE → aucune décision de prix (pas de bruit inutile)', () => {
    const d = decide({ politiques: { pricing: 'MARCHE' }, etatResume: { prixCourant: 100, prixReference: 100 } })
    expect(d.prixVente).toBeUndefined()
  })
})

describe('marketing délégué', () => {
  it('budget = pct × CA mensuel, borné au plafond design de 20 % du CA', () => {
    expect(decide({ politiques: { marketingPctCA: 0.05 } }).budgetMarketing).toBeCloseTo(10_000, 6)
    expect(decide({ politiques: { marketingPctCA: 0.9 } }).budgetMarketing).toBeCloseTo(40_000, 6)
    expect(decide({ politiques: { marketingPctCA: -0.1 } }).budgetMarketing).toBeUndefined()
    expect(decide({ politiques: { marketingPctCA: 0.05 }, etatResume: { caMensuel: 0 } }).budgetMarketing).toBeUndefined()
  })
})

describe('recrutement délégué', () => {
  it('aucune embauche si la trésorerie couvre moins de 3 mois de charges', () => {
    const d = decide({ etatResume: { tresoMoisDeCharges: 2.9, etpActuels: 10 }, politiques: { recrutementCibleETP: 60 } })
    expect(d.embauchesETP).toBeUndefined()
  })

  it('aucune embauche à la cible atteinte ou dépassée', () => {
    expect(decide({ etatResume: { etpActuels: 60 } }).embauchesETP).toBeUndefined()
    expect(decide({ etatResume: { etpActuels: 80 } }).embauchesETP).toBeUndefined()
  })

  it('un DRH pointure (compétence 1) embauche 2 ETP/mois, un poste vacant 1 seul', () => {
    const sansRH = decide({ couverture: { RH: 0 }, etatResume: { etpActuels: 40 } })
    const avecRH = decide({ couverture: { RH: 1 }, etatResume: { etpActuels: 40 } })
    expect(sansRH.embauchesETP).toBe(1)
    expect(avecRH.embauchesETP).toBe(2) // rng.next() < 1 : le bonus tombe toujours
  })

  it('les embauches ne dépassent jamais le manque vers la cible', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 100 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        (etpActuels, cible, competenceRH, seed) => {
          const d = decide({
            politiques: { recrutementCibleETP: cible },
            etatResume: { etpActuels },
            couverture: { RH: competenceRH },
            seed,
          })
          const manque = Math.max(0, cible - etpActuels)
          if (d.embauchesETP !== undefined) {
            expect(d.embauchesETP).toBeGreaterThanOrEqual(1)
            expect(d.embauchesETP).toBeLessThanOrEqual(Math.min(manque, 2))
          } else {
            expect(manque).toBe(0)
          }
        },
      ),
      NUM_RUNS,
    )
  })
})

describe('qualité d’exécution, déterminisme et pureté', () => {
  it('qualiteExecution = moyenne pondérée des compétences : 0 sans directeurs, 1 avec 4 pointures, bornée [0,1]', () => {
    expect(decide({ couverture: { COMMERCIAL: 0, PRODUCTION: 0, RH: 0, FINANCE: 0 } }).qualiteExecution).toBe(0)
    expect(decide({ couverture: { COMMERCIAL: 1, PRODUCTION: 1, RH: 1, FINANCE: 1 } }).qualiteExecution).toBeCloseTo(1, 9)
    // Le COMMERCIAL pèse plus lourd que la FINANCE (poids design 0.45 vs 0.15).
    const commercialSeul = decide({ couverture: { COMMERCIAL: 1, PRODUCTION: 0, RH: 0, FINANCE: 0 } })
    const financeSeule = decide({ couverture: { COMMERCIAL: 0, PRODUCTION: 0, RH: 0, FINANCE: 1 } })
    expect(commercialSeul.qualiteExecution).toBeGreaterThan(financeSeule.qualiteExecution)
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (c, p, r, f) => {
          const q = decide({ couverture: { COMMERCIAL: c, PRODUCTION: p, RH: r, FINANCE: f } }).qualiteExecution
          expect(q).toBeGreaterThanOrEqual(0)
          expect(q).toBeLessThanOrEqual(1)
          expect(q).toBeGreaterThanOrEqual(Math.min(c, p, r, f) - 1e-9)
          expect(q).toBeLessThanOrEqual(Math.max(c, p, r, f) + 1e-9)
        },
      ),
      NUM_RUNS,
    )
  })

  it('même seed ⇒ mêmes décisions ; l’entrée n’est jamais mutée', () => {
    const input = {
      politiques: politiques(),
      etatResume: etatResume({ etpActuels: 40 }),
      couverture: couverture({ RH: 0.5 }),
    }
    const avant = structuredClone(input)
    const a = decisionsDepuisPolitiques({ ...input, rng: createRng(777).fork('politiques') })
    const b = decisionsDepuisPolitiques({ ...input, rng: createRng(777).fork('politiques') })
    expect(a).toEqual(b)
    expect(input).toEqual(avant)
  })
})
