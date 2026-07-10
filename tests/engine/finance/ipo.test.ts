// Tests unitaires IPO (P6, acte V). Toutes les valeurs de test dérivent de
// GROWTH_2026.financement.ipo (R1). Conventions cap table : equity.ts / golden T16.
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { capTableInitiale, leveeDeFonds, partFondateur } from '../../../src/engine/finance/equity'
import { eligibleIPO, structurerIPO } from '../../../src/engine/finance/ipo'
import { expectClose } from '../../helpers'

const IPO = GROWTH_2026.financement.ipo
const [DECOTE_MIN = 0, DECOTE_MAX = 0] = IPO.decoteIntroduction
const [COUTS_MIN = 0, COUTS_MAX = 0] = IPO.coutsPctMontant
const EPS = 1e-9

function sommePct(parts: { pct: number }[]): number {
  return parts.reduce((somme, p) => somme + p.pct, 0)
}

describe('eligibleIPO — conditions des données', () => {
  it('montant exactement au minimum et historique exactement au minimum : éligible', () => {
    const r = eligibleIPO({ montantVise: IPO.montantMin, anneesComptesCertifies: IPO.anneesComptesCertifiesMin })
    expect(r).toEqual({ eligible: true, motifs: [] })
  })

  it('montant au minimum − 1 € : motif MONTANT_INSUFFISANT', () => {
    const r = eligibleIPO({ montantVise: IPO.montantMin - 1, anneesComptesCertifies: IPO.anneesComptesCertifiesMin })
    expect(r.eligible).toBe(false)
    expect(r.motifs).toEqual(['MONTANT_INSUFFISANT'])
  })

  it('historique de comptes insuffisant : motif dédié ; les deux manquent : deux motifs', () => {
    const r = eligibleIPO({ montantVise: IPO.montantMin, anneesComptesCertifies: IPO.anneesComptesCertifiesMin - 1 })
    expect(r.motifs).toEqual(['HISTORIQUE_COMPTES_INSUFFISANT'])
    const r2 = eligibleIPO({ montantVise: 0, anneesComptesCertifies: 0 })
    expect(r2.motifs).toEqual(['MONTANT_INSUFFISANT', 'HISTORIQUE_COMPTES_INSUFFISANT'])
  })
})

