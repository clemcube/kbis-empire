// P3 — Store de jeu (Zustand v5) : couche d'orchestration HORS moteur (R5). Il route les
// écrans, fait tourner la boucle mensuelle (creerPartie/resoudreTour), tient le buffer de
// réponses aux événements et pilote les sauvegardes (IndexedDB + export/import JSON).
// Le store TRANSPORTE les résultats du moteur, il ne calcule jamais un montant légal (R1/R2).

import { create } from 'zustand'
import { wrap } from 'comlink'
import type { Remote } from 'comlink'
import { creerPartie } from '../engine/sim/init'
import { resoudreTour } from '../engine/sim/turnResolver'
import type {
  DecisionsMensuelles,
  EtatPartie,
  RapportMensuel,
  ResultatTour,
} from '../engine/sim/state'
import type { TurnWorkerApi } from '../workers/turnWorker'
import {
  charger as chargerSlot,
  deserialiser,
  listerSlots,
  sauvegarder as sauvegarderSlot,
} from './saves'
import type { EnveloppeSauvegarde, InfoSlot, SlotId } from './saves'

export type Ecran = 'ACCUEIL' | 'CREATION' | 'COCKPIT' | 'FIN'

/** Durée d'un run SPRINT (design) : la partie s'achève une fois le 60e mois résolu. */
const DUREE_SPRINT_MOIS = 60

// ————— P6 (R9) — worker de clôture —————
// Quand l'environnement expose `Worker` (navigateur), resoudreTour tourne dans un Web Worker
// via Comlink : le thread UI reste fluide à l'acte V. Partout ailleurs — tests jsdom, tsx
// headless, SSR — le MÊME `resoudreTour` importé ci-dessus est appelé en direct et de façon
// SYNCHRONE (l'état est posé avant le retour de la promesse). Un seul chemin de calcul (R6) :
// le worker ne fait que déplacer l'appel de thread.
let turnWorker: Remote<TurnWorkerApi> | null = null
let workerIndisponible = false

function obtenirTurnWorker(): Remote<TurnWorkerApi> | null {
  if (workerIndisponible || typeof Worker !== 'function') return null
  if (turnWorker === null) {
    try {
      turnWorker = wrap<TurnWorkerApi>(
        new Worker(new URL('../workers/turnWorker.ts', import.meta.url), { type: 'module' }),
      )
    } catch (erreur: unknown) {
      console.warn('Worker de clôture indisponible — repli sur le calcul synchrone.', erreur)
      workerIndisponible = true
      return null
    }
  }
  return turnWorker
}

/** Retire d'un buffer les entrées déjà consommées par la clôture : pendant le calcul
 *  asynchrone du worker, le joueur peut encore répondre à un pli — sa saisie survit au set. */
function sansClesConsommees(
  buffer: Record<string, number>,
  consommees: Record<string, number>,
): Record<string, number> {
  const reste: Record<string, number> = {}
  for (const [cle, valeur] of Object.entries(buffer)) {
    if (!(cle in consommees)) reste[cle] = valeur
  }
  return reste
}
/** Marqueurs d'identifiants d'événements de contrôle (ctrl-urssaf, ctrl-fiscal, controle-hygiene…). */
const MARQUEURS_CONTROLE = ['ctrl', 'controle'] as const

