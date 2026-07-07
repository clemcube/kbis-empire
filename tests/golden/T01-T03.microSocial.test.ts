// Annexe B — golden tests T1-T3 (année 2026, tolérance ±1 €). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { calcMicroSocial } from '../../src/engine/fiscal/microSocial'
import { expectClose } from '../helpers'

describe('Annexe B — micro-social (actes I-II)', () => {
  it('T1 — microSocial(BNC_SSI, ca=50 000) → cotis 12 800 ; CFP 100 ; revenu imposable 33 000', () => {
    const r = calcMicroSocial({ categorie: 'BNC_SSI', ca: 50_000 })
    expectClose(r.cotisations, 12_800)
    expectClose(r.cfp, 100)
    expectClose(r.revenuImposable, 33_000)
  })

  it('T2 — microSocial(VENTES, ca=100 000) → cotis 12 300 ; revenu imposable 29 000', () => {
    const r = calcMicroSocial({ categorie: 'VENTES', ca: 100_000 })
    expectClose(r.cotisations, 12_300)
    expectClose(r.revenuImposable, 29_000)
  })

  it('T3 — microSocial ACRE(SERVICES_BIC, ca=30 000) → cotis 3 180', () => {
    const r = calcMicroSocial({ categorie: 'SERVICES_BIC', ca: 30_000, acre: true })
    expectClose(r.cotisations, 3_180)
  })
})
