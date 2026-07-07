// Tests du store de jeu (Zustand v5, sans React : useGameStore.getState().action(...)).
// IndexedDB simulée par fake-indexeddb ; resoudreTour est espionné (implémentation RÉELLE
// conservée) uniquement pour vérifier la fusion des réponses aux événements.
// Les seeds « sans contrôle » / « avec contrôle » sont recherchées dynamiquement via le
// moteur (déterminisme R6) : les tests restent robustes aux rééquilibrages du pool d'événements.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { clear } from 'idb-keyval'
import { creerPartie } from '../../src/engine/sim/init'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import { resoudreTour } from '../../src/engine/sim/turnResolver'
import type { DecisionsMensuelles, EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { charger as chargerSlotDirect, sauvegarder as sauvegarderSlotDirect } from '../../src/store/saves'
import type { EnveloppeSauvegarde } from '../../src/store/saves'
import { useGameStore } from '../../src/store/gameStore'

vi.mock('../../src/engine/sim/turnResolver', async (importOriginal) => {
  const reel = await importOriginal<typeof import('../../src/engine/sim/turnResolver')>()
  return { ...reel, resoudreTour: vi.fn(reel.resoudreTour) }
})

const spyResoudreTour = vi.mocked(resoudreTour)

function configPartie(seed: number, surcharge: Partial<CreerPartieInput> = {}): CreerPartieInput {
  return {
    seed,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Bureau des Simulations',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
    ...surcharge,
  }
}

const EMBAUCHE_TEST: NonNullable<DecisionsMensuelles['embauches']>[number] = {
  poste: 'Consultant junior',
  brutMensuel: 2200,
  contrat: 'CDI',
}

function rapportAvecControle(rapport: RapportMensuel): boolean {
  return rapport.evenements.some((e) => e.id.includes('ctrl') || e.id.includes('controle'))
}

/** Première seed dont le mois 1 (avec ces décisions) ne tire AUCUN événement de contrôle. */
function chercherSeedSansControleAuMois1(decisions: DecisionsMensuelles = {}): number {
  for (let seed = 1; seed <= 50; seed++) {
    const resultat = resoudreTour(creerPartie(configPartie(seed)), decisions)
    if (!rapportAvecControle(resultat.rapport)) return seed
  }
  throw new Error('Aucune seed sans contrôle au mois 1 sur 50 — pool d\'événements modifié ?')
}

/** Première (seed, nb de tours) où un contrôle est tiré, en embauchant chaque mois — la
 *  trajectoire est rejouée à l'identique via le store (mêmes décisions, même seed ⇒ R6). */
function chercherControleAvecEmbauches(): { seed: number; nbTours: number } {
  for (let seed = 1; seed <= 200; seed++) {
    let etat = creerPartie(configPartie(seed))
    for (let tour = 1; tour <= 12; tour++) {
      const resultat = resoudreTour(etat, { embauches: [EMBAUCHE_TEST] })
      if (rapportAvecControle(resultat.rapport)) return { seed, nbTours: tour }
      etat = resultat.etat
      if (etat.gameOver !== null) break
    }
  }
  throw new Error('Aucun contrôle tiré sur 200 seeds × 12 mois — pool d\'événements modifié ?')
}

function enveloppeDe(etat: EtatPartie): string {
  const enveloppe: EnveloppeSauvegarde = { formatVersion: 1, dateExport: null, etat }
  return JSON.stringify(enveloppe)
}

function etatAuMois(etat: EtatPartie, mois: number): EtatPartie {
  const copie = structuredClone(etat)
  copie.meta = {
    ...copie.meta,
    mois,
    moisCalendaire: ((mois - 1) % 12) + 1,
    annee: copie.meta.annee + Math.floor((mois - 1) / 12),
  }
  return copie
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
  spyResoudreTour.mockClear()
})

