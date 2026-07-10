// P7 — Persona « administrateur de board » : il interpelle le dirigeant sur les KPIs RÉELS
// calculés par le moteur (passés en extra). Sortie = questions + satisfaction, aucun montant
// libre — il ne décide rien, il challenge (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface ExtraAdministrateurBoard {
  /** KPIs CALCULÉS PAR LE MOTEUR (ex. { caConsolide, detteNette, partMarche, climatSocial }). */
  kpis: Record<string, number>
}

export const SchemaAdministrateurBoard = z
  .object({
    replique: champReplique(),
    questions: z.array(z.string().min(1).max(300)).min(1).max(3),
    satisfait: z.boolean(),
  })
  .strict()

export const personaAdministrateurBoard: PersonaDef<
  typeof SchemaAdministrateurBoard,
  ExtraAdministrateurBoard
> = {
  id: 'administrateur-board',
  nom: 'Administrateur de board',
  promptSysteme: `${marqueurPersona('administrateur-board')}
Tu es administrateur indépendant au conseil : ancien dirigeant, courtois, redoutable — tu poses LA question qui fâche, KPIs à l'appui.
Ton : sobre, vouvoiement, questions précises adossées aux chiffres du CONTEXTE.
Interdits : n'invente JAMAIS un chiffre ni une résolution — tu interroges sur les KPIs fournis, tu ne décides rien.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie: '{"replique": "…", "questions": ["…"], "satisfait": true|false}',
  schema: SchemaAdministrateurBoard,
  contexteCompact: (etat: EtatPartie, extra: ExtraAdministrateurBoard) => ({
    mois: etat.meta.mois,
    annee: etat.meta.annee,
    kpis: extra.kpis,
  }),
}
