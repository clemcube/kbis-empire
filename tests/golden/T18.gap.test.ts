// Annexe B — golden test T18 (acte IV). CONTRAT : ne pas modifier.
// GAP : passif caché révélé après le closing → indemnisation plafonnée au % négocié du prix,
// active seulement dans la fenêtre de garantie (12-36 mois).
import { describe, expect, it } from 'vitest'
import { activerGarantieActifPassif } from '../../src/engine/group/manda'
import { expectClose } from '../helpers'

describe('Annexe B — garantie actif-passif M&A (acte IV)', () => {
  const gap = { plafondPctPrix: 0.20, prixAcquisition: 1_000_000, dureeMois: 24 }

  it('T18 — passif fiscal caché 300 k révélé à M+18 → indemnisation plafonnée au % négocié (200 k)', () => {
    const r = activerGarantieActifPassif({ passifRevele: 300_000, moisApresClosing: 18, gap })
    expect(r.active).toBe(true)
    expectClose(r.indemnisation, 200_000)
  })

  it('T18 bis — hors fenêtre de garantie (M+40 > 24 mois) → aucune indemnisation', () => {
    const r = activerGarantieActifPassif({ passifRevele: 300_000, moisApresClosing: 40, gap })
    expect(r.active).toBe(false)
    expectClose(r.indemnisation, 0)
  })
})