describe('structurerIPO — décote, flottant, produit net, dilution', () => {
  const capTable = capTableInitiale('Fondatrice')
  const preIPO = 100_000_000
  const montantLeve = 40_000_000

  it('la décote s’applique à la pré-money, la dilution suit les conventions de equity.ts', () => {
    const r = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve, decote: DECOTE_MIN })
    expectClose(r.decoteAppliquee, DECOTE_MIN, 0)
    expectClose(r.valorisationIntroduction, preIPO * (1 - DECOTE_MIN))
    expectClose(r.postMoney, r.valorisationIntroduction + montantLeve)
    expectClose(r.flottantPct, montantLeve / r.postMoney, EPS)
    // Mêmes conventions que leveeDeFonds (Σ pct = 1, dilution proportionnelle).
    const attendu = leveeDeFonds({
      capTable,
      montant: montantLeve,
      preMoney: preIPO * (1 - DECOTE_MIN),
      nomInvestisseur: 'X',
    })
    expectClose(r.flottantPct, attendu.pctNouveauxInvestisseurs, EPS)
    expect(Math.abs(sommePct(r.capTable.parts) - 1)).toBeLessThanOrEqual(EPS)
    expectClose(partFondateur(r.capTable), 1 - r.flottantPct, EPS)
  })

  it('décote clampée aux bornes de la donnée ; défaut = milieu de fourchette', () => {
    const sous = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve, decote: 0 })
    expect(sous.decoteAppliquee).toBe(DECOTE_MIN)
    const sur = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve, decote: 0.9 })
    expect(sur.decoteAppliquee).toBe(DECOTE_MAX)
    const defaut = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve })
    expectClose(defaut.decoteAppliquee, (DECOTE_MIN + DECOTE_MAX) / 2, EPS)
  })

  it('coûts clampés aux bornes, produit net = brut − coûts', () => {
    const bas = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve, coutsPct: 0 })
    expectClose(bas.couts, montantLeve * COUTS_MIN)
    expectClose(bas.produitNet, montantLeve * (1 - COUTS_MIN))
    const haut = structurerIPO({ capTable, valorisationPreIPO: preIPO, montantLeve, coutsPct: 1 })
    expectClose(haut.couts, montantLeve * COUTS_MAX)
    expect(bas.produitBrut).toBe(montantLeve)
  })

  it('flottant Euronext : conforme ssi flottant ≥ % minimal de la donnée', () => {
    // montant calibré pour un flottant exactement au minimum : m = pct × (valoIntro + m).
    const valoIntro = preIPO * (1 - DECOTE_MIN)
    const pctMin = IPO.flottantMinPctEuronext
    const montantExact = (pctMin * valoIntro) / (1 - pctMin)
    const exact = structurerIPO({
      capTable,
      valorisationPreIPO: preIPO,
      montantLeve: montantExact,
      decote: DECOTE_MIN,
      marche: 'EURONEXT',
    })
    expectClose(exact.flottantPct, pctMin, 1e-9)
    expect(exact.flottantConforme).toBe(true)

    const insuffisant = structurerIPO({
      capTable,
      valorisationPreIPO: preIPO,
      montantLeve: montantExact * 0.99,
      decote: DECOTE_MIN,
      marche: 'EURONEXT',
    })
    expect(insuffisant.flottantConforme).toBe(false)
  })

  it('flottant Euronext Growth : conforme ssi flottant en valeur ≥ minimum en €', () => {
    // En primaire pur, flottant en valeur = montant levé.
    const conforme = structurerIPO({
      capTable,
      valorisationPreIPO: preIPO,
      montantLeve: IPO.flottantMinEuronextGrowth,
      marche: 'EURONEXT_GROWTH',
    })
    expect(conforme.flottantConforme).toBe(true)
    const insuffisant = structurerIPO({
      capTable,
      valorisationPreIPO: preIPO,
      montantLeve: IPO.flottantMinEuronextGrowth - 1,
      marche: 'EURONEXT_GROWTH',
    })
    expect(insuffisant.flottantConforme).toBe(false)
  })

  it('cap table multi-actionnaires : toutes les parts diluées du même facteur', () => {
    const t0 = capTableInitiale('F')
    const t1 = leveeDeFonds({ capTable: t0, montant: 5_000_000, preMoney: 20_000_000, nomInvestisseur: 'VC' })
    const r = structurerIPO({ capTable: t1.capTable, valorisationPreIPO: preIPO, montantLeve, decote: DECOTE_MIN })
    const facteur = 1 - r.flottantPct
    for (const [i, part] of t1.capTable.parts.entries()) {
      expectClose(r.capTable.parts[i]?.pct ?? Number.NaN, part.pct * facteur, EPS)
    }
    expect(r.capTable.parts.at(-1)?.nom).toBe('Marché (flottant)')
  })

  it('valorisation pré-IPO négative : plancher 0 — le marché prend tout', () => {
    const r = structurerIPO({ capTable, valorisationPreIPO: -1, montantLeve, decote: DECOTE_MIN })
    expect(r.valorisationIntroduction).toBe(0)
    expectClose(r.flottantPct, 1, EPS)
  })

  it('propriété : Σ pct = 1 et produit net = brut × (1 − coûts clampés) pour des entrées bornées', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1_000_000, max: 5e9, noNaN: true }),
        fc.double({ min: IPO.montantMin, max: 1e9, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (valo, montant, decote, coutsPct) => {
          const r = structurerIPO({
            capTable,
            valorisationPreIPO: valo,
            montantLeve: montant,
            decote,
            coutsPct,
          })
          const coutsClampes = Math.min(Math.max(coutsPct, COUTS_MIN), COUTS_MAX)
          return (
            Math.abs(sommePct(r.capTable.parts) - 1) <= EPS &&
            r.decoteAppliquee >= DECOTE_MIN &&
            r.decoteAppliquee <= DECOTE_MAX &&
            Math.abs(r.produitNet - montant * (1 - coutsClampes)) <= 1e-6 * montant &&
            r.flottantPct > 0 &&
            r.flottantPct <= 1
          )
        },
      ),
      { numRuns: 200 },
    )
  })
})

describe('pureté (R5) — les entrées ne sont jamais mutées', () => {
  it('structurerIPO laisse la cap table gelée intacte', () => {
    const capTable = capTableInitiale('F')
    Object.freeze(capTable.parts[0])
    Object.freeze(capTable.parts)
    Object.freeze(capTable)
    const avant = structuredClone(capTable)
    expect(() =>
      structurerIPO({ capTable, valorisationPreIPO: 50_000_000, montantLeve: IPO.montantMin }),
    ).not.toThrow()
    expect(capTable).toEqual(avant)
  })
})
