// Annexe B — golden test T6 (année 2026). CONTRAT : ne pas modifier.
import { describe, expect, it } from 'vitest'
import { evalFranchiseTVA } from '../../src/engine/fiscal/vat'

describe('Annexe B — franchise en base de TVA (actes I-II)', () => {
  it('T6a — SERVICES : franchit le seuil majoré 41 250 le 14/08 → assujetti dès le 14/08', () => {
    const r = evalFranchiseTVA({
      categorie: 'SERVICES',
      caN1: 30_000,
      caCumuleCourant: 41_300,
      dateFranchissementMajore: '2026-08-14',
    })
    expect(r.enFranchise).toBe(false)
    expect(r.bascule).toEqual({ type: 'IMMEDIATE', date: '2026-08-14' })
  })

  it('T6b — SERVICES : CA N-1 = 39 000 (> seuil de base 37 500) → assujetti au 01/01/N+1', () => {
    const r = evalFranchiseTVA({ categorie: 'SERVICES', caN1: 39_000, caCumuleCourant: 20_000 })
    expect(r.enFranchise).toBe(false)
    expect(r.bascule).toEqual({ type: 'JANVIER_N1' })
  })

  it('T6c — SERVICES : CA courant 39 000 (base dépassée, majoré non atteint) → franchise maintenue cette année, bascule au 01/01/N+1', () => {
    const r = evalFranchiseTVA({ categorie: 'SERVICES', caN1: 30_000, caCumuleCourant: 39_000 })
    expect(r.enFranchise).toBe(true)
    expect(r.bascule).toEqual({ type: 'JANVIER_N_PLUS_1' })
  })
})
