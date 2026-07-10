// Intégration P3 — critère de sortie « SPRINT FINISSABLE » : une partie complète pilotée
// UNIQUEMENT via le store (useGameStore.getState()), de nouvellePartie à l'écran FIN.
// Cas 1 : 60 clôtures mensuelles (politique simple : relances, prix constant) → FIN sans
// exception, score calculable. Cas 2 : game over forcé (trésorerie très négative + impayés
// fiscaux) → le moteur prononce une cause et le store route sur FIN.
// Trajectoire validée en headless (R6) : seed 4242, conseil-b2b, SASU, REALISTE, SPRINT.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { clear } from 'idb-keyval'
import { calculerScoreV1 } from '../../src/engine/sim/score'
import type { CauseGameOver, EtatPartie } from '../../src/engine/sim/state'
import { useGameStore } from '../../src/store/gameStore'

const DUREE_SPRINT_MOIS = 60
const CAUSES_VALIDES: CauseGameOver[] = ['LIQUIDATION_JUDICIAIRE', 'RADIATION', 'ABANDON']

const CONFIG_SPRINT = {
  seed: 4242,
  archetypeId: 'conseil-b2b',
  nomEntreprise: 'Cabinet Intégral',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'SPRINT',
} as const

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
})

describe('SPRINT FINISSABLE — run complète via le store uniquement', () => {
  it(
    'nouvellePartie (SPRINT, REALISTE, conseil-b2b, seed 4242) puis 60 × finDuMois ' +
      '(relances, prix constant) finit sur FIN sans exception, avec un score calculable',
    async () => {
      useGameStore.getState().nouvellePartie(CONFIG_SPRINT)
      expect(useGameStore.getState().ecran).toBe('COCKPIT')

      const prixConstant = etatCourant().entreprise.prixVente

      for (let tour = 1; tour <= DUREE_SPRINT_MOIS; tour++) {
        await useGameStore.getState().finDuMois({
          relancerClients: true,
          prixVente: prixConstant,
          // Guichet réel (P5bis) : le joueur honnête signe son parapheur chaque mois — un
          // clic par mois ([Tout signer], §5.1) ; l'ignorer mène à la radiation.
          signerToutParapheur: true,
        })
        if (tour < DUREE_SPRINT_MOIS) {
          expect(useGameStore.getState().ecran).toBe('COCKPIT')
        }
      }

      const store = useGameStore.getState()
      expect(store.ecran).toBe('FIN')
      const etat = etatCourant()
      expect(etat.gameOver).toBeNull()
      expect(etat.meta.mois).toBe(DUREE_SPRINT_MOIS + 1)
      expect(etat.historique).toHaveLength(DUREE_SPRINT_MOIS)
      expect(etat.entreprise.prixVente).toBe(prixConstant)

      // Score calculable : le même appel que l'écran FinDeRun, fini et titré.
      const { score, titre } = calculerScoreV1(etat)
      expect(Number.isFinite(score)).toBe(true)
      expect(score).toBeGreaterThanOrEqual(0)
      expect(['Survivant', 'Patron', 'Bâtisseur']).toContain(titre)
    },
  )

  it('même seed ⇒ même fin de run (déterminisme R6 à travers le store)', async () => {
    async function jouerRunComplete(): Promise<EtatPartie> {
      useGameStore.setState(useGameStore.getInitialState(), true)
      useGameStore.getState().nouvellePartie(CONFIG_SPRINT)
      const prixConstant = etatCourant().entreprise.prixVente
      for (let tour = 1; tour <= DUREE_SPRINT_MOIS; tour++) {
        await useGameStore.getState().finDuMois({
          relancerClients: true,
          prixVente: prixConstant,
          signerToutParapheur: true,
        })
      }
      return etatCourant()
    }
    const premiere = await jouerRunComplete()
    const seconde = await jouerRunComplete()
    expect(seconde).toEqual(premiere)
    expect(calculerScoreV1(seconde)).toEqual(calculerScoreV1(premiere))
  })
})

describe('game over forcé — trésorerie très négative + impayés fiscaux', () => {
  it('le moteur prononce une cause et le store route sur FIN', async () => {
    useGameStore.getState().nouvellePartie(CONFIG_SPRINT)

    // État de détresse injecté : très en dessous du découvert autorisé, et impayés
    // fiscaux consécutifs déjà au seuil d'assignation — les échéances suivantes resteront
    // impayées faute de trésorerie.
    const enDetresse = structuredClone(etatCourant())
    enDetresse.treso = -1_000_000
    enDetresse.compteurs.moisImpayesFiscauxConsecutifs = 3
    useGameStore.setState({ etat: enDetresse })

    for (let tour = 1; tour <= 6 && useGameStore.getState().ecran !== 'FIN'; tour++) {
      await useGameStore.getState().finDuMois({})
    }

    const store = useGameStore.getState()
    expect(store.ecran).toBe('FIN')
    const etat = etatCourant()
    expect(etat.gameOver).not.toBeNull()
    expect(CAUSES_VALIDES).toContain(etat.gameOver)
    expect(etat.gameOver).toBe('LIQUIDATION_JUDICIAIRE')

    // L'écran FIN reste capable d'afficher un score (plancher 0, titre « Radié »).
    const { score, titre } = calculerScoreV1(etat)
    expect(Number.isFinite(score)).toBe(true)
    expect(titre).toBe('Radié')
  })
})