describe('état initial et navigation', () => {
  it("démarre sur l'ACCUEIL, sans partie, sans rapport, sans tampon, buffer vide", () => {
    const store = useGameStore.getState()
    expect(store.etat).toBeNull()
    expect(store.ecran).toBe('ACCUEIL')
    expect(store.dernierRapport).toBeNull()
    expect(store.tamponEnCours).toBeNull()
    expect(store.chargementSlots).toEqual([])
    expect(store.reponsesEnAttente).toEqual({})
  })

  it("allerA change l'écran courant sans toucher au reste", () => {
    useGameStore.getState().allerA('CREATION')
    expect(useGameStore.getState().ecran).toBe('CREATION')
    expect(useGameStore.getState().etat).toBeNull()
  })
})

describe('nouvellePartie', () => {
  it("initialise l'état (mois 1, nom, archétype), route COCKPIT et tamponne DÉPOSÉ", () => {
    useGameStore.getState().repondreEvenement('residu', 1)
    useGameStore.getState().nouvellePartie(configPartie(42))
    const store = useGameStore.getState()
    expect(store.etat?.meta.mois).toBe(1)
    expect(store.etat?.meta.seed).toBe(42)
    expect(store.etat?.entreprise.nom).toBe('Bureau des Simulations')
    expect(store.etat?.entreprise.archetypeId).toBe('conseil-b2b')
    expect(store.ecran).toBe('COCKPIT')
    expect(store.tamponEnCours).toBe('DÉPOSÉ')
    expect(store.dernierRapport).toBeNull()
    expect(store.reponsesEnAttente).toEqual({})
  })

  it('est déterministe : même seed ⇒ même état de départ (R6)', () => {
    useGameStore.getState().nouvellePartie(configPartie(7))
    const premiere = useGameStore.getState().etat
    useGameStore.getState().nouvellePartie(configPartie(7))
    expect(useGameStore.getState().etat).toEqual(premiere)
  })
})

describe('finDuMois', () => {
  it('avance le mois, publie le rapport du tour et tamponne PAYÉ sans embauche ni contrôle', async () => {
    const seed = chercherSeedSansControleAuMois1()
    useGameStore.getState().nouvellePartie(configPartie(seed))
    await useGameStore.getState().finDuMois({})
    const store = useGameStore.getState()
    expect(store.etat?.meta.mois).toBe(2)
    expect(store.dernierRapport?.mois).toBe(1)
    expect(store.tamponEnCours).toBe('PAYÉ')
    expect(store.ecran).toBe('COCKPIT')
  })

  it("autosave l'état résolu : charger('autosave') via saves.ts restitue l'état du store", async () => {
    useGameStore.getState().nouvellePartie(configPartie(11))
    await useGameStore.getState().finDuMois({})
    const autosave = await chargerSlotDirect('autosave')
    expect(autosave).toEqual(useGameStore.getState().etat)
    expect(autosave?.meta.mois).toBe(2)
  })

  it('rejette explicitement quand aucune partie n\'est en cours', async () => {
    await expect(useGameStore.getState().finDuMois({})).rejects.toThrow(/Aucune partie en cours/)
  })

  it('fusionne le buffer de réponses dans les décisions (les explicites priment) puis le vide', async () => {
    useGameStore.getState().nouvellePartie(configPartie(3))
    useGameStore.getState().repondreEvenement('ctrl-urssaf', 1)
    useGameStore.getState().repondreEvenement('devis-record', 0)
    spyResoudreTour.mockClear()
    await useGameStore.getState().finDuMois({ reponsesEvenements: { 'ctrl-urssaf': 0 } })
    const decisionsRecues = spyResoudreTour.mock.calls.at(-1)?.[1]
    expect(decisionsRecues?.reponsesEvenements).toEqual({ 'ctrl-urssaf': 0, 'devis-record': 0 })
    expect(useGameStore.getState().reponsesEnAttente).toEqual({})
  })
})

