// Annexe B — golden test T20 (acte V). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { topUpJuridiction } from '../../src/engine/intl/pillar2'
import { expectClose } from '../helpers'

describe('Annexe B — Pilier 2 (acte V)', () => {
  it('T20 — pillar2(pays TEI = 9 %, profit = 10 M€) → top-up = (15 − 9) % × 10 M = 600 000 €', () => {
    const profit = 10_000_000
    const r = topUpJuridiction({ profitAvantImpot: profit, impotsCouverts: 0.09 * profit })
    expectClose(r.tei, 0.09, 1e-9)
    expectClose(r.topUp, 600_000)
  })
})
