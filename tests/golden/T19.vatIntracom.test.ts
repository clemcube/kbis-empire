// Annexe B — golden test T19 (acte V). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { autoliquidationAcquisition } from '../../src/engine/intl/vatIntracom'
import { COUNTRIES_2026 } from '../../src/data/countries2026'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { expectClose } from '../helpers'

describe('Annexe B — TVA intracommunautaire (acte V)', () => {
  it('T19 — vatIntracom(acquisition DE = 50 000, plein droit à déduction) → autoliquidation, TVA nette 0', () => {
    expect(COUNTRIES_2026.DE.ue).toBe(true) // acquisition intracommunautaire
    const r = autoliquidationAcquisition({
      montantHT: 50_000,
      tauxTVAFrancais: LEGAL_FR_2026.tva.taux.NORMAL,
      droitADeductionPlein: true,
    })
    expectClose(r.tvaCollectee, 50_000 * LEGAL_FR_2026.tva.taux.NORMAL)
    expectClose(r.tvaDeductible, r.tvaCollectee, 0)
    expectClose(r.tvaNette, 0, 0)
  })
})