describe('repondreEvenement', () => {
  it('accumule les réponses par événement et écrase la réponse précédente du même id', () => {
    const store = useGameStore.getState()
    store.repondreEvenement('ctrl-urssaf', 0)
    store.repondreEvenement('canicule', 1)
    store.repondreEvenement('ctrl-urssaf', 1)
    expect(useGameStore.getState().reponsesEnAttente).toEqual({ 'ctrl-urssaf': 1, canicule: 1 })
  })
})

describe('tampons', () => {
  it('tamponne EMBAUCHÉ quand le mois comporte une embauche et aucun contrôle', async () => {
    const seed = chercherSeedSansControleAuMois1({ embauches: [EMBAUCHE_TEST] })
    useGameStore.getState().nouvellePartie(configPartie(seed))
    await useGameStore.getState().finDuMois({ embauches: [EMBAUCHE_TEST] })
    expect(useGameStore.getState().tamponEnCours).toBe('EMBAUCHÉ')
    expect(useGameStore.getState().etat?.salaries).toHaveLength(1)
  })

  it('tamponne REDRESSÉ quand un contrôle tombe, même en présence d\'une embauche (priorité)', async () => {
    const { seed, nbTours } = chercherControleAvecEmbauches()
    useGameStore.getState().nouvellePartie(configPartie(seed))
    for (let tour = 1; tour <= nbTours; tour++) {
      await useGameStore.getState().finDuMois({ embauches: [EMBAUCHE_TEST] })
    }
    expect(useGameStore.getState().tamponEnCours).toBe('REDRESSÉ')
    expect(useGameStore.getState().dernierRapport?.evenements.some(
      (e) => e.id.includes('ctrl') || e.id.includes('controle'),
    )).toBe(true)
  })
})

describe('fins de partie', () => {
  it('SPRINT : la résolution du 60e mois bascule sur l\'écran FIN', async () => {
    const partie = etatAuMois(creerPartie(configPartie(5, { modeRun: 'SPRINT' })), 60)
    useGameStore.getState().importerJSON(enveloppeDe(partie))
    expect(useGameStore.getState().ecran).toBe('COCKPIT')
    await useGameStore.getState().finDuMois({})
    expect(useGameStore.getState().etat?.meta.mois).toBe(61)
    expect(useGameStore.getState().ecran).toBe('FIN')
  })

  it('EMPIRE : aucun arrêt à 60 mois, le cockpit continue', async () => {
    const partie = etatAuMois(creerPartie(configPartie(5, { modeRun: 'EMPIRE' })), 60)
    useGameStore.getState().importerJSON(enveloppeDe(partie))
    await useGameStore.getState().finDuMois({})
    expect(useGameStore.getState().etat?.meta.mois).toBe(61)
    expect(useGameStore.getState().ecran).toBe('COCKPIT')
  })

  it('game over du moteur (radiation à légalité zéro) : route FIN', async () => {
    const partie = creerPartie(configPartie(9))
    partie.scoreLegalite = 0
    useGameStore.getState().importerJSON(enveloppeDe(partie))
    await useGameStore.getState().finDuMois({})
    expect(useGameStore.getState().etat?.gameOver).toBe('RADIATION')
    expect(useGameStore.getState().ecran).toBe('FIN')
  })

  it('charger une sauvegarde déjà terminée route directement sur FIN', async () => {
    const partie = creerPartie(configPartie(13))
    partie.gameOver = 'LIQUIDATION_JUDICIAIRE'
    await sauvegarderSlotDirect('slot3', partie)
    await useGameStore.getState().charger('slot3')
    expect(useGameStore.getState().ecran).toBe('FIN')
  })
})

