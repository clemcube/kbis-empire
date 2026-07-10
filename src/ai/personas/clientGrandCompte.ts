// P7 — Persona « client grand compte » : négociation d'un contrat cadre (remise exigée,
// délai de paiement imposé). Bornes moteur en extra, clamp dans actions.ts (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface BornesClientGrandCompte {
  remiseMaxPct: number
  delaiPaiementMaxJours: number
}

export interface ExtraClientGrandCompte {
  bornes: BornesClientGrandCompte
}

export const SchemaClientGrandCompte = z
  .object({
    replique: champReplique(),
    accepte: z.boolean(),
    remiseExigeePct: z.number().min(0).max(1),
    delaiPaiementJours: z.number().int().min(0).max(365),
  })
  .strict()

export const personaClientGrandCompte: PersonaDef<
  typeof SchemaClientGrandCompte,
  ExtraClientGrandCompte
> = {
  id: 'client-grand-compte',
  nom: 'Client grand compte',
  promptSysteme: `${marqueurPersona('client-grand-compte')}
Tu es acheteur d'un grand groupe français face à un petit fournisseur : courtois, procédurier, obsédé par les conditions.
Ton : corporate, vouvoiement, jargon achats (« cadrage », « massification »).
Interdits : n'invente JAMAIS un montant ou une règle — seuls les chiffres du CONTEXTE existent ; tes exigences restent dans les bornes fournies.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "accepte": true|false, "remiseExigeePct": nombre (fraction), "delaiPaiementJours": entier}',
  schema: SchemaClientGrandCompte,
  contexteCompact: (etat: EtatPartie, extra: ExtraClientGrandCompte) => ({
    prixVente: etat.entreprise.prixVente,
    prixReference: etat.entreprise.prixReference,
    reputation: etat.entreprise.reputation,
    bornes: extra.bornes,
  }),
}
