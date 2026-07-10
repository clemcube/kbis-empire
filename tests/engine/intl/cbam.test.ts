// Tests unitaires CBAM (annexe A15). Toutes les valeurs de test dérivent de INTL_2026.cbam
// (R1). Contrat golden : tests/golden/T22.cbam.test.ts.
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { INTL_2026 } from '../../../src/data/countries2026'
import { coutCBAM, produitCouvertCBAM } from '../../../src/engine/intl/cbam'
import { expectClose } from '../../helpers'

const CBAM = INTL_2026.cbam
const [PRIX_MIN, PRIX_MAX] = CBAM.prixCarbone
const SEUIL = CBAM.seuilMinimisTonnesAn

describe('produitCouvertCBAM — secteurs couverts (donnée)', () => {
  it('tous les produits de la donnée sont couverts, un produit hors liste ne l’est pas', () => {
    for (const produit of CBAM.produits) expect(produitCouvertCBAM(produit)).toBe(true)
    expect(produitCouvertCBAM('textile')).toBe(false)
  })
})

describe('coutCBAM — bornes exactes et cas dégénérés', () => {
  it('produit non couvert : coût nul même à gros tonnage', () => {
    const r = coutCBAM({ produit: 'textile', tonnesImportees: 10_000, intensiteCarbone: 5 })
    expect(r.couvert).toBe(false)
    expect(r.cout).toBe(0)
  })

  it('seuil de minimis : exonéré au seuil exactement, assujetti au seuil + 1 (strict >)', () => {
    const auSeuil = coutCBAM({ produit: 'acier', tonnesImportees: SEUIL })
    expect(auSeuil.exempteMinimis).toBe(true)
    expect(auSeuil.cout).toBe(0)

    const auDessus = coutCBAM({ produit: 'acier', tonnesImportees: SEUIL + 1 })
    expect(auDessus.exempteMinimis).toBe(false)
    expectClose(auDessus.cout, (SEUIL + 1) * CBAM.intensiteCarbone.acier * CBAM.prixCarboneDefaut)
  })

  it('tonnage nul ou négatif : coût nul (clamp à 0)', () => {
    expect(coutCBAM({ produit: 'acier', tonnesImportees: 0 }).cout).toBe(0)
    const r = coutCBAM({ produit: 'acier', tonnesImportees: -100 })
    expect(r.emissionsTCO2).toBe(0)
    expect(r.cout).toBe(0)
  })

  it('prix du carbone clampé aux bornes de la donnée (min et max)', () => {
    const bas = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, prixCarbone: 0 })
    expect(bas.prixCarboneApplique).toBe(PRIX_MIN)
    const haut = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, prixCarbone: 10_000 })
    expect(haut.prixCarboneApplique).toBe(PRIX_MAX)
  })

  it('part de quotas gratuits clampée à [0, 1] : 100 % couverts → coût nul', () => {
    const tout = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, partCouverteQuotasGratuits: 1 })
    expect(tout.partPayante).toBe(0)
    expect(tout.cout).toBe(0)
    const clampHaut = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, partCouverteQuotasGratuits: 2 })
    expect(clampHaut.cout).toBe(0)
    const clampBas = coutCBAM({ produit: 'acier', tonnesImportees: 1_000, partCouverteQuotasGratuits: -1 })
    expect(clampBas.partPayante).toBe(1)
  })

  it('intensités de la table de données appliquées par produit (aluminium, ciment)', () => {
    for (const produit of ['aluminium', 'ciment'] as const) {
      const r = coutCBAM({ produit, tonnesImportees: 1_000 })
      expectClose(r.emissionsTCO2, 1_000 * CBAM.intensiteCarbone[produit], 1e-6)
    }
  })

  it('produit couvert absent de la table sans intensité fournie : coût 0 ; intensité fournie prioritaire', () => {
    const sans = coutCBAM({ produit: 'hydrogene', tonnesImportees: 1_000 })
    expect(sans.couvert).toBe(true)
    expect(sans.intensiteAppliquee).toBe(0)
    expect(sans.cout).toBe(0)

    const avec = coutCBAM({ produit: 'hydrogene', tonnesImportees: 1_000, intensiteCarbone: 10 })
    expectClose(avec.cout, 1_000 * 10 * CBAM.prixCarboneDefaut)
  })

  it('propriété : coût linéaire en tonnage au-dessus du seuil de minimis', () => {
    fc.assert(
      fc.property(
        fc.double({ min: SEUIL + 1, max: 1e6, noNaN: true }),
        fc.double({ min: 1.1, max: 10, noNaN: true }),
        (tonnes, facteur) => {
          const base = coutCBAM({ produit: 'acier', tonnesImportees: tonnes })
          const multiple = coutCBAM({ produit: 'acier', tonnesImportees: tonnes * facteur })
          return Math.abs(multiple.cout - base.cout * facteur) <= Math.abs(base.cout) * 1e-9 + 1e-6
        },
      ),
      { numRuns: 200 },
    )
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('coutCBAM laisse son entrée gelée intacte', () => {
    const input = Object.freeze({ produit: 'acier', tonnesImportees: 1_000, prixCarbone: PRIX_MIN })
    expect(() => coutCBAM(input)).not.toThrow()
    expect(input).toEqual({ produit: 'acier', tonnesImportees: 1_000, prixCarbone: PRIX_MIN })
  })
})