export interface GameStore {
  etat: EtatPartie | null
  ecran: Ecran
  dernierRapport: RapportMensuel | null
  /** Libellé du tampon à animer ('DÉPOSÉ', 'PAYÉ', 'EMBAUCHÉ'…) — remis à null par l'UI
   *  une fois l'animation jouée (via useGameStore.setState({ tamponEnCours: null })). */
  tamponEnCours: string | null
  chargementSlots: InfoSlot[]
  /** Buffer des réponses aux événements en attente (evenementId → index du choix),
   *  fusionné dans les décisions puis vidé au prochain finDuMois. */
  reponsesEnAttente: Record<string, number>
  /** P5bis — buffer des signatures du parapheur déclaratif (declarationId → montant signé,
   *  clampé par le MOTEUR), même patron que reponsesEnAttente : fusionné à finDuMois, vidé après. */
  signaturesEnAttente: Record<string, number>
  /** P6 — clôture en cours dans le worker (chemin asynchrone uniquement) : l'UI affiche son
   *  état d'attente et finDuMois ignore toute ré-entrance tant que le tour n'est pas résolu.
   *  Toujours false sur le fallback synchrone (jsdom, headless). */
  clotureEnCours: boolean
  allerA(ecran: Ecran): void
  nouvellePartie(config: Parameters<typeof creerPartie>[0]): void
  finDuMois(decisions: DecisionsMensuelles): Promise<void>
  repondreEvenement(evenementId: string, indexChoix: number): void
  /** Signe (ou corrige) un pli du parapheur — le montant sera clampé [0, préRempli] par le moteur. */
  signerDeclaration(declarationId: string, montant: number): void
  sauvegarder(slot: SlotId): Promise<void>
  charger(slot: SlotId): Promise<void>
  rafraichirSlots(): Promise<void>
  exporterJSON(): string
  importerJSON(json: string): void
  quitterVersAccueil(): void
}

function contientControle(rapport: RapportMensuel): boolean {
  return rapport.evenements.some((evenement) =>
    MARQUEURS_CONTROLE.some((marqueur) => evenement.id.includes(marqueur)),
  )
}

/** Fin de partie : game over du moteur, ou run SPRINT dont les 60 mois sont résolus. */
function partieTerminee(etat: EtatPartie): boolean {
  return (
    etat.gameOver !== null || (etat.meta.modeRun === 'SPRINT' && etat.meta.mois > DUREE_SPRINT_MOIS)
  )
}

function dernierRapportDe(etat: EtatPartie): RapportMensuel | null {
  return etat.historique.at(-1) ?? null
}

