// Annexe B — golden test T13 (acte III). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { ossTVADue } from '../../src/engine/intl/vatIntracom'
import { COUNTRIES_2026 } from '../../src/data/countries2026'
import { expectClose } from '../helpers'

describe('Annexe B — OSS ventes B2C UE (acte III)', () => {
  it('T13 — ossTVA(ventesB2C_UE=25 000, pays=ES) → TVA espagnole due via OSS (seuil 10 000 dépassé)', () => {
    const r = ossTVADue({ ventesB2CParPays: { ES: 25_000 } })
    expect(r.assujettiOSS).toBe(true)
    const tauxES = COUNTRIES_2026.ES.tvaStandard
    expect(tauxES).not.toBeNull()
    expectClose(r.tvaParPays.ES ?? 0, 25_000 * (tauxES ?? 0))
  })
})
