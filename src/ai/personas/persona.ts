// P7 — Contrat des personas IA. Chaque persona porte : un prompt système COURT en français
// (caractère, ton, interdits), un schéma Zod STRICT de sortie (validé par l'orchestrateur,
// clampé par actions.ts — R2) et une fonction de contexte compact : le strict nécessaire de
// l'état de jeu, JAMAIS l'état entier (spec P7).

import type { z } from 'zod'
import { z as zod } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'

export type PersonaId =
  | 'fournisseur'
  | 'client-grand-compte'
  | 'banquier'
  | 'expert-comptable'
  | 'vc'
  | 'delegue-syndical'
  | 'administrateur-board'
  | 'auditeur'
  | 'journaliste'
  | 'daf'
  | 'concurrent'

export const PERSONA_IDS: readonly PersonaId[] = [
  'fournisseur',
  'client-grand-compte',
  'banquier',
  'expert-comptable',
  'vc',
  'delegue-syndical',
  'administrateur-board',
  'auditeur',
  'journaliste',
  'daf',
  'concurrent',
]

/** Marqueur machine en tête de chaque prompt système — lu par le fallback rules pour
 * identifier le persona sans dépendre du texte libre du prompt. */
export function marqueurPersona(id: PersonaId): string {
  return `[[persona:${id}]]`
}

/** Longueur maximale de la réplique roleplay (design : évite les pavés, tolère les LLM verbeux). */
export const REPLIQUE_MAX = 600

export function champReplique(): z.ZodString {
  return zod.string().min(1).max(REPLIQUE_MAX)
}

export interface PersonaDef<S extends z.ZodTypeAny = z.ZodTypeAny, X = never> {
  id: PersonaId
  nom: string
  /** Prompt système court, français : caractère, ton, interdits. Commence par marqueurPersona(id). */
  promptSysteme: string
  /** Squelette JSON attendu, injecté dans le message utilisateur (aide les petits modèles). */
  formatSortie: string
  schema: S
  /** État de jeu JSON minimal pertinent — jamais l'état entier. Les bornes moteur passent par extra. */
  contexteCompact: (etat: EtatPartie, extra: X) => Record<string, unknown>
}
