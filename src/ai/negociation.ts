// P7 — Sessions de négociation : le joueur discute avec un persona (orchestrateur src/ai),
// l'issue est une décision mensuelle STANDARD, clampée par actions.ts puis re-clampée par le
// turnResolver (R2 — l'espace d'actions est borné par le moteur des deux côtés).
// La session est 100 % SÉRIALISABLE (JSON pur — aucune classe, aucune fonction) et SEEDÉE
// (R6) : sa graine est un fork nommé de la graine de partie (`nego:<type>:m<mois>:n<ordinal>`),
// consommée par le fallback rules — même seed + mêmes réponses du joueur ⇒ mêmes répliques et
// même issue. 6 échanges maximum (design, spec P7) : l'ouverture compte pour le premier.

import { createRng } from '../engine/rng'
import type { DecisionsMensuelles, EtatPartie } from '../engine/sim/state'
import {
  bornesClientGCDepuisEtat,
  bornesFournisseurDepuisEtat,
  bornesInterviewDepuisEtat,
  bornesPretDepuisEtat,
  type BornesClientGrandCompte,
  type BornesFournisseur,
  type BornesInterview,
  type BornesPret,
} from '../engine/nego/bornes'
import { bornesTermSheet, stadePourMontant } from '../engine/finance/equity'
import type { OrchestrateurIA } from './orchestrator'
import type { PersonaId } from './personas/persona'
import {
  clampPropositionNAO,
  clampTermSheet,
  interviewJournaliste,
  negocierClientGrandCompte,
  negocierFournisseur,
  negocierNAO,
  negocierPret,
  negocierTermSheet,
} from './actions'

/** Nombre maximal d'échanges d'une session (design, spec P7) — l'ouverture en consomme un. */
export const ECHANGES_NEGOCIATION_MAX = 6

export type TypeNegociation =
  | 'PRET'
  | 'NAO'
  | 'TERM_SHEET'
  | 'FOURNISSEUR'
  | 'GRAND_COMPTE'
  | 'INTERVIEW'

/** Contexte d'ouverture fourni par l'UI — la demande initiale du joueur. */
export type ContexteNegociation =
  | { type: 'PRET'; demande: { montant: number; dureeMois: number } }
  | { type: 'NAO'; proposition: { augmentation: number; prime: number } }
  | { type: 'TERM_SHEET'; demande: { montant: number; preMoney: number } }
  | { type: 'FOURNISSEUR'; demande: { remiseDemandeePct: number; delaiDemandeJours: number } }
  | { type: 'GRAND_COMPTE' }
  | { type: 'INTERVIEW'; sujet: string }

type BornesNAOSession = { augmentationMin: number; augmentationMax: number; primeMax: number }
type BornesTermSheetSession = ReturnType<typeof bornesTermSheet>

/** Données vivantes de la session : demande courante du joueur + bornes moteur FIGÉES à
 * l'ouverture (la négociation se joue dans l'espace calculé ce jour-là). */
export type DonneesNegociation =
  | { type: 'PRET'; demande: { montant: number; dureeMois: number }; bornes: BornesPret }
  | { type: 'NAO'; proposition: { augmentation: number; prime: number }; bornes: BornesNAOSession }
  | { type: 'TERM_SHEET'; demande: { montant: number; preMoney: number }; bornes: BornesTermSheetSession }
  | {
      type: 'FOURNISSEUR'
      demande: { remiseDemandeePct: number; delaiDemandeJours: number }
      bornes: BornesFournisseur
    }
  | { type: 'GRAND_COMPTE'; bornes: BornesClientGrandCompte }
  | { type: 'INTERVIEW'; sujet: string; bornes: BornesInterview }

export interface MessageNegociation {
  auteur: 'JOUEUR' | 'PERSONA'
  texte: string
}

/** Issue signable au parapheur : un sous-ensemble de DecisionsMensuelles, déjà clampé. */
export type IssueNegociation = Pick<
  DecisionsMensuelles,
  | 'demandePret'
  | 'propositionNAO'
  | 'leveeDeFonds'
  | 'accordFournisseur'
  | 'contratGrandCompte'
  | 'reponseInterview'
>

