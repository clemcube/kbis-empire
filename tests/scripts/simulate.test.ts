// Tests de l'auto-play headless (scripts/simulate.ts) : la politique heuristique renvoie des
// décisions valides et sans irrégularité sur 24 mois d'une partie seedée, et le runner de
// simulation produit des statistiques cohérentes (survie dans [0, 1], causes exhaustives).

import { describe, expect, it } from 'vitest'
import { creerPartie } from '../../src/engine/sim/init'
import { resoudreTour } from '../../src/engine/sim/turnResolver'
import { EVENTS_ACTES_1_2 } from '../../src/data/events'
import {
  POLITIQUE_DESIGN,
  parseArgs,
  politiqueHeuristique,
  simulerParties,
} from '../../scripts/simulate'
import type { EtatPartie } from '../../src/engine/sim/state'

const EFFETS_IRREGULIERS = ['CA_DISSIMULE', 'COTISATIONS_ELUDEES', 'TVA_ELUDEE']

function partie(seed: number): EtatPartie {
  return creerPartie({
    seed,
    archetypeId: 'food-truck',
    nomEntreprise: 'Sim Test',
    statut: 'MICRO',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    areAllocationJournaliere: 40,
    areMoisDroits: 24,
  })
}

describe('politiqueHeuristique — 24 mois d’une partie seedée', () => {
  it('décisions valides chaque mois, aucune irrégularité créée', () => {
    let etat = partie(2026)
    for (let m = 0; m < 24 && etat.gameOver === null; m++) {
      const decisions = politiqueHeuristique(etat)

      // Prix borné à ±15 % du prix de référence.
      const reference = etat.entreprise.prixReference
      expect(decisions.prixVente).toBeGreaterThanOrEqual(
        reference * (1 - POLITIQUE_DESIGN.bornePrix) - 1e-9,
      )
      expect(decisions.prixVente).toBeLessThanOrEqual(
        reference * (1 + POLITIQUE_DESIGN.bornePrix) + 1e-9,
      )

      // Marketing ≥ plancher, relances systématiques, rému nulle tant que l'ARE court (24 mois).
      expect(decisions.budgetMarketing).toBeGreaterThanOrEqual(POLITIQUE_DESIGN.marketingMin)
      expect(decisions.relancerClients).toBe(true)
      expect(decisions.remunerationFondateur).toBe(0)

      // Réponses aux événements : jamais un choix créant une irrégularité quand un choix
      // propre existe, et toujours un index valide.
      for (const [evenementId, index] of Object.entries(decisions.reponsesEvenements ?? {})) {
        const def = EVENTS_ACTES_1_2.find((d) => d.id === evenementId)
        expect(def, evenementId).toBeDefined()
        const choix = def!.choix[index]
        expect(choix, `${evenementId}[${index}]`).toBeDefined()
        const choixPropreExiste = def!.choix.some((c) =>
          c.effets.every((effet) => !EFFETS_IRREGULIERS.includes(effet.type)),
        )
        if (choixPropreExiste) {
          expect(
            choix!.effets.every((effet) => !EFFETS_IRREGULIERS.includes(effet.type)),
            `${evenementId}[${index}]`,
          ).toBe(true)
        }
      }

      etat = resoudreTour(etat, decisions).etat
    }
    expect(etat.irregularites).toEqual({ cotisationsEludees: 0, tvaEludee: 0, caDissimule: 0 })
  })
})

describe('simulerParties — 5 parties × 24 mois', () => {
  const options = {
    n: 5,
    mois: 24,
    difficulte: 'REALISTE' as const,
    archetype: 'food-truck',
    seed: 500,
  }

  it('tourne sans exception et produit des stats cohérentes', () => {
    const sortie = simulerParties(options)
    const stats = sortie.archetypes['food-truck']
    expect(stats).toBeDefined()
    expect(stats!.n).toBe(5)
    expect(stats!.parties).toHaveLength(5)
    expect(stats!.parties.map((p) => p.seed)).toEqual([500, 501, 502, 503, 504])

    // Courbe de survie : 24 points, tous dans [0, 1], décroissante.
    expect(stats!.courbeSurvie).toHaveLength(24)
    for (const [i, s] of stats!.courbeSurvie.entries()) {
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(1)
      if (i > 0) expect(s).toBeLessThanOrEqual(stats!.courbeSurvie[i - 1]! + 1e-12)
    }
    for (const valeur of Object.values(stats!.survieJalons)) {
      expect(valeur).toBeGreaterThanOrEqual(0)
      expect(valeur).toBeLessThanOrEqual(1)
    }
    expect(sortie.survieMedianeHorizon).toBeGreaterThanOrEqual(0)
    expect(sortie.survieMedianeHorizon).toBeLessThanOrEqual(1)

    // Les causes (game over + VIVANTE) couvrent exactement les 5 parties.
    expect(Object.values(stats!.causes).reduce((s, v) => s + v, 0)).toBe(5)
    expect(Number.isFinite(stats!.treso.mediane)).toBe(true)
    expect(Number.isFinite(stats!.caAnnuelMedian)).toBe(true)
    expect(Number.isFinite(stats!.score.mediane)).toBe(true)
  })

  it('est déterministe : mêmes options ⇒ même sortie', () => {
    expect(JSON.stringify(simulerParties(options))).toBe(JSON.stringify(simulerParties(options)))
  })
})

describe('parseArgs', () => {
  it('valeurs par défaut et surcharge (formats --cle valeur et --cle=valeur)', () => {
    expect(parseArgs([])).toEqual({
      n: 20,
      mois: 60,
      difficulte: 'REALISTE',
      archetype: 'all',
      seed: 1000,
    })
    expect(
      parseArgs(['--n', '100', '--difficulte', 'cauchemar', '--archetype', 'boulangerie', '--seed=7', '--mois=12']),
    ).toEqual({ n: 100, mois: 12, difficulte: 'CAUCHEMAR', archetype: 'boulangerie', seed: 7 })
  })
})
