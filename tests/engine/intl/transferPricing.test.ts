// Tests unitaires prix de transfert (annexe A15). Toutes les valeurs de test dérivent de
// INTL_2026.prixTransfert (R1).
import { describe, expect, it } from 'vitest'
import { INTL_2026 } from '../../../src/data/countries2026'
import {
  bornesPleineConcurrence,
  documentationPrixTransfertRequise,
  ecartPleineConcurrence,
} from '../../../src/engine/intl/transferPricing'
import type { TypeFluxIntragroupe } from '../../../src/engine/intl/transferPricing'
import { expectClose } from '../../helpers'

const BORNES = INTL_2026.prixTransfert.bornesPleineConcurrence
const SEUIL_DOC = INTL_2026.prixTransfert.seuilDocumentationCA
const TYPES = Object.keys(BORNES) as TypeFluxIntragroupe[]

describe('bornesPleineConcurrence — restitution des données', () => {
  it('chaque type de flux restitue ses bornes, avec min ≤ max', () => {
    for (const typeFlux of TYPES) {
      const { min, max } = bornesPleineConcurrence(typeFlux)
      const [minData, maxData] = BORNES[typeFlux]
      expect(min).toBe(minData)
      expect(max).toBe(maxData)
      expect(min).toBeLessThanOrEqual(max)
    }
  })
})

describe('ecartPleineConcurrence — bornes exactes', () => {
  const ca = 10_000_000

  it('marge exactement aux bornes (min et max) : conforme, assiette nulle', () => {
    for (const typeFlux of TYPES) {
      const { min, max } = bornesPleineConcurrence(typeFlux)
      for (const marge of [min, max]) {
        const r = ecartPleineConcurrence({
          typeFlux,
          montantFactureAnnuel: marge * ca,
          caAnnuelAssiette: ca,
        })
        expect(r.conforme).toBe(true)
        expect(r.assietteRedressement).toBe(0)
      }
    }
  })

  it('au milieu de l’intervalle : conforme', () => {
    const { min, max } = bornesPleineConcurrence('services')
    const r = ecartPleineConcurrence({
      typeFlux: 'services',
      montantFactureAnnuel: ((min + max) / 2) * ca,
      caAnnuelAssiette: ca,
    })
    expect(r.conforme).toBe(true)
  })

  it('au-dessus de la borne haute : assiette = excès exact (surfacturation intragroupe)', () => {
    const { max } = bornesPleineConcurrence('services')
    const exces = 250_000
    const r = ecartPleineConcurrence({
      typeFlux: 'services',
      montantFactureAnnuel: max * ca + exces,
      caAnnuelAssiette: ca,
    })
    expect(r.conforme).toBe(false)
    expectClose(r.assietteRedressement, exces, 1e-6)
  })

  it('en dessous de la borne basse : assiette = manque à facturer exact', () => {
    const { min } = bornesPleineConcurrence('distribution')
    const manque = 120_000
    const r = ecartPleineConcurrence({
      typeFlux: 'distribution',
      montantFactureAnnuel: min * ca - manque,
      caAnnuelAssiette: ca,
    })
    expect(r.conforme).toBe(false)
    expectClose(r.assietteRedressement, manque, 1e-6)
  })

  it('rien facturé (marge 0 < borne basse) : assiette = borne basse × CA', () => {
    const { min } = bornesPleineConcurrence('redevances')
    const r = ecartPleineConcurrence({ typeFlux: 'redevances', montantFactureAnnuel: 0, caAnnuelAssiette: ca })
    expect(r.conforme).toBe(false)
    expectClose(r.assietteRedressement, min * ca, 1e-6)
  })

  it('cas dégénérés : CA nul — rien facturé conforme, facturé > 0 tout redressable (marge +∞)', () => {
    const vide = ecartPleineConcurrence({ typeFlux: 'services', montantFactureAnnuel: 0, caAnnuelAssiette: 0 })
    expect(vide.conforme).toBe(true)
    expect(vide.assietteRedressement).toBe(0)

    const plein = ecartPleineConcurrence({
      typeFlux: 'services',
      montantFactureAnnuel: 300_000,
      caAnnuelAssiette: 0,
    })
    expect(plein.conforme).toBe(false)
    expect(plein.margePratiquee).toBe(Number.POSITIVE_INFINITY)
    expect(plein.assietteRedressement).toBe(300_000)
  })

  it('montant facturé négatif : clampé à 0 (traité comme rien facturé)', () => {
    const { min } = bornesPleineConcurrence('services')
    const r = ecartPleineConcurrence({
      typeFlux: 'services',
      montantFactureAnnuel: -500_000,
      caAnnuelAssiette: ca,
    })
    expectClose(r.assietteRedressement, min * ca, 1e-6)
  })
})

describe('documentationPrixTransfertRequise — seuil de CA consolidé', () => {
  it('exactement au seuil : requise (comparaison large ≥) ; seuil − 1 € : non', () => {
    expect(documentationPrixTransfertRequise(SEUIL_DOC)).toBe(true)
    expect(documentationPrixTransfertRequise(SEUIL_DOC - 1)).toBe(false)
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('ecartPleineConcurrence laisse son entrée gelée intacte', () => {
    const input = Object.freeze({
      typeFlux: 'services' as const,
      montantFactureAnnuel: 1_000_000,
      caAnnuelAssiette: 10_000_000,
    })
    expect(() => ecartPleineConcurrence(input)).not.toThrow()
    expect(input.montantFactureAnnuel).toBe(1_000_000)
  })
})
