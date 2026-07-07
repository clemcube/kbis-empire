// P4 — equity & levées : cap table initiale, dilution proportionnelle (Σ = 1, pureté),
// stades par ticket aux bornes, bornes de term sheet, valorisation par multiple.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import {
  bornesTermSheet,
  capTableInitiale,
  leveeDeFonds,
  partFondateur,
  stadePourMontant,
  valorisationSimple,
} from '../../../src/engine/finance/equity'
import type { CapTable } from '../../../src/engine/finance/equity'
import { expectClose } from '../../helpers'

const EPS = 1e-9

function sommePct(capTable: CapTable): number {
  return capTable.parts.reduce((somme, part) => somme + part.pct, 0)
}

describe('capTableInitiale', () => {
  it('le fondateur détient 100 % (pct = 1, role FONDATEUR, nom conservé)', () => {
    const capTable = capTableInitiale('Clémentine Kbis')
    expect(capTable.parts).toHaveLength(1)
    expect(capTable.parts[0]).toMatchObject({ role: 'FONDATEUR', nom: 'Clémentine Kbis', pct: 1 })
    expect(partFondateur(capTable)).toBe(1)
  })
})

describe('leveeDeFonds', () => {
  it('seed 1 M sur 3 M pré-money → nouveaux 25 %, fondateur 75 %, post-money 4 M', () => {
    const r = leveeDeFonds({
      capTable: capTableInitiale('F'),
      montant: 1_000_000,
      preMoney: 3_000_000,
      nomInvestisseur: 'BA Dijon',
    })
    expectClose(r.pctNouveauxInvestisseurs, 0.25, EPS)
    expectClose(r.postMoney, 4_000_000, EPS)
    expectClose(partFondateur(r.capTable), 0.75, EPS)
  })

  it("la nouvelle part porte le nom de l'investisseur, le role INVESTISSEUR et un id déterministe", () => {
    const r = leveeDeFonds({
      capTable: capTableInitiale('F'),
      montant: 2_000_000,
      preMoney: 8_000_000,
      nomInvestisseur: 'Fonds Alpha',
    })
    const investisseur = r.capTable.parts.find((p) => p.role === 'INVESTISSEUR')
    expect(investisseur).toMatchObject({ nom: 'Fonds Alpha', id: 'inv-1' })
    expectClose(investisseur?.pct ?? 0, 0.20, EPS)
  })

  it('Σ pct = 1 (±1e-9) après 3 levées successives, fondateur = Π(1 − dᵢ)', () => {
    const l1 = leveeDeFonds({ capTable: capTableInitiale('F'), montant: 500_000, preMoney: 2_000_000, nomInvestisseur: 'Seed VC' })
    const l2 = leveeDeFonds({ capTable: l1.capTable, montant: 4_000_000, preMoney: 12_000_000, nomInvestisseur: 'Série A VC' })
    const l3 = leveeDeFonds({ capTable: l2.capTable, montant: 20_000_000, preMoney: 60_000_000, nomInvestisseur: 'Série B VC' })
    expectClose(sommePct(l3.capTable), 1, EPS)
    const attendu = (1 - l1.pctNouveauxInvestisseurs) * (1 - l2.pctNouveauxInvestisseurs) * (1 - l3.pctNouveauxInvestisseurs)
    expectClose(partFondateur(l3.capTable), attendu, EPS)
    expect(l3.capTable.parts).toHaveLength(4)
  })

  it("ne mute pas la cap table d'entrée (entrée gelée + comparaison profonde)", () => {
    const capTable = capTableInitiale('F')
    capTable.parts.forEach((p) => Object.freeze(p))
    Object.freeze(capTable.parts)
    Object.freeze(capTable)
    const avant = structuredClone(capTable)
    leveeDeFonds({ capTable, montant: 1_000_000, preMoney: 4_000_000, nomInvestisseur: 'X' })
    expect(capTable).toEqual(avant)
  })

  it('propriété : Σ pct = 1 (±1e-9) et chaque pct ∈ ]0, 1[ après 3 levées aléatoires bornées', () => {
    const arbMontant = fc.double({ min: 10_000, max: 50_000_000, noNaN: true })
    const arbPreMoney = fc.double({ min: 100_000, max: 200_000_000, noNaN: true })
    fc.assert(
      fc.property(
        fc.array(fc.tuple(arbMontant, arbPreMoney), { minLength: 3, maxLength: 3 }),
        (levees) => {
          let capTable = capTableInitiale('F')
          let produitRestant = 1
          for (const [montant, preMoney] of levees) {
            const r = leveeDeFonds({ capTable, montant, preMoney, nomInvestisseur: 'VC' })
            produitRestant *= 1 - r.pctNouveauxInvestisseurs
            capTable = r.capTable
          }
          return (
            Math.abs(sommePct(capTable) - 1) <= EPS &&
            Math.abs(partFondateur(capTable) - produitRestant) <= EPS &&
            capTable.parts.every((p) => p.pct > 0 && p.pct < 1)
          )
        },
      ),
      { numRuns: 200 },
    )
  })
})

