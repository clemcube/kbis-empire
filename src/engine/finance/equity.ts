// P4 — Equity & levées de fonds (acte III) : cap table, dilution proportionnelle, stades de
// financement, bornes de term sheet, valorisation par multiple. Moteur pur (R5/R6) : aucune
// mutation d'entrée, aucun aléa, état 100 % sérialisable. Les paramètres de marché (tickets,
// fourchettes de valo pré-money, dilutions, préférence de liquidation, flottant IPO) viennent
// de GROWTH_2026 (R1) ; les constantes locales ci-dessous sont du DESIGN pur.
// Convention : pct en fraction de 1 (1 = 100 %), alignée sur le golden T16.

import { GROWTH_2026 } from '../../data/growth2026'
import type { StadeFinancement } from '../../data/growth2026'

// Ordre chronologique des stades — DESIGN (progression canonique d'une levée à l'autre),
// utilisé pour « à partir de tel stade » et pour résoudre les chevauchements de tickets
// (SERIE_BC et IPO partagent la borne 10 M€ : le stade le plus précoce gagne).
const ORDRE_STADES: readonly StadeFinancement[] = [
  'LOVE_MONEY',
  'SEED',
  'SERIE_A',
  'SERIE_BC',
  'DETTE_PRIVEE',
  'IPO',
]

// DESIGN — le premier stade où l'investisseur exige un siège au board est la série A.
const STADE_PREMIER_BOARD_SEAT: StadeFinancement = 'SERIE_A'

// APPROX — fallback de DESIGN pour les stades sans fourchette de valo pré-money dans
// GROWTH_2026 (LOVE_MONEY, DETTE_PRIVEE, IPO) : valo bornée entre 1× et 3× le CA annuel.
const VALO_FALLBACK_MULTIPLE_CA: readonly [number, number] = [1, 3]

// APPROX — dilution maximale de DESIGN à l'IPO (GROWTH_2026 ne fixe que le flottant minimal) :
// le fondateur du jeu ne cède jamais la majorité lors de l'introduction. Exportée : c'est la
// borne R2 du moteur sur le montant plaçable (montantLeveMaxIPO, engine/finance/ipo).
export const DILUTION_IPO_MAX = 0.49

export interface PartCapital {
  id: string
  nom: string
  role: 'FONDATEUR' | 'INVESTISSEUR' | 'SALARIES_BSPCE'
  pct: number
}

export interface CapTable {
  parts: PartCapital[]
}

/** Cap table de création : le fondateur détient 100 % (pct = 1). */
export function capTableInitiale(nomFondateur: string): CapTable {
  return { parts: [{ id: 'fondateur', nom: nomFondateur, role: 'FONDATEUR', pct: 1 }] }
}

/**
 * Levée de fonds à dilution proportionnelle : les nouveaux investisseurs prennent
 * montant / (préMoney + montant) ; toutes les parts existantes sont multipliées par le
 * complément, donc Σ pct reste égale à 1. Pure : la cap table d'entrée n'est pas modifiée.
 */
export function leveeDeFonds(input: {
  capTable: CapTable
  montant: number
  preMoney: number
  nomInvestisseur: string
}): { capTable: CapTable; pctNouveauxInvestisseurs: number; postMoney: number } {
  const postMoney = input.preMoney + input.montant
  const pctNouveauxInvestisseurs = input.montant / postMoney
  const facteur = 1 - pctNouveauxInvestisseurs
  const parts = input.capTable.parts.map((part) => ({ ...part, pct: part.pct * facteur }))
  parts.push({
    id: `inv-${input.capTable.parts.length}`,
    nom: input.nomInvestisseur,
    role: 'INVESTISSEUR',
    pct: pctNouveauxInvestisseurs,
  })
  return { capTable: { parts }, pctNouveauxInvestisseurs, postMoney }
}

/**
 * Stade de financement correspondant à un montant levé : premier stade (ordre chronologique)
 * dont le ticket GROWTH_2026 contient le montant. Les stades sans ticket (DETTE_PRIVEE) sont
 * ignorés ; un montant hors de tout ticket (trous entre stades, < ticket love money) → null.
 */
export function stadePourMontant(montant: number): StadeFinancement | null {
  for (const stade of ORDRE_STADES) {
    const ticket = GROWTH_2026.financement.stades[stade].ticket
    if (ticket === null) continue
    // growth2026 élargit ses tuples en number[] (satisfies sous as const) : défauts de
    // destructuration inertes (intervalle vide) pour noUncheckedIndexedAccess.
    const [min = Number.POSITIVE_INFINITY, max = Number.NEGATIVE_INFINITY] = ticket
    if (montant >= min && montant <= max) return stade
  }
  return null
}

/**
 * Bornes de négociation d'une term sheet pour un stade donné. Valo pré-money et dilution :
 * fourchettes de marché GROWTH_2026 quand elles existent ; sinon fallback de DESIGN — valo
 * en multiples du CA annuel (VALO_FALLBACK_MULTIPLE_CA), dilution IPO entre le flottant
 * minimal Euronext (légal) et DILUTION_IPO_MAX. Préférence de liquidation : GROWTH_2026.
 */
export function bornesTermSheet(input: { stade: StadeFinancement; caAnnuel: number }): {
  valoPreMin: number
  valoPreMax: number
  dilutionMin: number
  dilutionMax: number
  liquidationPreference: number
  boardSeat: boolean
} {
  const marche = GROWTH_2026.financement.stades[input.stade]
  // Défauts de destructuration : mêmes raisons que dans stadePourMontant (tuples élargis).
  const [valoPreMin = 0, valoPreMax = 0] = marche.valoPreMoney ?? [
    VALO_FALLBACK_MULTIPLE_CA[0] * input.caAnnuel,
    VALO_FALLBACK_MULTIPLE_CA[1] * input.caAnnuel,
  ]
  const [dilutionMin = 0, dilutionMax = 0] = marche.dilution ?? [
    GROWTH_2026.financement.ipo.flottantMinPctEuronext,
    DILUTION_IPO_MAX,
  ]
  return {
    valoPreMin,
    valoPreMax,
    dilutionMin,
    dilutionMax,
    liquidationPreference: GROWTH_2026.financement.termSheet.liquidationPreference,
    boardSeat:
      ORDRE_STADES.indexOf(input.stade) >= ORDRE_STADES.indexOf(STADE_PREMIER_BOARD_SEAT),
  }
}

/**
 * Valorisation par multiple d'EBITDA. DESIGN : plancher à 0 — un EBITDA négatif ne produit
 * pas de valorisation négative, il rend simplement l'entreprise invendable par ce critère.
 */
export function valorisationSimple(input: { ebitdaAnnuel: number; multiple: number }): number {
  return Math.max(0, input.ebitdaAnnuel * input.multiple)
}

/** Fraction du capital encore détenue par le(s) fondateur(s). */
export function partFondateur(capTable: CapTable): number {
  return capTable.parts
    .filter((part) => part.role === 'FONDATEUR')
    .reduce((somme, part) => somme + part.pct, 0)
}
