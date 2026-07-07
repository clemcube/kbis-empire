// Annexe B — golden tests T7-T8 (année 2026). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { dividendesSASU, dividendesSARLGerantMajoritaire } from '../../src/engine/fiscal/dividends'
import { expectClose } from '../helpers'

describe('Annexe B — dividendes (actes I-II)', () => {
  it('T7 — dividendesSASU(10 000) PFU → net 7 000', () => {
    const r = dividendesSASU({ montant: 10_000, mode: 'PFU' })
    expectClose(r.net, 7_000)
  })

  it('T8 — dividendesSARLGérantMaj(cap=10 000, div=15 000) → 14 000 en TNS ; 1 000 en PFU', () => {
    const r = dividendesSARLGerantMajoritaire({ capital: 10_000, dividende: 15_000 })
    expectClose(r.fractionTNS, 14_000)
    expectClose(r.fractionPFU, 1_000)
  })
})