describe('sauvegardes et slots', () => {
  it('sauvegarder puis charger un slot restaure état, écran COCKPIT et dernier rapport', async () => {
    useGameStore.getState().nouvellePartie(configPartie(21))
    await useGameStore.getState().finDuMois({})
    const etatSauve = useGameStore.getState().etat
    await useGameStore.getState().sauvegarder('slot1')
    useGameStore.getState().quitterVersAccueil()
    expect(useGameStore.getState().etat).toBeNull()
    await useGameStore.getState().charger('slot1')
    const store = useGameStore.getState()
    expect(store.etat).toEqual(etatSauve)
    expect(store.ecran).toBe('COCKPIT')
    expect(store.dernierRapport).toEqual(etatSauve?.historique.at(-1))
  })

  it('charger un slot vide rejette avec une erreur française explicite', async () => {
    await expect(useGameStore.getState().charger('slot2')).rejects.toThrow(/vide/)
  })

  it('sauvegarder sans partie en cours rejette', async () => {
    await expect(useGameStore.getState().sauvegarder('slot1')).rejects.toThrow(
      /Aucune partie en cours/,
    )
  })

  it('rafraichirSlots reflète les slots occupés (nom, mois) et les vides', async () => {
    useGameStore.getState().nouvellePartie(configPartie(30))
    await useGameStore.getState().sauvegarder('slot2')
    await useGameStore.getState().rafraichirSlots()
    const slots = useGameStore.getState().chargementSlots
    expect(slots).toHaveLength(4)
    expect(slots.find((s) => s.slot === 'slot2')).toEqual({
      slot: 'slot2',
      present: true,
      mois: 1,
      nomEntreprise: 'Bureau des Simulations',
    })
    expect(slots.find((s) => s.slot === 'slot1')).toEqual({
      slot: 'slot1',
      present: false,
      mois: null,
      nomEntreprise: null,
    })
  })
})

describe('export / import JSON', () => {
  it('roundtrip : exporterJSON puis importerJSON restitue la partie et route COCKPIT', async () => {
    useGameStore.getState().nouvellePartie(configPartie(17))
    await useGameStore.getState().finDuMois({})
    const etatExporte = useGameStore.getState().etat
    const json = useGameStore.getState().exporterJSON()
    useGameStore.getState().quitterVersAccueil()
    useGameStore.getState().importerJSON(json)
    const store = useGameStore.getState()
    expect(store.etat).toEqual(etatExporte)
    expect(store.ecran).toBe('COCKPIT')
    expect(store.dernierRapport).toEqual(etatExporte?.historique.at(-1))
  })

  it("l'export stampe dateExport (ISO 8601) dans l'enveloppe — côté UI, jamais moteur", () => {
    useGameStore.getState().nouvellePartie(configPartie(17))
    const enveloppe = JSON.parse(useGameStore.getState().exporterJSON()) as EnveloppeSauvegarde
    expect(enveloppe.formatVersion).toBe(1)
    expect(enveloppe.dateExport).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('exporterJSON sans partie en cours jette', () => {
    expect(() => useGameStore.getState().exporterJSON()).toThrow(/Aucune partie en cours/)
  })

  it('importerJSON rejette un JSON corrompu sans toucher au store', () => {
    useGameStore.getState().nouvellePartie(configPartie(4))
    const etatAvant = useGameStore.getState().etat
    expect(() => useGameStore.getState().importerJSON('{corrompu##')).toThrow(/JSON valide/)
    expect(useGameStore.getState().etat).toBe(etatAvant)
    expect(useGameStore.getState().ecran).toBe('COCKPIT')
  })
})

describe('quitterVersAccueil', () => {
  it('réinitialise partie, rapport, tampon et buffer, puis route ACCUEIL', async () => {
    useGameStore.getState().nouvellePartie(configPartie(2))
    await useGameStore.getState().finDuMois({})
    useGameStore.getState().repondreEvenement('canicule', 1)
    useGameStore.getState().quitterVersAccueil()
    const store = useGameStore.getState()
    expect(store.ecran).toBe('ACCUEIL')
    expect(store.etat).toBeNull()
    expect(store.dernierRapport).toBeNull()
    expect(store.tamponEnCours).toBeNull()
    expect(store.reponsesEnAttente).toEqual({})
  })
})
