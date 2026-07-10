// Tests du TUTORIEL (données src/data/tutoriel.ts + orchestration gameStore) : la séquence
// avance sur les déclencheurs (« saut avant »), jamais hors DECOUVERTE, skip DÉFINITIF
// (persisté dans la méta), dernière étape refermée = tutoriel fait.

import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { clear } from 'idb-keyval'
import { SEQUENCE_TUTORIEL } from '../../src/data/tutoriel'
import { chargerMetaProfil } from '../../src/store/meta'
import { etapeTutorielCourante, tutorielActif, useGameStore } from '../../src/store/gameStore'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { Difficulte } from '../../src/engine/sim/state'

function configPartie(difficulte: Difficulte, seed = 5): CreerPartieInput {
  return {
    seed,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'École du Guichet',
    statut: 'MICRO',
    difficulte,
    modeRun: 'SPRINT',
  }
}

function courante() {
  return etapeTutorielCourante(useGameStore.getState())
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
})

describe('tutoriel — activation', () => {
  it("phase 0 : actif à l'écran CREATION (aucune partie), PHASE0_VOLET_1 affiche la première étape", () => {
    expect(tutorielActif(useGameStore.getState())).toBe(false) // ACCUEIL : pas de tutoriel
    useGameStore.getState().allerA('CREATION')
    expect(tutorielActif(useGameStore.getState())).toBe(true)
    useGameStore.getState().signalerTutoriel('PHASE0_VOLET_1')
    expect(courante()?.id).toBe('tuto/bienvenue')
  })

  it('nouvellePartie DECOUVERTE : le store signale PREMIER_TOUR de lui-même', () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    expect(courante()?.id).toBe('tuto/cockpit')
  })

  it('JAMAIS hors DECOUVERTE : en REALISTE et CAUCHEMAR, aucun signal ne produit d\'étape', () => {
    for (const difficulte of ['REALISTE', 'CAUCHEMAR'] as const) {
      useGameStore.setState(useGameStore.getInitialState(), true)
      useGameStore.getState().nouvellePartie(configPartie(difficulte))
      expect(courante()).toBeNull()
      useGameStore.getState().signalerTutoriel('PREMIERE_BANNETTE')
      expect(courante()).toBeNull()
      expect(tutorielActif(useGameStore.getState())).toBe(false)
    }
  })
})

describe('tutoriel — avancement sur les déclencheurs', () => {
  it('la séquence avance : fermer une étape, signaler la suivante', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    expect(courante()?.id).toBe('tuto/cockpit')
    await useGameStore.getState().fermerEtapeTutoriel()
    expect(courante()).toBeNull()
    useGameStore.getState().signalerTutoriel('PREMIERE_BANNETTE')
    expect(courante()?.id).toBe('tuto/bannette')
    await useGameStore.getState().fermerEtapeTutoriel()
    useGameStore.getState().signalerTutoriel('PREMIER_PARAPHEUR')
    expect(courante()?.id).toBe('tuto/parapheur')
  })

  it('« saut avant » : un déclencheur tardif saute les étapes naturellement dépassées, sans jamais reculer', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    await useGameStore.getState().fermerEtapeTutoriel() // tuto/cockpit lu
    useGameStore.getState().signalerTutoriel('PREMIER_RAPPORT')
    expect(courante()?.id).toBe('tuto/rapport')
    await useGameStore.getState().fermerEtapeTutoriel()
    // Un déclencheur d'étape déjà dépassée ne fait pas reculer la séquence.
    useGameStore.getState().signalerTutoriel('PREMIERE_BANNETTE')
    expect(courante()).toBeNull()
  })

  it("l'étape affichée prime : un signal concurrent ne l'écrase pas", () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    expect(courante()?.id).toBe('tuto/cockpit')
    useGameStore.getState().signalerTutoriel('PREMIERE_BANNETTE')
    expect(courante()?.id).toBe('tuto/cockpit')
  })

  it('finDuMois signale PREMIER_RAPPORT après la clôture (auto-signal du store)', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    await useGameStore.getState().fermerEtapeTutoriel()
    await useGameStore.getState().finDuMois({})
    expect(courante()?.id).toBe('tuto/rapport')
  })
})

describe('tutoriel — fin et skip définitif', () => {
  it('dérouler TOUTE la séquence puis fermer la dernière étape marque tutorielFait (persisté)', async () => {
    useGameStore.getState().allerA('CREATION')
    for (const etape of SEQUENCE_TUTORIEL) {
      useGameStore.getState().signalerTutoriel(etape.declencheur)
      expect(courante()?.id).toBe(etape.id)
      await useGameStore.getState().fermerEtapeTutoriel()
    }
    expect(useGameStore.getState().metaProfil.tutorielFait).toBe(true)
    expect((await chargerMetaProfil()).tutorielFait).toBe(true)
    // Plus jamais d'étape, même sur un signal valide.
    useGameStore.getState().signalerTutoriel('PHASE0_VOLET_1')
    expect(courante()).toBeNull()
  })

  it('passerTutoriel : skip DÉFINITIF — persisté, il survit au redémarrage et aux runs suivantes', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    expect(courante()).not.toBeNull()
    await useGameStore.getState().passerTutoriel()
    expect(courante()).toBeNull()
    expect((await chargerMetaProfil()).tutorielFait).toBe(true)
    // Nouvelle run DECOUVERTE : rien ne se raffiche.
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE', 6))
    expect(courante()).toBeNull()
    // Redémarrage simulé : la méta rechargée maintient l'extinction.
    useGameStore.setState(useGameStore.getInitialState(), true)
    await useGameStore.getState().initialiserMetaProfil()
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE', 7))
    expect(courante()).toBeNull()
    expect(useGameStore.getState().metaProfil.tutorielFait).toBe(true)
  })

  it('retourner en phase 0 (CREATION) remet la séquence au départ pour une nouvelle tentative', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    await useGameStore.getState().fermerEtapeTutoriel()
    useGameStore.getState().signalerTutoriel('PREMIER_RAPPORT') // avancé loin dans la séquence
    useGameStore.getState().quitterVersAccueil()
    useGameStore.getState().allerA('CREATION')
    useGameStore.getState().signalerTutoriel('PHASE0_VOLET_1')
    expect(courante()?.id).toBe('tuto/bienvenue')
  })
})
