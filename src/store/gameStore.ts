// P3 — Store de jeu (Zustand v5) : couche d'orchestration HORS moteur (R5). Il route les
// écrans, fait tourner la boucle mensuelle (creerPartie/resoudreTour), tient le buffer de
// réponses aux événements et pilote les sauvegardes (IndexedDB + export/import JSON).
// Le store TRANSPORTE les résultats du moteur, il ne calcule jamais un montant légal (R1/R2).

import { create } from 'zustand'
import { wrap } from 'comlink'
import type { Remote } from 'comlink'
import { createRng } from '../engine/rng'
import { creerPartie } from '../engine/sim/init'
import { resoudreTour } from '../engine/sim/turnResolver'
import type {
  DecisionsMensuelles,
  EtatPartie,
  RapportMensuel,
  ResultatTour,
} from '../engine/sim/state'
import type { TurnWorkerApi } from '../workers/turnWorker'
import { OrchestrateurIA } from '../ai/orchestrator'
import type { EtatIA } from '../ai/orchestrator'
import {
  chargerReglagesIA,
  construireProvidersDepuisReglages,
  ordreDepuisReglages,
} from '../ai/reglages'
import { jouerTour, ouvrirSession } from '../ai/negociation'
import type {
  ContexteNegociation,
  ReponseJoueurNegociation,
  SessionNegociation,
} from '../ai/negociation'
import { narrerNoteEC } from '../ai/narration'
import { achievementsDuMois } from '../engine/sim/achievements'
import { DUREE_SPRINT_MOIS } from '../data/achievements'
import { SEQUENCE_TUTORIEL } from '../data/tutoriel'
import type { DeclencheurTutoriel, EtapeTutoriel } from '../data/tutoriel'
import {
  charger as chargerSlot,
  deserialiserEnveloppe,
  listerSlots,
  sauvegarder as sauvegarderSlot,
} from './saves'
import type { EnveloppeSauvegarde, InfoSlot, SlotId } from './saves'
import {
  META_PROFIL_DEFAUT,
  chargerMetaProfil,
  fusionnerMetaProfil,
  sauverMetaProfil,
} from './meta'
import type { MetaProfil } from './meta'

export type Ecran = 'ACCUEIL' | 'CREATION' | 'COCKPIT' | 'FIN'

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

// ————— P7 — orchestrateur IA des sessions (négociations, narration) —————
// L'orchestrateur n'est PAS sérialisable (classe, providers) : il vit ICI, au niveau module,
// jamais dans l'état Zustand ni dans une sauvegarde. Il est reconstruit par graine (fork R6) :
// les clés API viennent de localStorage via chargerReglagesIA (règle R4 — jamais dans une
// partie) ; sans réglages, aucun candidat ⇒ fallback « rules », zéro réseau (contrainte tests).
let orchestrateurCourant: { graine: number; orchestrateur: OrchestrateurIA } | null = null

function orchestrateurPourGraine(graine: number): OrchestrateurIA {
  if (orchestrateurCourant?.graine !== graine) {
    const reglages = chargerReglagesIA()
    orchestrateurCourant = {
      graine,
      orchestrateur: new OrchestrateurIA({
        seed: graine,
        providers: construireProvidersDepuisReglages(reglages),
        ordre: ordreDepuisReglages(reglages),
      }),
    }
  }
  return orchestrateurCourant.orchestrateur
}

