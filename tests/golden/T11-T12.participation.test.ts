// Annexe B — golden tests T11-T12 (acte III). CONTRAT : ne pas modifier.
// Formule légale : RSP = ½ × (B − 5 % C) × (S / VA)
import { describe, expect, it } from 'vitest'
import { calculParticipation, tauxForfaitSocial } from '../../src/engine/social/participation'
import { expectClose } from '../helpers'

describe('Annexe B — participation & forfait social (acte III)', () => {
  it('T11 — participation(B=200 000, C=500 000, S/VA=0,6) → RSP = ½×(200 000−25 000)×0,6 = 52 500', () => {
    const r = calculParticipation({
      beneficeNetFiscal: 200_000,
      capitauxPropres: 500_000,
      salaires: 600_000,
      valeurAjoutee: 1_000_000,
    })
    expectClose(r.rsp, 52_500)
  })

  it('T12 — forfaitSocial(participation, effectif=45) → 0 % ; (effectif=120) → 20 %', () => {
    expect(tauxForfaitSocial({ dispositif: 'PARTICIPATION', effectif: 45 })).toBe(0)
    expect(tauxForfaitSocial({ dispositif: 'PARTICIPATION', effectif: 120 })).toBe(0.2)
  })
})
