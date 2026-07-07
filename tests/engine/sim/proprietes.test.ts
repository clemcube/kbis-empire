// Propriétés fast-check de la boucle mensuelle : réconciliation de trésorerie exacte sur
// 36 mois, conservation des parts de marché, déterminisme du seed, sérialisation JSON,
// absence de NaN sur 60 mois.

import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { avancerNMois, resoudreTour } from '../../../src/engine/sim/turnResolver'
import type { DecisionsMensuelles, EtatPartie } from '../../../src/engine/sim/state'
import type { StatutJuridique } from '../../../src/engine/types'

const NUM_RUNS = { numRuns: 50 }
const ARCHETYPES_TESTES = ['food-truck', 'saas-b2b', 'boulangerie'] as const

const arbSeed = fc.integer({ min: 0, max: 2 ** 31 - 1 })
const arbArchetype = fc.constantFrom(...ARCHETYPES_TESTES)
const arbStatut = fc.constantFrom<StatutJuridique>('MICRO', 'SASU', 'EURL')

function nouvellePartie(seed: number, archetypeId: string, statut: StatutJuridique): EtatPartie {
  const input: CreerPartieInput = {
    seed,
    archetypeId,
    nomEntreprise: 'Proptest SARL',
    statut,
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
  }
  return creerPartie(input)
}

/** Vérifie récursivement qu'aucun nombre de la structure n'est NaN ni infini. */
function assertNombresFinis(valeur: unknown, chemin: string): void {
  if (typeof valeur === 'number') {
    expect(Number.isFinite(valeur), `nombre non fini en ${chemin} : ${valeur}`).toBe(true)
  } else if (Array.isArray(valeur)) {
    valeur.forEach((v, i) => assertNombresFinis(v, `${chemin}[${i}]`))
  } else if (valeur !== null && typeof valeur === 'object') {
    for (const [cle, v] of Object.entries(valeur)) assertNombresFinis(v, `${chemin}.${cle}`)
  }
}

describe('propriétés — réconciliation de trésorerie', () => {
  it('36 mois : tresoFin = tresoDebut + Σ encaissements − Σ décaissements (à 1e-6), chaîne continue', () => {
    fc.assert(
      fc.property(arbSeed, arbArchetype, arbStatut, (seed, archetypeId, statut) => {
        let etat = nouvellePartie(seed, archetypeId, statut)
        for (let i = 0; i < 36; i++) {
          const { etat: suivant, rapport } = resoudreTour(etat, {})
          expect(rapport.tresoDebut).toBe(etat.treso)
          expect(
            Math.abs(
              rapport.tresoFin -
                (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
            ),
          ).toBeLessThanOrEqual(1e-6)
          expect(suivant.treso).toBe(rapport.tresoFin)
          etat = suivant
        }
      }),
      NUM_RUNS,
    )
  }, 120_000)

  it('part du joueur + Σ parts concurrents = 1 à chaque tour', () => {
    fc.assert(
      fc.property(arbSeed, arbArchetype, (seed, archetypeId) => {
        let etat = nouvellePartie(seed, archetypeId, 'MICRO')
        for (let i = 0; i < 8; i++) {
          const { etat: suivant, rapport } = resoudreTour(etat, {})
          if (suivant.gameOver !== null) break
          const total =
            rapport.partMarche + suivant.concurrents.reduce((somme, c) => somme + c.partMarche, 0)
          expect(Math.abs(total - 1)).toBeLessThanOrEqual(1e-6)
          etat = suivant
        }
      }),
      NUM_RUNS,
    )
  }, 60_000)
})

describe('déterminisme et sérialisation', () => {
  it('même seed + mêmes décisions sur 24 mois ⇒ états strictement identiques', () => {
    const politique = (e: EtatPartie): DecisionsMensuelles => ({
      budgetMarketing: 200,
      prixVente: e.entreprise.prixReference * 1.03,
      relancerClients: true,
    })
    const a = avancerNMois(nouvellePartie(42, 'food-truck', 'MICRO'), 24, politique)
    const b = avancerNMois(nouvellePartie(42, 'food-truck', 'MICRO'), 24, politique)
    expect(JSON.stringify(a.etat)).toBe(JSON.stringify(b.etat))
    expect(JSON.stringify(a.rapport)).toBe(JSON.stringify(b.rapport))
  })

  it('roundtrip JSON après 12 mois : état équivalent et simulation identique ensuite', () => {
    const { etat } = avancerNMois(nouvellePartie(7, 'saas-b2b', 'SASU'), 12)
    const rejoue = JSON.parse(JSON.stringify(etat)) as EtatPartie
    expect(rejoue).toEqual(etat)
    const suiteOriginale = resoudreTour(etat, { budgetMarketing: 100 })
    const suiteRejouee = resoudreTour(rejoue, { budgetMarketing: 100 })
    expect(JSON.stringify(suiteRejouee.etat)).toBe(JSON.stringify(suiteOriginale.etat))
  })

  it('aucun NaN ni infini dans l’état après 60 mois (3 archétypes, politique par défaut)', () => {
    for (const archetypeId of ARCHETYPES_TESTES) {
      const { etat } = avancerNMois(nouvellePartie(2026, archetypeId, 'MICRO'), 60)
      assertNombresFinis(etat, archetypeId)
      expect(etat.meta.mois).toBe(etat.gameOver === null ? 61 : etat.meta.mois)
    }
  }, 60_000)
})
