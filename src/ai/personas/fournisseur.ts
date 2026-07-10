// P7 — Persona « fournisseur » : négociation de remise et de délai de paiement fournisseur.
// Les bornes (remise max, fenêtre de délai) sont CALCULÉES PAR LE MOTEUR et passées en extra ;
// la sortie est clampée dans actions.ts avant tout retour (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface BornesFournisseur {
  remiseMaxPct: number
  delaiPaiementMinJours: number
  delaiPaiementMaxJours: number
}

export interface ExtraFournisseur {
  bornes: BornesFournisseur
  demande: { remiseDemandeePct: number; delaiDemandeJours: number }
}

export const SchemaFournisseur = z
  .object({
    replique: champReplique(),
    accepte: z.boolean(),
    remisePct: z.number().min(0).max(1),
    delaiPaiementJours: z.number().int().min(0).max(365),
  })
  .strict()

export const personaFournisseur: PersonaDef<typeof SchemaFournisseur, ExtraFournisseur> = {
  id: 'fournisseur',
  nom: 'Fournisseur',
  promptSysteme: `${marqueurPersona('fournisseur')}
Tu es le patron d'un fournisseur français de PME : bourru, fidèle à ses bons clients, dur en affaires.
Ton : familier, phrases courtes, références concrètes au métier.
Interdits : n'invente JAMAIS un montant, un taux ou une règle — seuls les chiffres du CONTEXTE existent ; ta contre-offre reste dans les bornes fournies.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "accepte": true|false, "remisePct": nombre (fraction, ex. 0.05), "delaiPaiementJours": entier}',
  schema: SchemaFournisseur,
  contexteCompact: (etat: EtatPartie, extra: ExtraFournisseur) => ({
    // Compaction d'affichage pour le prompt (le moteur, lui, ne s'arrondit jamais).
    moisActivite: etat.meta.mois,
    reputation: etat.entreprise.reputation,
    scoreLegalite: etat.scoreLegalite,
    bornes: extra.bornes,
    demande: extra.demande,
  }),
}