describe('stadePourMontant', () => {
  // growth2026 élargit ses tuples en number[] : destructuration avec défauts (jamais atteints)
  // pour noUncheckedIndexedAccess.
  const stades = GROWTH_2026.financement.stades
  const [loveMin = 0, loveMax = 0] = stades.LOVE_MONEY.ticket
  const [seedMin = 0, seedMax = 0] = stades.SEED.ticket
  const [serieAMin = 0, serieAMax = 0] = stades.SERIE_A.ticket
  const [serieBCMin = 0, serieBCMax = 0] = stades.SERIE_BC.ticket

  it('bornes exactes des tickets → stade correspondant', () => {
    expect(stadePourMontant(loveMin)).toBe('LOVE_MONEY')
    expect(stadePourMontant(loveMax)).toBe('LOVE_MONEY')
    expect(stadePourMontant(seedMin)).toBe('SEED')
    expect(stadePourMontant(seedMax)).toBe('SEED')
    expect(stadePourMontant(serieAMin)).toBe('SERIE_A')
    expect(stadePourMontant(serieAMax)).toBe('SERIE_A')
    expect(stadePourMontant(serieBCMax)).toBe('SERIE_BC')
  })

  it('trous entre tickets et montant sous le ticket love money → null', () => {
    expect(stadePourMontant(loveMin - 1)).toBeNull()
    expect(stadePourMontant(loveMax + 1)).toBeNull()
    expect(stadePourMontant(seedMax + 1)).toBeNull()
    expect(stadePourMontant(serieAMax + 1)).toBeNull()
  })

  it('chevauchement SERIE_BC/IPO : la borne partagée revient au stade le plus précoce, au-delà → IPO', () => {
    expect(stadePourMontant(serieBCMin)).toBe('SERIE_BC')
    expect(stadePourMontant(serieBCMax + 1)).toBe('IPO')
    expect(stadePourMontant(1_000_000_000)).toBe('IPO')
  })
})

describe('bornesTermSheet', () => {
  it('SEED : fourchettes GROWTH_2026, liquidation preference du term sheet, pas de board seat', () => {
    const b = bornesTermSheet({ stade: 'SEED', caAnnuel: 800_000 })
    expect(b.valoPreMin).toBe(GROWTH_2026.financement.stades.SEED.valoPreMoney[0])
    expect(b.valoPreMax).toBe(GROWTH_2026.financement.stades.SEED.valoPreMoney[1])
    expect(b.dilutionMin).toBe(GROWTH_2026.financement.stades.SEED.dilution[0])
    expect(b.dilutionMax).toBe(GROWTH_2026.financement.stades.SEED.dilution[1])
    expect(b.liquidationPreference).toBe(GROWTH_2026.financement.termSheet.liquidationPreference)
    expect(b.boardSeat).toBe(false)
  })

  it('SERIE_A : board seat exigé, valo pré-money dans la fourchette GROWTH_2026', () => {
    const b = bornesTermSheet({ stade: 'SERIE_A', caAnnuel: 3_000_000 })
    expect(b.boardSeat).toBe(true)
    expect(b.valoPreMin).toBe(GROWTH_2026.financement.stades.SERIE_A.valoPreMoney[0])
    expect(b.valoPreMax).toBe(GROWTH_2026.financement.stades.SERIE_A.valoPreMoney[1])
    expect(b.dilutionMin).toBeLessThanOrEqual(b.dilutionMax)
  })

  it('LOVE_MONEY (pas de fourchette marché) : fallback proportionnel au CA, dilution nulle, pas de board seat', () => {
    const b1 = bornesTermSheet({ stade: 'LOVE_MONEY', caAnnuel: 300_000 })
    const b2 = bornesTermSheet({ stade: 'LOVE_MONEY', caAnnuel: 600_000 })
    expect(b1.valoPreMin).toBeGreaterThan(0)
    expect(b1.valoPreMin).toBeLessThan(b1.valoPreMax)
    expectClose(b2.valoPreMin, 2 * b1.valoPreMin, EPS)
    expectClose(b2.valoPreMax, 2 * b1.valoPreMax, EPS)
    expect(b1.dilutionMin).toBe(0)
    expect(b1.dilutionMax).toBe(0)
    expect(b1.boardSeat).toBe(false)
  })

  it('IPO : dilution minimale = flottant minimal Euronext (légal), board seat exigé', () => {
    const b = bornesTermSheet({ stade: 'IPO', caAnnuel: 80_000_000 })
    expect(b.dilutionMin).toBe(GROWTH_2026.financement.ipo.flottantMinPctEuronext)
    expect(b.dilutionMax).toBeGreaterThan(b.dilutionMin)
    expect(b.dilutionMax).toBeLessThan(0.5)
    expect(b.boardSeat).toBe(true)
  })
})

describe('valorisationSimple', () => {
  it('EBITDA 500 k × multiple 6 → 3 M ; EBITDA négatif → 0', () => {
    expect(valorisationSimple({ ebitdaAnnuel: 500_000, multiple: 6 })).toBe(3_000_000)
    expect(valorisationSimple({ ebitdaAnnuel: -200_000, multiple: 6 })).toBe(0)
  })
})

describe('partFondateur', () => {
  it('cap table initiale → 1 ; après une levée de 20 % → 0,8', () => {
    const capTable = capTableInitiale('F')
    expect(partFondateur(capTable)).toBe(1)
    const r = leveeDeFonds({ capTable, montant: 2_000_000, preMoney: 8_000_000, nomInvestisseur: 'VC' })
    expectClose(partFondateur(r.capTable), 0.8, EPS)
  })
})
