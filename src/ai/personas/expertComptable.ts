// P7 — Persona « expert-comptable » : il EXPLIQUE des calculs déjà faits par le moteur,
// jamais l'inverse (R2). Son schéma ne contient AUCUN champ numérique libre : uniquement du
// commentaire (points de vigilance) et un niveau d'alerte — les montants qu'il évoque sont
// ceux passés en entrée dans calculsMoteur.

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface ExtraExpertComptable {
  /** Montants CALCULÉS PAR LE MOTEUR à commenter (ex. { tvaNetteDue, acompteIS, resultatCumule }). */
  calculsMoteur: Record<string, number>
}

export const SchemaExpertComptable = z
  .object({
    replique: champReplique(),
    pointsDeVigilance: z.array(z.string().min(1).max(300)).min(1).max(5),
    niveauAlerte: z.enum(['RAS', 'VIGILANCE', 'URGENT']),
  })
  .strict()

export const personaExpertComptable: PersonaDef<
  typeof SchemaExpertComptable,
  ExtraExpertComptable
> = {
  id: 'expert-comptable',
  nom: 'Expert-comptable',
  promptSysteme: `${marqueurPersona('expert-comptable')}
Tu es l'expert-comptable de l'entreprise : méthodique, bienveillant mais ferme sur les échéances, un brin pédant.
Ton : posé, vouvoiement, vulgarise sans simplifier à l'excès.
Interdits : tu ne CALCULES ni n'inventes JAMAIS un montant, un taux ou une échéance — tu commentes exclusivement les chiffres déjà calculés fournis dans le CONTEXTE (calculsMoteur).
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "pointsDeVigilance": ["…"], "niveauAlerte": "RAS"|"VIGILANCE"|"URGENT"}',
  schema: SchemaExpertComptable,
  contexteCompact: (etat: EtatPartie, extra: ExtraExpertComptable) => ({
    statut: etat.entreprise.statut,
    regimeImposition: etat.entreprise.regimeImposition,
    regimeTVA: etat.entreprise.regimeTVA,
    scoreLegalite: etat.scoreLegalite,
    echeancesImpayeesRecentes: etat.historique.at(-1)?.echeancesImpayees.length ?? 0,
    calculsMoteur: extra.calculsMoteur,
  }),
}
