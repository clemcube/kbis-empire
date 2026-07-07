// Tests unitaires dividendes — paramètres 2026 : PFU 30 % (12,8 IR + 17,2 PS), abattement barème 40 %, seuil TNS 10 %.
import { describe, it, expect } from 'vitest'
import {
  dividendesPFU,
  dividendesBareme,
  dividendesSASU,
  dividendesSARLGerantMajoritaire,
} from '../../../src/engine/fiscal/dividends'
import { expectClose } from '../../helpers'

describe('dividendesPFU', () => {
  it('10 000 € → net 7 000, prélèvements 3 000 (IR 1 280 + PS 1 720)', () => {
    const r = dividendesPFU(10_000)
    expectClose(r.net, 7_000)
    expectClose(r.prelevements, 3_000)
    expectClose(r.ir, 1_280)
    expectClose(r.prelevementsSociaux, 1_720)
  })

  it('50 000 € → net 35 000', () => {
    const r = dividendesPFU(50_000)
    expectClose(r.net, 35_000)
    expectClose(r.prelevements, 15_000)
  })

  it('0 € → tout à zéro', () => {
    const r = dividendesPFU(0)
    expect(r.net).toBe(0)
    expect(r.prelevements).toBe(0)
    expect(r.ir).toBe(0)
    expect(r.prelevementsSociaux).toBe(0)
  })
})

describe('dividendesBareme', () => {
  it('TMI 30 % sur 10 000 € → baseIR 6 000, IR 1 800, PS 1 720, net 6 480', () => {
    const r = dividendesBareme({ montant: 10_000, tauxMarginal: 0.30 })
    expectClose(r.baseIR, 6_000)
    expectClose(r.ir, 1_800)
    expectClose(r.prelevementsSociaux, 1_720)
    expectClose(r.net, 6_480)
  })

  it('TMI 11 % sur 20 000 € → baseIR 12 000, IR 1 320, PS 3 440, net 15 240', () => {
    const r = dividendesBareme({ montant: 20_000, tauxMarginal: 0.11 })
    expectClose(r.baseIR, 12_000)
    expectClose(r.ir, 1_320)
    expectClose(r.prelevementsSociaux, 3_440)
    expectClose(r.net, 15_240)
  })
})

describe('dividendesSASU', () => {
  it('mode PFU 10 000 € → net 7 000, prélèvements 3 000', () => {
    const r = dividendesSASU({ montant: 10_000, mode: 'PFU' })
    expectClose(r.net, 7_000)
    expectClose(r.prelevements, 3_000)
  })

  it('mode BAREME 10 000 € TMI 30 % → net 6 480, prélèvements 3 520', () => {
    const r = dividendesSASU({ montant: 10_000, mode: 'BAREME', tauxMarginal: 0.30 })
    expectClose(r.net, 6_480)
    expectClose(r.prelevements, 3_520)
  })
})

describe('dividendesSARLGerantMajoritaire', () => {
  it('capital 10 000, dividende 15 000 → seuil 1 000, PFU 1 000, TNS 14 000', () => {
    const r = dividendesSARLGerantMajoritaire({ capital: 10_000, dividende: 15_000 })
    expectClose(r.seuil, 1_000)
    expectClose(r.fractionPFU, 1_000)
    expectClose(r.fractionTNS, 14_000)
  })

  it('primes et CCA élargissent le seuil : capital 10 000 + primes 2 000 + CCA 3 000, dividende 5 000 → seuil 1 500, PFU 1 500, TNS 3 500', () => {
    const r = dividendesSARLGerantMajoritaire({
      capital: 10_000,
      primes: 2_000,
      ccaMoyen: 3_000,
      dividende: 5_000,
    })
    expectClose(r.seuil, 1_500)
    expectClose(r.fractionPFU, 1_500)
    expectClose(r.fractionTNS, 3_500)
  })

  it('dividende sous le seuil → tout en PFU, rien en TNS', () => {
    const r = dividendesSARLGerantMajoritaire({ capital: 50_000, dividende: 4_000 })
    expectClose(r.seuil, 5_000)
    expectClose(r.fractionPFU, 4_000)
    expect(r.fractionTNS).toBe(0)
  })
})
