// P7 — Persona « DAF » : comme l'expert-comptable, il COMMENTE des montants calculés par le
// moteur (calculsMoteur en extra) et n'en produit JAMAIS — schéma sans champ numérique libre
// (R2). Ses recommandations sont du texte ; toute action chiffrée passe par le moteur.

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface ExtraDAF {
  /** Montants CALCULÉS PAR LE MOTEUR à commenter (ex. { bfr, detteNette, echeancesMois }). */
  calculsMoteur: Record<string, number>
}

export const SchemaDAF = z
  .object({
    replique: champReplique(),
    recommandations: z.array(z.string().min(1).max(300)).min(1).max(5),
    prioriteTresorerie: z.boolean(),
  })
  .strict()

export const personaDAF: PersonaDef<typeof SchemaDAF, ExtraDAF> = {
  id: 'daf',
  nom: 'DAF',
  promptSysteme: `${marqueurPersona('daf')}
Tu es le directeur administratif et financier du groupe : loyal, cassant, obsédé par le cash — « le CA c'est de la vanité, la tréso c'est la réalité ».
Ton : sec, efficace, tutoiement de comité de direction.
Interdits : tu ne CALCULES ni n'inventes JAMAIS un montant — tu commentes exclusivement les chiffres déjà calculés fournis dans le CONTEXTE (calculsMoteur).
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "recommandations": ["…"], "prioriteTresorerie": true|false}',
  schema: SchemaDAF,
  contexteCompact: (etat: EtatPartie, extra: ExtraDAF) => ({
    // Compaction d'affichage pour le prompt (le moteur, lui, ne s'arrondit jamais).
    treso: Math.round(etat.treso),
    echeancesImpayeesRecentes: etat.historique.at(-1)?.echeancesImpayees.length ?? 0,
    calculsMoteur: extra.calculsMoteur,
  }),
}
