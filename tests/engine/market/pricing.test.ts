// Tests attractivité : monotonies (prix ↓, réputation ↑, marketing ↑), positivité, étalonnage.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { attractivite } from '../../../src/engine/market/pricing'
import { unSegment, procheRelatif } from './_fixtures'

const NUM_RUNS = { numRuns: 200 }

const arbSensibilite = fc.double({ min: 0.3, max: 2.5, noNaN: true })
const arbPrix = fc.double({ min: 1, max: 10_000, noNaN: true })
const arbMarketing = fc.double({ min: 0, max: 100_000, noNaN: true })

describe('attractivite', () => {
  it('propriété : strictement décroissante en prix (prix ≥ 1, sensibilité > 0)', () => {
    fc.assert(
      fc.property(arbPrix, fc.double({ min: 1, max: 5_000, noNaN: true }), arbPrix, arbSensibilite, (prix, delta, prixReference, sensibilitePrix) => {
        const segment = unSegment({ sensibilitePrix })
        const base = { prixReference, reputation: 2.5, marketingMensuel: 0, segment }
        return (
          attractivite({ ...base, prix: prix + delta }) < attractivite({ ...base, prix })
        )
      }),
      NUM_RUNS,
    )
  })

  it('propriété : strictement croissante en réputation (sensibilité > 0)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 4, noNaN: true }),
        fc.double({ min: 0.01, max: 1, noNaN: true }),
        arbSensibilite,
        (reputation, delta, sensibiliteReputation) => {
          const segment = unSegment({ sensibiliteReputation })
          const base = { prix: 100, prixReference: 100, marketingMensuel: 0, segment }
          return (
            attractivite({ ...base, reputation: reputation + delta }) >
            attractivite({ ...base, reputation })
          )
        },
      ),
      NUM_RUNS,
    )
  })

  it('propriété : strictement croissante en marketing (sensibilité > 0)', () => {
    fc.assert(
      fc.property(
        arbMarketing,
        fc.double({ min: 1, max: 50_000, noNaN: true }),
        arbSensibilite,
        (marketing, delta, sensibiliteMarketing) => {
          const segment = unSegment({ sensibiliteMarketing })
          const base = { prix: 100, prixReference: 100, reputation: 2.5, segment }
          return (
            attractivite({ ...base, marketingMensuel: marketing + delta }) >
            attractivite({ ...base, marketingMensuel: marketing })
          )
        },
      ),
      NUM_RUNS,
    )
  })

  it('propriété : toujours strictement positive, même aux extrêmes', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100_000, noNaN: true }),
        fc.double({ min: -3, max: 8, noNaN: true }),
        arbMarketing,
        arbSensibilite,
        (prix, reputation, marketing, s) => {
          const segment = unSegment({
            sensibilitePrix: s,
            sensibiliteReputation: s,
            sensibiliteMarketing: s,
          })
          return (
            attractivite({ prix, prixReference: 100, reputation, marketingMensuel: marketing, segment }) > 0
          )
        },
      ),
      NUM_RUNS,
    )
  })

  it('étalonnage : prix = référence, réputation 2.5, marketing 0 ⇒ attractivité 1', () => {
    fc.assert(
      fc.property(arbSensibilite, arbSensibilite, arbSensibilite, arbPrix, (sp, sr, sm, prixReference) => {
        const segment = unSegment({
          sensibilitePrix: sp,
          sensibiliteReputation: sr,
          sensibiliteMarketing: sm,
        })
        const a = attractivite({
          prix: prixReference,
          prixReference,
          reputation: 2.5,
          marketingMensuel: 0,
          segment,
        })
        return procheRelatif(a, 1)
      }),
      NUM_RUNS,
    )
  })

  it('sensibilité nulle ⇒ le levier correspondant devient neutre', () => {
    const segment = unSegment({ sensibilitePrix: 0 })
    const base = { prixReference: 100, reputation: 2.5, marketingMensuel: 0, segment }
    expect(attractivite({ ...base, prix: 50 })).toBeCloseTo(attractivite({ ...base, prix: 200 }), 12)
  })
})