export const useGameStore = create<GameStore>()((set, get) => ({
  etat: null,
  ecran: 'ACCUEIL',
  dernierRapport: null,
  tamponEnCours: null,
  chargementSlots: [],
  reponsesEnAttente: {},
  signaturesEnAttente: {},
  clotureEnCours: false,

  allerA(ecran) {
    set({ ecran })
  },

  nouvellePartie(config) {
    set({
      etat: creerPartie(config),
      ecran: 'COCKPIT',
      dernierRapport: null,
      tamponEnCours: 'DÉPOSÉ',
      reponsesEnAttente: {},
      signaturesEnAttente: {},
    })
  },

  async finDuMois(decisions) {
    const { etat, reponsesEnAttente, signaturesEnAttente, clotureEnCours } = get()
    if (etat === null) {
      throw new Error('Aucune partie en cours : impossible de clôturer le mois.')
    }
    // Ré-entrance (chemin worker asynchrone uniquement) : une clôture à la fois — le clic
    // impatient pendant le calcul est ignoré, l'état de référence reste celui du tour en cours.
    if (clotureEnCours) return
    // Le buffer est fusionné dans les décisions (une réponse explicite passée à finDuMois
    // prime sur le buffer), puis purgé des entrées consommées — la file du moteur se vide
    // chaque tour, sans perdre une saisie arrivée PENDANT le calcul asynchrone.
    const reponsesConsommees = { ...reponsesEnAttente, ...decisions.reponsesEvenements }
    const signaturesConsommees = { ...signaturesEnAttente, ...decisions.declarationsSignees }
    const decisionsFusionnees: DecisionsMensuelles = {
      ...decisions,
      reponsesEvenements: reponsesConsommees,
      declarationsSignees: signaturesConsommees,
    }
    const worker = obtenirTurnWorker()
    let resultat: ResultatTour
    if (worker === null) {
      // Fallback synchrone (jsdom, headless, SSR) : l'état est posé AVANT le retour de la
      // promesse — les appels non attendus des tests voient le tour résolu immédiatement.
      resultat = resoudreTour(etat, decisionsFusionnees)
    } else {
      set({ clotureEnCours: true })
      try {
        resultat = await worker.resoudreTour(etat, decisionsFusionnees)
      } catch (erreur: unknown) {
        // Worker cassé (chargement, message…) : on le condamne et on recalcule en direct —
        // resoudreTour est pure (R6), rejouer le même tour donne le même résultat. Une erreur
        // légitime du moteur se reproduit à l'identique et se propage comme avant.
        console.warn('Échec du worker de clôture — repli synchrone définitif.', erreur)
        workerIndisponible = true
        resultat = resoudreTour(etat, decisionsFusionnees)
      } finally {
        set({ clotureEnCours: false })
      }
    }
    // La partie a changé PENDANT le calcul asynchrone (retour accueil, chargement d'un slot,
    // import JSON) : le tour résolu est orphelin — on l'abandonne sans toucher l'état.
    if (get().etat !== etat) return
    const { etat: suivant, rapport } = resultat
    const tamponEnCours = contientControle(rapport)
      ? 'REDRESSÉ'
      : (decisions.embauches?.length ?? 0) > 0
        ? 'EMBAUCHÉ'
        : 'PAYÉ'
    set((state) => ({
      etat: suivant,
      dernierRapport: rapport,
      tamponEnCours,
      reponsesEnAttente: sansClesConsommees(state.reponsesEnAttente, reponsesConsommees),
      signaturesEnAttente: sansClesConsommees(state.signaturesEnAttente, signaturesConsommees),
      ...(partieTerminee(suivant) ? { ecran: 'FIN' as const } : {}),
    }))
    // Autosave : jamais bloquant pour la partie — un échec est logué, pas propagé.
    await sauvegarderSlot('autosave', suivant).catch((erreur: unknown) => {
      console.warn('Sauvegarde automatique impossible — la partie continue sans filet.', erreur)
    })
  },

  repondreEvenement(evenementId, indexChoix) {
    set((state) => ({
      reponsesEnAttente: { ...state.reponsesEnAttente, [evenementId]: indexChoix },
    }))
  },

  signerDeclaration(declarationId, montant) {
    set((state) => ({
      signaturesEnAttente: { ...state.signaturesEnAttente, [declarationId]: montant },
    }))
  },

  async sauvegarder(slot) {
    const etat = get().etat
    if (etat === null) {
      throw new Error('Aucune partie en cours : rien à consigner dans ce dossier.')
    }
    await sauvegarderSlot(slot, etat)
  },

  async charger(slot) {
    const etat = await chargerSlot(slot)
    if (etat === null) {
      throw new Error(`Dossier « ${slot} » vide : aucune partie à reprendre.`)
    }
    set({
      etat,
      ecran: partieTerminee(etat) ? 'FIN' : 'COCKPIT',
      dernierRapport: dernierRapportDe(etat),
      tamponEnCours: null,
      reponsesEnAttente: {},
      signaturesEnAttente: {},
    })
  },

  async rafraichirSlots() {
    set({ chargementSlots: await listerSlots() })
  },

  exporterJSON() {
    const etat = get().etat
    if (etat === null) {
      throw new Error('Aucune partie en cours : rien à exporter.')
    }
    // dateExport stampée ICI, côté UI — jamais par le moteur ni par saves.ts (R5/R6).
    const enveloppe: EnveloppeSauvegarde = {
      formatVersion: 1,
      dateExport: new Date().toISOString(),
      etat,
    }
    return JSON.stringify(enveloppe)
  },

  importerJSON(json) {
    const etat = deserialiser(json)
    set({
      etat,
      ecran: partieTerminee(etat) ? 'FIN' : 'COCKPIT',
      dernierRapport: dernierRapportDe(etat),
      tamponEnCours: null,
      reponsesEnAttente: {},
      signaturesEnAttente: {},
    })
  },

  quitterVersAccueil() {
    set({
      etat: null,
      ecran: 'ACCUEIL',
      dernierRapport: null,
      tamponEnCours: null,
      reponsesEnAttente: {},
      signaturesEnAttente: {},
    })
  },
}))