const ETAT_IA_DEFAUT: EtatIA = { providerActif: 'rules', enFallback: false }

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
  /** P7 — session de négociation IA en cours (sérialisable, seedée R6) — null hors session.
   *  Son issue (décision clampée) est à empiler au parapheur par l'UI. */
  negociation: SessionNegociation | null
  /** P7 — négociations ouvertes depuis le début de la partie (ordinal des forks R6). */
  nbNegociationsOuvertes: number
  /** P7 — jauge « IA active / fallback » : état du dernier orchestrateur sollicité. */
  ia: EtatIA
  /** P7 — mise en voix de la note EC du dernier rapport par le persona expert-comptable
   *  (couche de PRÉSENTATION : jamais dans l'état de partie ni les sauvegardes, R6). */
  noteECNarrative: string | null
  /** P8 — méta-progression (succès débloqués, tutoriel fait) : persistée ENTRE les runs
   *  (IndexedDB kbis:meta), jamais dans EtatPartie ni dans un slot de sauvegarde. */
  metaProfil: MetaProfil
  /** La méta a été (re)chargée depuis IndexedDB — finDuMois l'attend avant toute détection. */
  metaChargee: boolean
  /** P8 — position dans SEQUENCE_TUTORIEL (session courante — jamais persistée par étape). */
  tutorielIndex: number
  /** L'étape courante a été déclenchée et attend d'être lue (voir etapeTutorielCourante). */
  tutorielEtapeAffichee: boolean
  /** Charge la méta depuis IndexedDB (idempotent) — à appeler dès l'accueil. */
  initialiserMetaProfil(): Promise<void>
  /** P8 — signale un moment de jeu au tutoriel (UI ou store) : avance en « saut avant ». */
  signalerTutoriel(declencheur: DeclencheurTutoriel): void
  /** Referme l'étape affichée ; la dernière étape refermée termine le tutoriel (persisté). */
  fermerEtapeTutoriel(): Promise<void>
  /** Skip DÉFINITIF du tutoriel (persisté dans la méta) — possible à tout moment. */
  passerTutoriel(): Promise<void>
  allerA(ecran: Ecran): void
  nouvellePartie(config: Parameters<typeof creerPartie>[0]): void
  finDuMois(decisions: DecisionsMensuelles): Promise<void>
  repondreEvenement(evenementId: string, indexChoix: number): void
  /** Signe (ou corrige) un pli du parapheur — le montant sera clampé [0, préRempli] par le moteur. */
  signerDeclaration(declarationId: string, montant: number): void
  /** P7 — ouvre une session de négociation et joue l'échange d'ouverture du persona. */
  ouvrirNegociation(contexte: ContexteNegociation): Promise<void>
  /** P7 — un tour de négociation : réponse du joueur → réplique du persona (clampée). */
  repondreNegociation(reponse?: ReponseJoueurNegociation): Promise<void>
  /** P7 — referme la session (l'issue déjà signée au parapheur n'est pas affectée). */
  fermerNegociation(): void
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

// ————— P8 — tutoriel : dérivations PURES (exportées pour l'UI et les tests) —————

/** Le tutoriel est-il actif ? Première run non terminée (méta) ET contexte DECOUVERTE :
 *  phase 0 (aucune partie, écran CREATION) ou partie en difficulté DECOUVERTE — JAMAIS en
 *  REALISTE/CAUCHEMAR. */
export function tutorielActif(
  s: Pick<GameStore, 'metaProfil' | 'etat' | 'ecran'>,
): boolean {
  if (s.metaProfil.tutorielFait) return false
  if (s.etat === null) return s.ecran === 'CREATION'
  return s.etat.meta.difficulte === 'DECOUVERTE'
}

/** L'étape de tutoriel à afficher — DÉRIVÉE de (méta, écran/partie, position, déclenchée) :
 *  null si le tutoriel est inactif ou si aucune étape n'a été déclenchée. */