export interface SessionNegociation {
  /** Aussi le label du fork RNG (R6) : `nego:<type>:m<mois>:n<ordinal>`. */
  id: string
  personaId: PersonaId
  /** Mois de jeu d'ouverture — une session ne survit pas à la clôture du mois. */
  mois: number
  /** Graine dérivée (fork nommé de la graine de partie) — alimente le fallback rules. */
  seedFork: number
  donnees: DonneesNegociation
  messages: MessageNegociation[]
  echangesRestants: number
  /** Proposition sur la table, CLAMPÉE dans les bornes moteur — null : rien à signer. */
  issue: IssueNegociation | null
  /** Le persona a conclu (accord explicite) — l'issue est sa parole donnée. */
  accord: boolean
  terminee: boolean
}

/** Réponse du joueur à un tour de négociation : un mot (transmis au persona — l'interview
 * s'en nourrit) et/ou un ajustement de la demande sur la table (même type que la session). */
export interface ReponseJoueurNegociation {
  texte?: string
  ajustement?: Exclude<ContexteNegociation, { type: 'GRAND_COMPTE' } | { type: 'INTERVIEW' }>
}

const PERSONA_PAR_TYPE: Record<TypeNegociation, PersonaId> = {
  PRET: 'banquier',
  NAO: 'delegue-syndical',
  TERM_SHEET: 'vc',
  FOURNISSEUR: 'fournisseur',
  GRAND_COMPTE: 'client-grand-compte',
  INTERVIEW: 'journaliste',
}

function donneesInitiales(etat: EtatPartie, contexte: ContexteNegociation): DonneesNegociation {
  switch (contexte.type) {
    case 'PRET':
      return { ...contexte, bornes: bornesPretDepuisEtat(etat) }
    case 'NAO': {
      const bornes = etat.naoEnCours?.bornes
      if (bornes === undefined) {
        throw new Error('Négociation NAO impossible : aucune NAO ouverte (etat.naoEnCours).')
      }
      return { ...contexte, bornes }
    }
    case 'TERM_SHEET': {
      const stade = stadePourMontant(contexte.demande.montant)
      if (stade === null || stade === 'IPO') {
        throw new Error(
          `Négociation de term sheet impossible : le ticket de ${Math.round(contexte.demande.montant)} € ` +
            `ne correspond à aucun stade privé (les montants d'IPO passent par « Entrer en bourse »).`,
        )
      }
      // Mêmes conventions que le turnResolver : CA de référence = exercice clos, à défaut
      // le cumul de l'année en cours (APPROX partagée).
      const caAnnuel = Math.max(etat.compteurs.caN1, etat.compteurs.caFactureAnnee)
      return { ...contexte, bornes: bornesTermSheet({ stade, caAnnuel }) }
    }
    case 'FOURNISSEUR':
      return { ...contexte, bornes: bornesFournisseurDepuisEtat(etat) }
    case 'GRAND_COMPTE':
      return { ...contexte, bornes: bornesClientGCDepuisEtat(etat) }
    case 'INTERVIEW':
      return { ...contexte, bornes: bornesInterviewDepuisEtat(etat) }
  }
}

/**
 * Ouvre une session : bornes moteur figées, graine forkée (R6). `ordinal` distingue deux
 * négociations du même type ouvertes le même mois (compteur de partie du store).
 * L'ouverture ne parle pas encore au persona — jouerTour s'en charge (premier échange).
 */
export function ouvrirSession(
  etat: EtatPartie,
  contexte: ContexteNegociation,
  ordinal: number,
): SessionNegociation {
  const id = `nego:${contexte.type}:m${etat.meta.mois}:n${ordinal}`
  return {
    id,
    personaId: PERSONA_PAR_TYPE[contexte.type],
    mois: etat.meta.mois,
    seedFork: createRng(etat.meta.seed).fork(id).seed,
    donnees: donneesInitiales(etat, contexte),
    messages: [],
    echangesRestants: ECHANGES_NEGOCIATION_MAX,
    issue: null,
    accord: false,
    terminee: false,
  }
}

/**
 * Joue UN tour : message du joueur (texte/ajustement) → le persona répond via l'orchestrateur
 * (validation Zod + clamp actions.ts) → issue mise à jour (toujours clampée), terminaison sur
 * accord explicite ou épuisement des échanges. Retourne une NOUVELLE session (aucune mutation).
 */
