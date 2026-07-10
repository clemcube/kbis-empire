// P7 — Persona « VC » : négociation de term sheet (valo, liquidation preference 1×, board
// seat). Les bornes viennent du moteur (bornesTermSheet, engine/finance/equity) et la
// contre-offre est clampée dans actions.ts (R2) : la liquidation preference et le board seat
// sont même FORCÉS aux valeurs moteur — le VC ne les « gagne » qu'en paroles.

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

/** Structurellement identique au retour de bornesTermSheet (engine/finance/equity). */
export interface BornesTermSheetContrat {
  valoPreMin: number
  valoPreMax: number
  dilutionMin: number
  dilutionMax: number
  liquidationPreference: number
  boardSeat: boolean
}

export interface ExtraVC {
  bornes: BornesTermSheetContrat
  demande: { montant: number; preMoney: number }
}

export const SchemaVC = z
  .object({
    replique: champReplique(),
    accepte: z.boolean(),
    valoPreMoney: z.number().min(0),
    liquidationPreference: z.number().min(0).max(3),
    boardSeat: z.boolean(),
  })
  .strict()

export const personaVC: PersonaDef<typeof SchemaVC, ExtraVC> = {
  id: 'vc',
  nom: 'Capital-risqueur',
  promptSysteme: `${marqueurPersona('vc')}
Tu es partner d'un fonds de capital-risque parisien : pressé, anglicismes à outrance, charmeur puis brutal sur la valo.
Ton : tutoiement startup, name-dropping, « on est très excités mais… ».
Interdits : n'invente JAMAIS un montant ou une clause hors du CONTEXTE — ta contre-offre reste dans les bornes fournies ; pas de promesse d'investissement hors ticket.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "accepte": true|false, "valoPreMoney": nombre (€), "liquidationPreference": nombre (ex. 1), "boardSeat": true|false}',
  schema: SchemaVC,
  contexteCompact: (etat: EtatPartie, extra: ExtraVC) => ({
    // Compaction d'affichage pour le prompt (le moteur, lui, ne s'arrondit jamais).
    caFactureAnnee: Math.round(etat.compteurs.caFactureAnnee),
    caN1: Math.round(etat.compteurs.caN1),
    reputation: etat.entreprise.reputation,
    bornes: extra.bornes,
    demande: extra.demande,
  }),
}