export function etapeTutorielCourante(
  s: Pick<GameStore, 'metaProfil' | 'etat' | 'ecran' | 'tutorielIndex' | 'tutorielEtapeAffichee'>,
): EtapeTutoriel | null {
  if (!tutorielActif(s) || !s.tutorielEtapeAffichee) return null
  return SEQUENCE_TUTORIEL[s.tutorielIndex] ?? null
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
  negociation: null,
  nbNegociationsOuvertes: 0,
  ia: ETAT_IA_DEFAUT,
  noteECNarrative: null,
  metaProfil: structuredClone(META_PROFIL_DEFAUT),
  metaChargee: false,
  tutorielIndex: 0,
  tutorielEtapeAffichee: false,

  async initialiserMetaProfil() {
    if (get().metaChargee) return
    const stockee = await chargerMetaProfil()
    // Fusion avec l'éventuel acquis en mémoire pendant le chargement : rien ne se perd.
    set((state) => ({
      metaProfil: fusionnerMetaProfil(stockee, state.metaProfil),
      metaChargee: true,
    }))
  },

  signalerTutoriel(declencheur) {
    const s = get()
    if (!tutorielActif(s)) return
    // L'étape affichée prime : un signal concurrent retombe (il resurgira naturellement).
    if (s.tutorielEtapeAffichee) return
    // « Saut avant » : la première étape à venir portant ce déclencheur devient courante —
    // les étapes que le joueur a naturellement dépassées sont sautées, jamais re-proposées.
    for (let i = s.tutorielIndex; i < SEQUENCE_TUTORIEL.length; i++) {
      if (SEQUENCE_TUTORIEL[i]?.declencheur === declencheur) {
        set({ tutorielIndex: i, tutorielEtapeAffichee: true })
        return
      }
    }
  },

  async fermerEtapeTutoriel() {
    const s = get()
    if (!s.tutorielEtapeAffichee) return
    const suivant = s.tutorielIndex + 1
    set({ tutorielIndex: suivant, tutorielEtapeAffichee: false })
    // Dernière étape refermée = tutoriel terminé — même persistance que le skip.
    if (suivant >= SEQUENCE_TUTORIEL.length) await get().passerTutoriel()
  },

  async passerTutoriel() {
    const meta: MetaProfil = { ...get().metaProfil, tutorielFait: true }
    set({ metaProfil: meta, tutorielEtapeAffichee: false })
    await sauverMetaProfil(meta).catch((erreur: unknown) => {
      console.warn('Méta-progression non persistée — le tutoriel reste passé en session.', erreur)
    })
  },

  allerA(ecran) {
    // Entrer en phase 0 remet le tutoriel au départ de sa séquence (nouvelle tentative).
    set(ecran === 'CREATION' ? { ecran, tutorielIndex: 0, tutorielEtapeAffichee: false } : { ecran })
  },

  nouvellePartie(config) {
    set({
      etat: creerPartie(config),
      ecran: 'COCKPIT',
      dernierRapport: null,
      tamponEnCours: 'DÉPOSÉ',
      reponsesEnAttente: {},
      signaturesEnAttente: {},
      negociation: null,
      nbNegociationsOuvertes: 0,
      ia: ETAT_IA_DEFAUT,
      noteECNarrative: null,
      // P8 — nouvelle run : le tutoriel repart de sa séquence (la méta décide s'il est actif).
      tutorielIndex: 0,
      tutorielEtapeAffichee: false,
    })
    // Filet : la méta se charge en arrière-plan si l'accueil ne l'a pas déjà fait.
    void get().initialiserMetaProfil()
    // Le cockpit vient de se monter : premier moment du tutoriel en partie (no-op hors DECOUVERTE).
    get().signalerTutoriel('PREMIER_TOUR')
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
    // P8 — SUCCÈS : la méta doit être chargée AVANT la détection (jamais re-débloqué), puis
    // le moteur PUR dérive les nouveaux du mois (engine/sim/achievements, zéro RNG). Le store
    // pose rapport.achievements et persiste la méta enrichie — jamais dans l'état de partie.
    await get().initialiserMetaProfil()
    if (get().etat !== etat) return // la partie a changé pendant le chargement de la méta
    const metaAvant = get().metaProfil
    const nouveauxSucces = achievementsDuMois(
      { avant: etat, apres: suivant, rapport },
      metaAvant.achievements,
    )
    const rapportPublie: RapportMensuel =
      nouveauxSucces.length > 0
        ? { ...rapport, achievements: nouveauxSucces.map((succes) => succes.id) }
        : rapport
    const metaApres: MetaProfil =
      nouveauxSucces.length > 0
        ? {
            ...metaAvant,
            achievements: [...metaAvant.achievements, ...nouveauxSucces.map((s) => s.id)],
          }
        : metaAvant
    const tamponEnCours = contientControle(rapport)
      ? 'REDRESSÉ'
      : (decisions.embauches?.length ?? 0) > 0
        ? 'EMBAUCHÉ'
        : 'PAYÉ'
    set((state) => ({
      etat: suivant,
      dernierRapport: rapportPublie,
      tamponEnCours,
      metaProfil: metaApres,
      reponsesEnAttente: sansClesConsommees(state.reponsesEnAttente, reponsesConsommees),
      signaturesEnAttente: sansClesConsommees(state.signaturesEnAttente, signaturesConsommees),
      // P7 — une session de négociation ne survit pas à la clôture (nouveau mois, nouvelles
      // bornes) ; la narration du mois précédent tombe avec elle.
      negociation: null,
      noteECNarrative: null,
      ...(partieTerminee(suivant) ? { ecran: 'FIN' as const } : {}),
    }))
    if (nouveauxSucces.length > 0) {
      await sauverMetaProfil(metaApres).catch((erreur: unknown) => {
        console.warn('Méta-progression non persistée — les succès restent acquis en session.', erreur)
      })
    }
    // P8 — signaux de tutoriel post-clôture (no-op hors DECOUVERTE / tutoriel fait).
    if (get().etat === suivant) {
      get().signalerTutoriel('PREMIER_RAPPORT')
      if (rapport.evenements.length > 0) get().signalerTutoriel('PREMIER_EVENEMENT')
      if (rapport.saviezVous !== undefined) get().signalerTutoriel('PREMIER_SAVIEZ_VOUS')
    }
    // P7 — expert-comptable NARRATIF : si le moteur a produit une note EC (DECOUVERTE, mandat
    // EC, DAF), le persona la met en voix — provider selon réglages, rules par défaut (seedé
    // R6, fork nommé par mois). Couche de présentation : jamais dans l'état ni les saves.
    if (rapport.guichet?.noteEC != null) {
      try {
        const orchestrateur = orchestrateurPourGraine(
          createRng(suivant.meta.seed).fork(`note-ec:m${rapport.mois}`).seed,
        )
        const narration = await narrerNoteEC(orchestrateur, suivant, rapport)
        if (get().etat === suivant) {
          set({ noteECNarrative: narration, ia: orchestrateur.etat() })
        }
      } catch (erreur: unknown) {
        console.warn('Narration de la note EC indisponible — la note du moteur suffit.', erreur)
      }
    }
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

  async ouvrirNegociation(contexte) {
    const { etat, nbNegociationsOuvertes } = get()
    if (etat === null) {
      throw new Error('Aucune partie en cours : personne avec qui négocier.')
    }
    const ordinal = nbNegociationsOuvertes + 1
    const session = ouvrirSession(etat, contexte, ordinal)
    const orchestrateur = orchestrateurPourGraine(session.seedFork)
    const jouee = await jouerTour(session, etat, orchestrateur)
    // La partie a changé pendant l'attente (accueil, chargement…) : session orpheline.
    if (get().etat !== etat) return
    set({ negociation: jouee, nbNegociationsOuvertes: ordinal, ia: orchestrateur.etat() })
  },

  async repondreNegociation(reponse) {
    const { negociation, etat } = get()
    if (negociation === null || etat === null || negociation.terminee) return
    const orchestrateur = orchestrateurPourGraine(negociation.seedFork)
    const jouee = await jouerTour(negociation, etat, orchestrateur, reponse)
    // Session remplacée/fermée ou partie changée pendant l'attente : réponse orpheline.
    if (get().negociation !== negociation || get().etat !== etat) return
    set({ negociation: jouee, ia: orchestrateur.etat() })
  },

  fermerNegociation() {
    set({ negociation: null })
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
      negociation: null,
      nbNegociationsOuvertes: 0,
      ia: ETAT_IA_DEFAUT,
      noteECNarrative: null,
      tutorielIndex: 0,
      tutorielEtapeAffichee: false,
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
    // P8 — la méta-progression voyage dans l'enveloppe (fusionnée à l'import, jamais perdue).
    const enveloppe: EnveloppeSauvegarde = {
      formatVersion: 1,
      dateExport: new Date().toISOString(),
      etat,
      metaProfil: get().metaProfil,
    }
    return JSON.stringify(enveloppe)
  },

  importerJSON(json) {
    const { etat, metaProfil: metaImportee } = deserialiserEnveloppe(json)
    // P8 — fusion de la méta importée avec la locale (union des succès, OR du tutoriel) :
    // un succès ne se re-débloque jamais et ne se perd jamais. Persistance en arrière-plan.
    const metaFusionnee =
      metaImportee !== null ? fusionnerMetaProfil(get().metaProfil, metaImportee) : get().metaProfil
    if (metaImportee !== null) {
      void sauverMetaProfil(metaFusionnee).catch((erreur: unknown) => {
        console.warn('Méta-progression importée non persistée — acquise en session.', erreur)
      })
    }
    set({
      etat,
      ecran: partieTerminee(etat) ? 'FIN' : 'COCKPIT',
      dernierRapport: dernierRapportDe(etat),
      tamponEnCours: null,
      reponsesEnAttente: {},
      signaturesEnAttente: {},
      negociation: null,
      nbNegociationsOuvertes: 0,
      ia: ETAT_IA_DEFAUT,
      noteECNarrative: null,
      metaProfil: metaFusionnee,
      tutorielIndex: 0,
      tutorielEtapeAffichee: false,
    })
  },

  quitterVersAccueil() {
    // La méta-progression (metaProfil) survit — c'est tout son objet.
    set({
      etat: null,
      ecran: 'ACCUEIL',
      dernierRapport: null,
      tamponEnCours: null,
      reponsesEnAttente: {},
      signaturesEnAttente: {},
      negociation: null,
      nbNegociationsOuvertes: 0,
      ia: ETAT_IA_DEFAUT,
      noteECNarrative: null,
      tutorielIndex: 0,
      tutorielEtapeAffichee: false,
    })
  },
}))
