// Tests organigramme (P4) : candidats déterministes, corrélation compétence↔salaire,
// couverture de délégation, pureté.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import {
  candidatsDirecteurs,
  couvertureDelegation,
  POSTES_DIRECTEURS,
  type Directeur,
  type PosteDirecteur,
} from '../../../src/engine/org/orgchart'

const SMIC_TEST = 1_823.03 // valeur de test — le moteur reçoit le SMIC en paramètre (R1)
const NUM_RUNS = { numRuns: 100 }

function unDirecteur(sur: Partial<Directeur> = {}): Directeur {
  return {
    id: 'dir-test',
    poste: 'COMMERCIAL',
    nom: 'Test Directeur',
    brutMensuel: 6_000,
    competence: 0.7,
    moisEmbauche: 30,
    ...sur,
  }
}

describe('candidatsDirecteurs', () => {
  it('même seed ⇒ mêmes 3 candidats, à l’identique', () => {
    const a = candidatsDirecteurs({ poste: 'RH', rng: createRng(4242).fork('dir'), smicMensuel: SMIC_TEST })
    const b = candidatsDirecteurs({ poste: 'RH', rng: createRng(4242).fork('dir'), smicMensuel: SMIC_TEST })
    expect(a).toHaveLength(3)
    expect(a).toEqual(b)
  })

  it('compétence dans [0.4, 0.95] et salaire dans [3×, 6×] SMIC pour tout poste et tout seed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        fc.constantFrom<PosteDirecteur>(...POSTES_DIRECTEURS),
        (seed, poste) => {
          const candidats = candidatsDirecteurs({ poste, rng: createRng(seed), smicMensuel: SMIC_TEST })
          expect(candidats).toHaveLength(3)
          for (const c of candidats) {
            expect(c.poste).toBe(poste)
            expect(c.competence).toBeGreaterThanOrEqual(0.4)
            expect(c.competence).toBeLessThanOrEqual(0.95)
            // Tolérance ±0.5 € : arrondi à l'euro du salaire demandé.
            expect(c.brutMensuel).toBeGreaterThanOrEqual(3 * SMIC_TEST - 0.5)
            expect(c.brutMensuel).toBeLessThanOrEqual(6 * SMIC_TEST + 0.5)
            expect(c.moisEmbauche).toBe(0)
            expect(c.nom.length).toBeGreaterThan(0)
          }
          expect(new Set(candidats.map((c) => c.id)).size).toBe(3)
        },
      ),
      NUM_RUNS,
    )
  })

  it('compétence et salaire corrélés : un écart de compétence ≥ 0.1 impose un salaire strictement supérieur', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), (seed) => {
        const candidats = candidatsDirecteurs({
          poste: 'FINANCE',
          rng: createRng(seed),
          smicMensuel: SMIC_TEST,
        })
        for (const a of candidats) {
          for (const b of candidats) {
            if (a.competence - b.competence >= 0.1) {
              expect(a.brutMensuel).toBeGreaterThan(b.brutMensuel)
            }
          }
        }
      }),
      NUM_RUNS,
    )
  })

  it('rejette un SMIC invalide (garde-fou)', () => {
    expect(() => candidatsDirecteurs({ poste: 'RH', rng: createRng(1), smicMensuel: 0 })).toThrow()
  })
})

describe('couvertureDelegation', () => {
  it('poste vacant → 0, poste occupé → compétence du directeur', () => {
    const directeurs = [
      unDirecteur({ poste: 'COMMERCIAL', competence: 0.8 }),
      unDirecteur({ id: 'dir-2', poste: 'FINANCE', competence: 0.55 }),
    ]
    const couverture = couvertureDelegation(directeurs)
    expect(couverture.COMMERCIAL).toBe(0.8)
    expect(couverture.FINANCE).toBe(0.55)
    expect(couverture.PRODUCTION).toBe(0)
    expect(couverture.RH).toBe(0)
  })

  it('doublon sur un poste → la meilleure compétence porte la politique', () => {
    const couverture = couvertureDelegation([
      unDirecteur({ poste: 'RH', competence: 0.5 }),
      unDirecteur({ id: 'dir-2', poste: 'RH', competence: 0.9 }),
    ])
    expect(couverture.RH).toBe(0.9)
  })

  it('pur : ne mute pas le tableau de directeurs et couvre toujours les 4 postes', () => {
    const directeurs = [unDirecteur()]
    const avant = structuredClone(directeurs)
    const couverture = couvertureDelegation(directeurs)
    expect(directeurs).toEqual(avant)
    expect(Object.keys(couverture).sort()).toEqual([...POSTES_DIRECTEURS].sort())
    expect(couvertureDelegation([])).toEqual({ COMMERCIAL: 0, PRODUCTION: 0, RH: 0, FINANCE: 0 })
  })
})
