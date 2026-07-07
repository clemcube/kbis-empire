// P5 — consolidation du groupe : intégration globale > 50 %, éliminations intragroupe exactes
// (ventes, fees, dividendes), intérêts minoritaires, dette nette, ratio de covenant, pureté.
import { describe, expect, it } from 'vitest'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import {
  consoliderGroupe,
  ratioDetteNetteEbitda,
} from '../../../src/engine/finance/consolidation'
import type { ComptesFiliale } from '../../../src/engine/finance/consolidation'
import { expectClose } from '../../helpers'

const EPS = 1e-9

// 1 mère + 2 filiales intégrées (80 % / 60 %) + 1 filiale à 50 % (exclue) avec flux croisés.
function groupeDeReference(): { mere: ComptesFiliale; filiales: ComptesFiliale[] } {
  return {
    mere: {
      filialeId: 'holding',
      nom: 'KBIS Groupe',
      detentionPct: 1,
      ca: 1_200_000,
      ebitda: 400_000,
      resultatNet: 250_000,
      treso: 500_000,
      detteFinanciere: 2_000_000,
      fluxIntragroupe: [
        { versFilialeId: 'fil-a', montant: 240_000, type: 'MANAGEMENT_FEES' },
        { versFilialeId: 'fil-b', montant: 120_000, type: 'MANAGEMENT_FEES' },
        // fees vers la filiale à 50 % : contrepartie HORS périmètre → non éliminés
        { versFilialeId: 'fil-c', montant: 60_000, type: 'MANAGEMENT_FEES' },
      ],
    },
    filiales: [
      {
        filialeId: 'fil-a',
        nom: 'Atelier Laser SAS',
        detentionPct: 0.8,
        ca: 3_000_000,
        ebitda: 600_000,
        resultatNet: 300_000,
        treso: 200_000,
        detteFinanciere: 1_000_000,
        fluxIntragroupe: [
          { versFilialeId: 'fil-b', montant: 150_000, type: 'VENTES' },
          { versFilialeId: 'holding', montant: 200_000, type: 'DIVIDENDE' },
        ],
      },
      {
        filialeId: 'fil-b',
        nom: 'Menuiserie Reprise SARL',
        detentionPct: 0.6,
        ca: 1_500_000,
        ebitda: 250_000,
        resultatNet: 100_000,
        treso: 100_000,
        detteFinanciere: 400_000,
        fluxIntragroupe: [
          // client tiers : jamais éliminé
          { versFilialeId: 'client-externe', montant: 50_000, type: 'VENTES' },
        ],
      },
      {
        filialeId: 'fil-c',
        nom: 'Coentreprise 50/50',
        detentionPct: 0.5,
        ca: 900_000,
        ebitda: 180_000,
        resultatNet: 90_000,
        treso: 80_000,
        detteFinanciere: 300_000,
        fluxIntragroupe: [{ versFilialeId: 'holding', montant: 30_000, type: 'DIVIDENDE' }],
      },
    ],
  }
}

describe('consoliderGroupe — intégration globale avec flux croisés', () => {
  const conso = consoliderGroupe(groupeDeReference())

  it('CA consolidé : Σ CA du périmètre − ventes internes − management fees intragroupe', () => {
    // (1 200 000 + 3 000 000 + 1 500 000) − (240 000 + 120 000 + 150 000)
    expectClose(conso.caConsolide, 5_190_000, EPS)
  })

  it('EBITDA consolidé : mêmes éliminations d’exploitation que le CA', () => {
    // (400 000 + 600 000 + 250 000) − 510 000
    expectClose(conso.ebitdaConsolide, 740_000, EPS)
  })

  it('intérêts minoritaires = Σ résultat filiale intégrée × (1 − détention)', () => {
    // 300 000 × 0,2 + 100 000 × 0,4
    expectClose(conso.interetsMinoritaires, 100_000, EPS)
  })

  it('résultat net consolidé (part du groupe) : dividendes intragroupe neutralisés, minoritaires déduits', () => {
    // (250 000 + 300 000 + 100 000) − 200 000 (dividende fil-a → holding) − 100 000 (minoritaires)
    expectClose(conso.resultatNetConsolide, 350_000, EPS)
  })

  it('trésorerie et dette nette consolidées à 100 % du périmètre intégré', () => {
    expectClose(conso.tresoConsolidee, 800_000, EPS)
    // (2 000 000 + 1 000 000 + 400 000) − 800 000
    expectClose(conso.detteNetteConsolidee, 2_600_000, EPS)
  })

  it('total des éliminations intragroupe = exploitation (510 k) + dividendes (200 k)', () => {
    expectClose(conso.eliminationsIntragroupe, 710_000, EPS)
  })

  it('détention 50 % → exclue du périmètre (mise en équivalence non modélisée), avec note', () => {
    expect(conso.exclusionsMiseEnEquivalence).toEqual(['fil-c'])
    // ses comptes ne contaminent aucun agrégat : CA sans les 900 k, tréso sans les 80 k,
    // son dividende vers la holding n'est PAS éliminé (il reste un produit pour le groupe)
    expectClose(conso.caConsolide, 5_190_000, EPS)
    expectClose(conso.tresoConsolidee, 800_000, EPS)
  })
})

