// Annexe B — golden tests T4-T5 (année 2026). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { calcIS } from '../../src/engine/fiscal/is'
import { irBareme } from '../../src/engine/fiscal/ir'
import { expectClose } from '../helpers'

describe('Annexe B — IS / IR (actes I-II)', () => {
  it('T4 — is(bénéfice=60 000, pmeÉligible) → 10 750', () => {
    const r = calcIS({ benefice: 60_000, pmeEligible: true })
    expectClose(r.impot, 10_750)
  })

  it('T5 — irBareme(net=40 000, parts=1) → ≈ 5 104 (±10 €)', () => {
    const r = irBareme({ revenuImposable: 40_000, parts: 1 })
    expectClose(r.impot, 5_104, 10)
  })
})
