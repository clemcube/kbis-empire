import { describe, it, expect } from 'vitest'
import { arce, areMaintien } from '../../../src/engine/social/are'
import { expectClose } from '../../helpers'

describe('ARCE (A7)', () => {
  it('reliquat 20 000 → 12 000 en 2 versements de 6 000', () => {
    const r = arce(20_000)
    expectClose(r.total, 12_000)
    expectClose(r.versements[0], 6_000)
    expectClose(r.versements[1], 6_000)
  })

  it('reliquat 0 → tout à zéro', () => {
    const r = arce(0)
    expect(r.total).toBe(0)
    expect(r.versements).toEqual([0, 0])
  })
})

describe('ARE maintien avec cumul (A7)', () => {
  it('rémunération nulle → maintien intégral', () => {
    const r = areMaintien({ allocationJournaliere: 45, joursDansMois: 30, remunerationBruteMensuelle: 0 })
    expect(r.joursIndemnises).toBe(30)
    expectClose(r.montant, 1_350)
  })

  it('rémunération partielle 900 € → 16 jours indemnisés', () => {
    const r = areMaintien({ allocationJournaliere: 45, joursDansMois: 30, remunerationBruteMensuelle: 900 })
    expect(r.joursIndemnises).toBe(16)
    expectClose(r.montant, 720)
  })

  it('rémunération élevée 2 000 € → 0 jour indemnisé', () => {
    const r = areMaintien({ allocationJournaliere: 45, joursDansMois: 30, remunerationBruteMensuelle: 2_000 })
    expect(r.joursIndemnises).toBe(0)
    expect(r.montant).toBe(0)
  })
})
