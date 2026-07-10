// Annexe B — golden test T21 (acte V). CONTRAT : ne pas modifier.
import { describe, it } from 'vitest'
import { resultatChange } from '../../src/engine/intl/fx'
import { FX_2026 } from '../../src/data/countries2026'
import { expectClose } from '../helpers'

describe('Annexe B — change (acte V)', () => {
  it('T21 — fx(CA = 1 M USD, cours 1,10 → 1,05, sans couverture) → écart de conversion ≈ +43 290 €', () => {
    const r = resultatChange({ montantDevise: 1_000_000, coursInitial: 1.1, coursCloture: 1.05 })
    expectClose(r.ecartConversion, 1_000_000 / 1.05 - 1_000_000 / 1.1)
    expectClose(r.ecartConversion, 43_290)
    expectClose(r.resultatNet, r.ecartConversion, 0)
  })

  it('T21 bis — avec forward → écart ≈ 0 moins le coût de couverture', () => {
    const coutAnnuelPct = FX_2026.couvertureForward.coutAnnuelMin
    const r = resultatChange({
      montantDevise: 1_000_000,
      coursInitial: 1.1,
      coursCloture: 1.05,
      couverture: { coutAnnuelPct, dureeMois: 12 },
    })
    expectClose(r.ecartConversion, 0, 0)
    expectClose(r.coutCouverture, (1_000_000 / 1.1) * coutAnnuelPct)
    expectClose(r.resultatNet, -r.coutCouverture, 0)
  })
})
