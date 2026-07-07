// Annexe B — golden test T16 (acte III). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { leveeDeFonds, capTableInitiale } from '../../src/engine/finance/equity'
import { expectClose } from '../helpers'

describe('Annexe B — dilution de levée de fonds (acte III)', () => {
  it('T16 — dilution(levée=2 M, préMoney=8 M) → nouveaux investisseurs 20 % ; fondateur 100 %→80 %', () => {
    const capTable = capTableInitiale('Fondateur')
    const r = leveeDeFonds({ capTable, montant: 2_000_000, preMoney: 8_000_000, nomInvestisseur: 'Fonds Alpha' })
    expectClose(r.pctNouveauxInvestisseurs, 0.20, 0.0001)
    const fondateur = r.capTable.parts.find((p) => p.role === 'FONDATEUR')
    expect(fondateur).toBeDefined()
    expectClose(fondateur?.pct ?? 0, 0.80, 0.0001)
  })
})