describe('consoliderGroupe — bornes et cas dégénérés', () => {
  it('détention 50 % + ε → intégrée ; exactement 50 % → exclue (seuil strict)', () => {
    const groupe = groupeDeReference()
    const filiale50 = groupe.filiales[2]!
    expect(consoliderGroupe(groupe).exclusionsMiseEnEquivalence).toContain('fil-c')

    const integree = { ...filiale50, detentionPct: 0.5 + 1e-6 }
    const conso = consoliderGroupe({ mere: groupe.mere, filiales: [...groupe.filiales.slice(0, 2), integree] })
    expect(conso.exclusionsMiseEnEquivalence).toEqual([])
    // le dividende fil-c → holding devient intragroupe (neutralisé au résultat) et les
    // 60 k de fees holding → fil-c deviennent une élimination d'exploitation supplémentaire
    expectClose(conso.caConsolide, 5_190_000 + 900_000 - 60_000, EPS)
    expectClose(
      conso.interetsMinoritaires,
      100_000 + 90_000 * (1 - (0.5 + 1e-6)),
      1e-3,
    )
  })

  it('flux vers une contrepartie hors périmètre (tiers ou filiale exclue) jamais éliminé', () => {
    const conso = consoliderGroupe(groupeDeReference())
    // 60 k de fees vers fil-c (exclue) et 50 k de ventes vers client-externe absents des éliminations
    expectClose(conso.eliminationsIntragroupe, 710_000, EPS)
  })

  it('groupe sans filiale : la conso = les comptes de la mère, zéro élimination ni minoritaire', () => {
    const { mere } = groupeDeReference()
    const conso = consoliderGroupe({ mere, filiales: [] })
    expectClose(conso.caConsolide, mere.ca, EPS)
    expectClose(conso.ebitdaConsolide, mere.ebitda, EPS)
    expectClose(conso.resultatNetConsolide, mere.resultatNet, EPS)
    expectClose(conso.detteNetteConsolidee, mere.detteFinanciere - mere.treso, EPS)
    expect(conso.interetsMinoritaires).toBe(0)
    expect(conso.eliminationsIntragroupe).toBe(0)
    expect(conso.exclusionsMiseEnEquivalence).toEqual([])
  })

  it('pureté : les comptes d’entrée gelés ne sont pas mutés (comparaison profonde)', () => {
    const groupe = groupeDeReference()
    const geler = (objet: object): void => {
      Object.freeze(objet)
      for (const valeur of Object.values(objet)) {
        if (typeof valeur === 'object' && valeur !== null) geler(valeur)
      }
    }
    geler(groupe)
    const avant = structuredClone(groupe)
    consoliderGroupe(groupe)
    expect(groupe).toEqual(avant)
  })
})

describe('ratioDetteNetteEbitda — agrégat des covenants', () => {
  it('groupe de référence : 2 600 000 / 740 000 ≈ 3,51 — sous le covenant GROWTH_2026 (4,5)', () => {
    const conso = consoliderGroupe(groupeDeReference())
    const ratio = ratioDetteNetteEbitda(conso)
    expectClose(ratio, 2_600_000 / 740_000, EPS)
    expect(ratio).toBeLessThanOrEqual(GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax)
  })

  it('dette nette au-delà du covenant : le ratio dépasse le seuil GROWTH_2026', () => {
    const ratio = ratioDetteNetteEbitda({ detteNetteConsolidee: 9_400_000, ebitdaConsolide: 2_000_000 })
    expect(ratio).toBeGreaterThan(GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax)
  })

  it('trésorerie nette (dette nette ≤ 0) → 0 ; EBITDA ≤ 0 avec dette → +Infinity', () => {
    expect(ratioDetteNetteEbitda({ detteNetteConsolidee: -500_000, ebitdaConsolide: 300_000 })).toBe(0)
    expect(ratioDetteNetteEbitda({ detteNetteConsolidee: 0, ebitdaConsolide: -100_000 })).toBe(0)
    expect(ratioDetteNetteEbitda({ detteNetteConsolidee: 1_000_000, ebitdaConsolide: 0 })).toBe(
      Number.POSITIVE_INFINITY,
    )
    expect(ratioDetteNetteEbitda({ detteNetteConsolidee: 1_000_000, ebitdaConsolide: -50_000 })).toBe(
      Number.POSITIVE_INFINITY,
    )
  })
})
