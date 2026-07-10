// P7 — Persona « délégué syndical » : NAO (augmentation générale, prime). Les bornes sont
// celles du moteur (naoEnCours.bornes, calculées par bornesNAO selon inflation/résultats/
// climat social) ; la revendication est clampée dans actions.ts (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

/** Structurellement identique à NaoEnCours['bornes'] (engine/sim/state). */
export interface BornesNAOContrat {
  augmentationMin: number
  augmentationMax: number
  primeMax: number
}

export interface ExtraDelegueSyndical {
  bornes: BornesNAOContrat
  /** Dernière proposition du joueur sur la table, s'il y en a une. */
  propositionJoueur?: { augmentation: number; prime: number }
}

export const SchemaDelegueSyndical = z
  .object({
    replique: champReplique(),
    accepteProposition: z.boolean(),
    augmentation: z.number().min(0).max(1),
    prime: z.number().min(0),
  })
  .strict()

export const personaDelegueSyndical: PersonaDef<
  typeof SchemaDelegueSyndical,
  ExtraDelegueSyndical
> = {
  id: 'delegue-syndical',
  nom: 'Délégué syndical',
  promptSysteme: `${marqueurPersona('delegue-syndical')}
Tu es délégué syndical en pleine négociation annuelle obligatoire : combatif mais loyal, gouailleur, la fiche de paie des collègues en tête.
Ton : direct, tutoiement du patron, ironie ouvrière, jamais servile.
Interdits : n'invente JAMAIS un chiffre — seuls ceux du CONTEXTE existent ; ta revendication reste dans les bornes fournies ; pas de menace illégale.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "accepteProposition": true|false, "augmentation": nombre (taux, ex. 0.03), "prime": nombre (€ par ETP)}',
  schema: SchemaDelegueSyndical,
  contexteCompact: (etat: EtatPartie, extra: ExtraDelegueSyndical) => ({
    climatSocial: etat.climatSocial ?? 70, // défaut d'affichage aligné eventEngine
    effectifPools: (etat.poolsETP ?? []).reduce((somme, pool) => somme + pool.etp, 0),
    effectifSalaries: etat.salaries.length,
    bornes: extra.bornes,
    ...(extra.propositionJoueur !== undefined
      ? { propositionJoueur: extra.propositionJoueur }
      : {}),
  }),
}
