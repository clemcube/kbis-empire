// Annexe B — golden test T22 (acte V). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { coutCBAM } from '../../src/engine/intl/cbam'
import { INTL_2026 } from '../../src/data/countries2026'
import { expectClose } from '../helpers'

describe('Annexe B — CBAM (acte V)', () => {
  it('T22 — cbam(import 1 000 t acier, intensité 1,9 tCO₂/t, prix carbone 80 €/t, part couverte 100 %) → ≈ 152 000 €', () => {
    const r = coutCBAM({ produit: 'acier', tonnesImportees: 1_000 })
    expect(r.couvert).toBe(true)
    expectClose(r.intensiteAppliquee, INTL_2026.cbam.intensiteCarbone.acier, 0)
    expectClose(r.prixCarboneApplique, INTL_2026.cbam.prixCarboneDefaut, 0)
    expectClose(r.emissionsTCO2, 1_900)
    expectClose(r.cout, 152_000)
  })

  it('T22 bis — modulé par les quotas gratuits (paramètre) : 50 % couverts → coût divisé par 2', () => {
    const r = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, partCouverteQuotasGratuits: 0.5 })
    expectClose(r.cout, 76_000)
  })
})
