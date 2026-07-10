// Tests unitaires retenues à la source (annexe A15). Toutes les valeurs de test dérivent de
// COUNTRIES_2026 (R1).
import { describe, expect, it } from 'vitest'
import { COUNTRIES_2026 } from '../../../src/data/countries2026'
import type { CodePays } from '../../../src/data/countries2026'
import { retenueSource, tauxRetenueSource } from '../../../src/engine/intl/withholding'
import { expectClose } from '../../helpers'

const PAYS = Object.keys(COUNTRIES_2026) as CodePays[]

describe('tauxRetenueSource — restitution des conventions par pays', () => {
  it('les 3 types de revenus pointent le bon champ pour les 9 pays', () => {
    for (const pays of PAYS) {
      expect(tauxRetenueSource(pays, 'DIVIDENDES')).toBe(COUNTRIES_2026[pays].retenueSourceDividendesVersFR)
      expect(tauxRetenueSource(pays, 'INTERETS')).toBe(COUNTRIES_2026[pays].retenueSourceInteretsVersFR)
      expect(tauxRetenueSource(pays, 'REDEVANCES')).toBe(COUNTRIES_2026[pays].retenueSourceRedevancesVersFR)
    }
  })

  it('UE (directives mère-fille et intérêts-redevances) : taux 0 sur les trois flux', () => {
    for (const pays of PAYS.filter((p) => COUNTRIES_2026[p].ue && p !== 'FR')) {
      expect(tauxRetenueSource(pays, 'DIVIDENDES')).toBe(0)
      expect(tauxRetenueSource(pays, 'INTERETS')).toBe(0)
      expect(tauxRetenueSource(pays, 'REDEVANCES')).toBe(0)
    }
  })
})

describe('retenueSource — mécanique et butoir', () => {
  it('dividende marocain : retenue au taux conventionnel, net = brut − retenue', () => {
    const taux = COUNTRIES_2026.MA.retenueSourceDividendesVersFR
    const r = retenueSource({
      pays: 'MA',
      typeRevenu: 'DIVIDENDES',
      montantBrut: 1_000_000,
      impotFrancaisSurRevenu: 1_000_000,
    })
    expect(taux).toBeGreaterThan(0)
    expectClose(r.retenue, 1_000_000 * taux)
    expectClose(r.montantNetRecu, 1_000_000 * (1 - taux))
    // Impôt français largement suffisant : crédit intégral, rien de perdu.
    expectClose(r.creditImpotConventionnel, r.retenue, 0)
    expect(r.creditPerdu).toBe(0)
  })

  it('butoir : crédit plafonné à l’impôt français sur ce revenu, l’excédent est perdu', () => {
    const taux = COUNTRIES_2026.CN.retenueSourceDividendesVersFR
    const brut = 1_000_000
    // Dividende mère-fille : l'impôt français se limite à la QPFC × IS, très inférieur à la retenue.
    const impotFrancais = 1_250
    const r = retenueSource({
      pays: 'CN',
      typeRevenu: 'DIVIDENDES',
      montantBrut: brut,
      impotFrancaisSurRevenu: impotFrancais,
    })
    expectClose(r.retenue, brut * taux)
    expect(r.creditImpotConventionnel).toBe(impotFrancais)
    expectClose(r.creditPerdu, brut * taux - impotFrancais)
  })

  it('butoir aux bornes exactes : impôt français = retenue → tout imputé ; 0 → tout perdu', () => {
    const taux = COUNTRIES_2026.MA.retenueSourceInteretsVersFR
    const brut = 500_000
    const exact = retenueSource({
      pays: 'MA',
      typeRevenu: 'INTERETS',
      montantBrut: brut,
      impotFrancaisSurRevenu: brut * taux,
    })
    expect(exact.creditPerdu).toBe(0)

    const nul = retenueSource({
      pays: 'MA',
      typeRevenu: 'INTERETS',
      montantBrut: brut,
      impotFrancaisSurRevenu: 0,
    })
    expect(nul.creditImpotConventionnel).toBe(0)
    expectClose(nul.creditPerdu, brut * taux, 0)
  })

  it('taux conventionnel nul (UE) : retenue nulle, net = brut, aucun crédit', () => {
    const r = retenueSource({
      pays: 'DE',
      typeRevenu: 'REDEVANCES',
      montantBrut: 750_000,
      impotFrancaisSurRevenu: 100_000,
    })
    expect(r.retenue).toBe(0)
    expect(r.montantNetRecu).toBe(750_000)
    expect(r.creditImpotConventionnel).toBe(0)
    expect(r.creditPerdu).toBe(0)
  })

  it('cas dégénérés : montant brut négatif clampé, impôt français négatif clampé', () => {
    const r = retenueSource({
      pays: 'CN',
      typeRevenu: 'REDEVANCES',
      montantBrut: -100_000,
      impotFrancaisSurRevenu: 50_000,
    })
    expect(r.retenue).toBe(0)
    expect(r.montantNetRecu).toBe(0)

    const r2 = retenueSource({
      pays: 'CN',
      typeRevenu: 'REDEVANCES',
      montantBrut: 100_000,
      impotFrancaisSurRevenu: -1,
    })
    expect(r2.creditImpotConventionnel).toBe(0)
    expectClose(r2.creditPerdu, r2.retenue, 0)
  })

  it('invariant : retenue = crédit + crédit perdu, net + retenue = brut (montants positifs)', () => {
    for (const pays of PAYS) {
      for (const typeRevenu of ['DIVIDENDES', 'INTERETS', 'REDEVANCES'] as const) {
        const r = retenueSource({ pays, typeRevenu, montantBrut: 333_333, impotFrancaisSurRevenu: 10_000 })
        expectClose(r.creditImpotConventionnel + r.creditPerdu, r.retenue, 1e-9)
        expectClose(r.montantNetRecu + r.retenue, 333_333, 1e-9)
      }
    }
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('retenueSource laisse son entrée gelée intacte', () => {
    const input = Object.freeze({
      pays: 'MA' as const,
      typeRevenu: 'DIVIDENDES' as const,
      montantBrut: 1_000_000,
      impotFrancaisSurRevenu: 1_250,
    })
    expect(() => retenueSource(input)).not.toThrow()
    expect(input.montantBrut).toBe(1_000_000)
  })
})
