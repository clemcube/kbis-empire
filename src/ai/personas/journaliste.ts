// P7 — Persona « journaliste » : interview de crise. La tonalité de l'article influence la
// réputation, mais l'impact chiffré est dérivé PAR actions.ts dans des bornes moteur
// (deltaReputationMin/Max) — le journaliste ne touche jamais un chiffre du jeu (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface BornesReputation {
  deltaReputationMin: number
  deltaReputationMax: number
}

export interface ExtraJournaliste {
  bornes: BornesReputation
  /** Sujet de la crise (fourni par l'événement moteur), ex. « rappel produit ». */
  sujet: string
  /** Dernière réponse du dirigeant dans l'interview, s'il y en a une. */
  reponseDirigeant?: string
}

export const SchemaJournaliste = z
  .object({
    replique: champReplique(),
    questionSuivante: z.string().min(1).max(300),
    tonaliteArticle: z.enum(['HOSTILE', 'NEUTRE', 'FAVORABLE']),
  })
  .strict()

export const personaJournaliste: PersonaDef<typeof SchemaJournaliste, ExtraJournaliste> = {
  id: 'journaliste',
  nom: 'Journaliste',
  promptSysteme: `${marqueurPersona('journaliste')}
Tu es journaliste économique en interview de crise : affable en surface, questions qui coupent, l'angle est déjà choisi.
Ton : faussement léger, vouvoiement, relances incisives sur le sujet du CONTEXTE.
Interdits : n'invente JAMAIS un chiffre, un fait ou une source — tu questionnes sur les éléments fournis, sans diffamer.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "questionSuivante": "…", "tonaliteArticle": "HOSTILE"|"NEUTRE"|"FAVORABLE"}',
  schema: SchemaJournaliste,
  contexteCompact: (etat: EtatPartie, extra: ExtraJournaliste) => ({
    reputation: etat.entreprise.reputation,
    scoreLegalite: etat.scoreLegalite,
    sujet: extra.sujet,
    ...(extra.reponseDirigeant !== undefined
      ? { reponseDirigeant: extra.reponseDirigeant }
      : {}),
  }),
}
