// Tests unitaires TVA intracommunautaire (annexe A15). Toutes les valeurs de test dérivent
// de COUNTRIES_2026 / INTL_2026 / LEGAL_FR_2026 (R1). Contrat golden : tests/golden/T13.oss.test.ts.
import { describe, expect, it } from 'vitest'
import { COUNTRIES_2026, INTL_2026 } from '../../../src/data/countries2026'
import type { CodePays } from '../../../src/data/countries2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import {
  autoliquidationAcquisition,
  etatRecapitulatif,
  numeroTVAIntracomRequis,
  ossTVADue,
} from '../../../src/engine/intl/vatIntracom'
import { expectClose } from '../../helpers'

const SEUIL_OSS = INTL_2026.tvaIntracom.oss.seuilVentesB2CUE
const TAUX_FR_NORMAL = LEGAL_FR_2026.tva.taux.NORMAL
const HORS_UE = (Object.keys(COUNTRIES_2026) as CodePays[]).filter((p) => !COUNTRIES_2026[p].ue)

describe('autoliquidationAcquisition — acquisitions intracom', () => {
  it('plein droit à déduction : collectée = déductible, nette = 0 (neutre en trésorerie)', () => {
    const r = autoliquidationAcquisition({
      montantHT: 50_000,
      tauxTVAFrancais: TAUX_FR_NORMAL,
      droitADeductionPlein: true,
    })
    expectClose(r.tvaCollectee, 50_000 * TAUX_FR_NORMAL)
    expectClose(r.tvaDeductible, r.tvaCollectee, 0)
    expectClose(r.tvaNette, 0, 0)
  })

  it('droit à déduction partiel : déductible = 0, nette = collectée', () => {
    const r = autoliquidationAcquisition({
      montantHT: 50_000,
      tauxTVAFrancais: TAUX_FR_NORMAL,
      droitADeductionPlein: false,
    })
    expectClose(r.tvaCollectee, 50_000 * TAUX_FR_NORMAL)
    expect(r.tvaDeductible).toBe(0)
    expectClose(r.tvaNette, 50_000 * TAUX_FR_NORMAL)
  })
})

describe('ossTVADue — seuil du guichet unique', () => {
  it('exactement au seuil : NON assujetti (comparaison stricte >), TVA française', () => {
    const r = ossTVADue({ ventesB2CParPays: { ES: SEUIL_OSS } })
    expect(r.assujettiOSS).toBe(false)
    expect(r.tvaFrancaiseSinon).toBe(true)
    expect(r.totalVentesB2CUE).toBe(SEUIL_OSS)
    expect(Object.keys(r.tvaParPays)).toHaveLength(0)
  })

  it('seuil + 1 € : assujetti OSS, TVA du pays de destination', () => {
    const r = ossTVADue({ ventesB2CParPays: { ES: SEUIL_OSS + 1 } })
    expect(r.assujettiOSS).toBe(true)
    expect(r.tvaFrancaiseSinon).toBe(false)
    expectClose(r.tvaParPays.ES ?? 0, (SEUIL_OSS + 1) * (COUNTRIES_2026.ES.tvaStandard ?? 0))
  })
})

describe('ossTVADue — ventilation multi-pays', () => {
  it('ES + DE + PL : chaque pays taxé à son propre taux standard', () => {
    const ventes = { ES: 12_000, DE: 8_000, PL: 5_000 } as const
    const r = ossTVADue({ ventesB2CParPays: { ...ventes } })
    expect(r.assujettiOSS).toBe(true)
    expect(r.totalVentesB2CUE).toBe(12_000 + 8_000 + 5_000)
    for (const pays of ['ES', 'DE', 'PL'] as const) {
      expectClose(r.tvaParPays[pays] ?? 0, ventes[pays] * (COUNTRIES_2026[pays].tvaStandard ?? 0))
    }
  })

  it('les ventes FR (domestiques) sont exclues du total OSS', () => {
    const r = ossTVADue({ ventesB2CParPays: { FR: 500_000, ES: SEUIL_OSS } })
    expect(r.assujettiOSS).toBe(false)
    expect(r.totalVentesB2CUE).toBe(SEUIL_OSS)
    expect(r.tvaParPays.FR).toBeUndefined()
  })

  it('les pays hors UE (US/CN/MA/UK) sont ignorés — total et tvaParPays', () => {
    const ventesHorsUE = Object.fromEntries(HORS_UE.map((p) => [p, 100_000]))
    const r = ossTVADue({ ventesB2CParPays: { ...ventesHorsUE, ES: SEUIL_OSS } })
    expect(HORS_UE).toEqual(expect.arrayContaining(['US', 'CN', 'MA', 'UK']))
    expect(r.assujettiOSS).toBe(false)
    expect(r.totalVentesB2CUE).toBe(SEUIL_OSS)

    const r2 = ossTVADue({ ventesB2CParPays: { ...ventesHorsUE, ES: SEUIL_OSS + 1 } })
    expect(r2.assujettiOSS).toBe(true)
    for (const pays of HORS_UE) expect(r2.tvaParPays[pays]).toBeUndefined()
    expect(Object.keys(r2.tvaParPays)).toEqual(['ES'])
  })
})

describe('etatRecapitulatif — livraisons B2B intracom (EMEBI)', () => {
  it('ventes B2B vers DE + IT : 2 lignes, obligatoire dès le premier euro, US exclu', () => {
    const r = etatRecapitulatif({ ventesB2BParPays: { DE: 40_000, IT: 1, US: 90_000 } })
    expect(r.obligatoire).toBe(true)
    expect(r.lignes).toEqual([
      { pays: 'DE', montant: 40_000 },
      { pays: 'IT', montant: 1 },
    ])
  })

  it('aucune vente intracom (vide ou montants nuls) : non obligatoire, zéro ligne', () => {
    expect(etatRecapitulatif({ ventesB2BParPays: {} })).toEqual({ lignes: [], obligatoire: false })
    const r = etatRecapitulatif({ ventesB2BParPays: { DE: 0, US: 50_000 } })
    expect(r.obligatoire).toBe(false)
    expect(r.lignes).toHaveLength(0)
  })
})

describe('numeroTVAIntracomRequis', () => {
  it('acquisitions exactement au seuil : non requis (strict >) ; seuil + 1 : requis', () => {
    expect(numeroTVAIntracomRequis({ acquisitionsAnnuelles: SEUIL_OSS, ventesUE: 0 })).toBe(false)
    expect(numeroTVAIntracomRequis({ acquisitionsAnnuelles: SEUIL_OSS + 1, ventesUE: 0 })).toBe(true)
  })

  it('requis dès la première vente UE, même sans acquisition', () => {
    expect(numeroTVAIntracomRequis({ acquisitionsAnnuelles: 0, ventesUE: 1 })).toBe(true)
    expect(numeroTVAIntracomRequis({ acquisitionsAnnuelles: 0, ventesUE: 0 })).toBe(false)
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('ossTVADue et etatRecapitulatif laissent leurs entrées gelées intactes', () => {
    const ventesB2C = Object.freeze({ ES: SEUIL_OSS + 1, DE: 3_000, US: 9_999 })
    const ventesB2B = Object.freeze({ DE: 12_345 })
    expect(() => ossTVADue({ ventesB2CParPays: ventesB2C })).not.toThrow()
    expect(() => etatRecapitulatif({ ventesB2BParPays: ventesB2B })).not.toThrow()
    expect(ventesB2C).toEqual({ ES: SEUIL_OSS + 1, DE: 3_000, US: 9_999 })
    expect(ventesB2B).toEqual({ DE: 12_345 })
  })
})
