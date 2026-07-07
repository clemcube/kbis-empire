// Annexe B — golden test T17 (acte IV). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { structurerLBO, verifierCovenant } from '../../src/engine/finance/lbo'
import { expectClose } from '../helpers'

describe('Annexe B — LBO (acte IV)', () => {
  it('T17 — lbo(EBITDA=2 M, levier=4×, taux=5 %, 7 ans) → dette 8 M ; annuité ≈ 1 382 k', () => {
    const r = structurerLBO({ ebitdaCible: 2_000_000, levier: 4, tauxAnnuel: 0.05, dureeAnnees: 7 })
    expectClose(r.detteSenior, 8_000_000)
    expectClose(r.annuiteAnnuelle, 1_382_000, 1_000)
  })

  it('T17 bis — covenant dette nette/EBITDA vérifié à chaque clôture (seuil 4,5)', () => {
    expect(verifierCovenant({ detteNette: 8_000_000, ebitdaAnnuel: 2_000_000 }).respecte).toBe(true)
    expect(verifierCovenant({ detteNette: 9_400_000, ebitdaAnnuel: 2_000_000 }).respecte).toBe(false)
  })
})
