// Annexe B — golden tests T14-T15 (acte IV). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { dividendeMereFille } from '../../src/engine/group/mereFille'
import { dividendeIntragroupeIntegre } from '../../src/engine/group/integrationFiscale'
import { expectClose } from '../helpers'

describe('Annexe B — régimes de groupe (acte IV)', () => {
  it('T14 — mereFille(dividende filiale=100 000) → base imposable 5 000 (QPFC 5 %) → IS 25 % = 1 250', () => {
    const r = dividendeMereFille({ dividende: 100_000 })
    expectClose(r.baseImposable, 5_000)
    expectClose(r.isDu, 1_250)
  })

  it('T15 — integrationFiscale(dividende intragroupe=100 000) → QPFC 1 % = base 1 000', () => {
    const r = dividendeIntragroupeIntegre({ dividende: 100_000 })
    expectClose(r.baseImposable, 1_000)
  })
})
