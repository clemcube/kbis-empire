// Annexe B — golden test T9 (année 2026). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { arce } from '../../src/engine/social/are'
import { expectClose } from '../helpers'

describe('Annexe B — ARCE (actes I-II)', () => {
  it('T9 — arce(reliquat=20 000) → 12 000 en 2 × 6 000', () => {
    const r = arce(20_000)
    expectClose(r.total, 12_000)
    expectClose(r.versements[0], 6_000)
    expectClose(r.versements[1], 6_000)
  })
})