export async function jouerTour(
  session: SessionNegociation,
  etat: EtatPartie,
  orchestrateur: OrchestrateurIA,
  reponse?: ReponseJoueurNegociation,
): Promise<SessionNegociation> {
  if (session.terminee) return session
  const s: SessionNegociation = structuredClone(session)
  if (reponse?.texte !== undefined && reponse.texte.length > 0) {
    s.messages.push({ auteur: 'JOUEUR', texte: reponse.texte })
  }
  if (reponse?.ajustement !== undefined && reponse.ajustement.type === s.donnees.type) {
    // Le joueur bouge sa demande — les bornes, elles, restent celles de l'ouverture.
    s.donnees = { ...s.donnees, ...reponse.ajustement } as DonneesNegociation
  }

  const d = s.donnees
  switch (d.type) {
    case 'PRET': {
      const sortie = await negocierPret(orchestrateur, etat, {
        bornes: d.bornes,
        demande: d.demande,
      })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      if (sortie.accord && sortie.montantAccorde > 0) {
        s.issue = {
          demandePret: {
            type: 'BANCAIRE',
            montant: sortie.montantAccorde,
            dureeMois: sortie.dureeMois,
            tauxAnnuel: sortie.tauxAnnuel,
          },
        }
        s.accord = true
        s.terminee = true
      } else {
        s.issue = null // pas d'offre sur la table — ajuster la demande et retenter
      }
      break
    }
    case 'NAO': {
      const sortie = await negocierNAO(orchestrateur, etat, {
        bornes: d.bornes,
        propositionJoueur: d.proposition,
      })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      // La chose signable est TOUJOURS la proposition du joueur (clampée) — la revendication
      // du délégué n'engage que lui ; resoudreNAO tranchera à la clôture.
      s.issue = { propositionNAO: clampPropositionNAO(d.proposition, d.bornes) }
      if (sortie.accepteProposition) {
        s.accord = true
        s.terminee = true
      }
      break
    }
    case 'TERM_SHEET': {
      const sortie = await negocierTermSheet(orchestrateur, etat, {
        bornes: d.bornes,
        demande: d.demande,
      })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      // Accord : la pré-money du joueur (clampée) ; sinon la contre-offre du VC (déjà clampée
      // par negocierTermSheet) reste signable — à prendre ou à discuter.
      const preMoney = sortie.accepte
        ? clampTermSheet(
            {
              valoPreMoney: d.demande.preMoney,
              liquidationPreference: d.bornes.liquidationPreference,
              boardSeat: d.bornes.boardSeat,
            },
            d.bornes,
          ).valoPreMoney
        : sortie.valoPreMoney
      s.issue = { leveeDeFonds: { montant: d.demande.montant, preMoney } }
      if (sortie.accepte) {
        s.accord = true
        s.terminee = true
      }
      break
    }
    case 'FOURNISSEUR': {
      const sortie = await negocierFournisseur(orchestrateur, etat, {
        bornes: d.bornes,
        demande: d.demande,
      })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      // Sa contre-offre (clampée) est toujours signable — accepte : il s'aligne sur la demande.
      s.issue = {
        accordFournisseur: {
          remisePct: sortie.remisePct,
          delaiPaiementJours: sortie.delaiPaiementJours,
        },
      }
      if (sortie.accepte) {
        s.accord = true
        s.terminee = true
      }
      break
    }
    case 'GRAND_COMPTE': {
      const sortie = await negocierClientGrandCompte(orchestrateur, etat, { bornes: d.bornes })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      s.issue = {
        contratGrandCompte: {
          remiseExigeePct: sortie.remiseExigeePct,
          delaiPaiementJours: sortie.delaiPaiementJours,
        },
      }
      if (sortie.accepte) {
        s.accord = true
        s.terminee = true
      }
      break
    }
    case 'INTERVIEW': {
      const sortie = await interviewJournaliste(orchestrateur, etat, {
        bornes: d.bornes,
        sujet: d.sujet,
        ...(reponse?.texte !== undefined && reponse.texte.length > 0
          ? { reponseDirigeant: reponse.texte }
          : {}),
      })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.replique })
      s.messages.push({ auteur: 'PERSONA', texte: sortie.questionSuivante })
      // L'article s'écrit au fil de l'interview : le delta (dérivé de la tonalité, borné
      // moteur) est réévalué à chaque échange — le dernier fait foi.
      s.issue = { reponseInterview: { deltaReputation: sortie.deltaReputation } }
      break
    }
  }

  s.echangesRestants -= 1
  if (s.echangesRestants <= 0) s.terminee = true
  return s
}
