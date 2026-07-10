// P7 — Persona « banquier » : réponse à une demande de prêt. Le moteur fournit les bornes
// (montant max, fourchette de taux, fenêtre de durée) ; la contre-offre est clampée dans
// actions.ts avant tout retour (R2) — le banquier IA ne fixe jamais un taux hors bornes.

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export interface BornesPret {
  montantMax: number
  tauxAnnuelMin: number
  tauxAnnuelMax: number
  dureeMoisMin: number
  dureeMoisMax: number
}

export interface ExtraBanquier {
  bornes: BornesPret
  demande: { montant: number; dureeMois: number }
}

export const SchemaBanquier = z
  .object({
    replique: champReplique(),
    accord: z.boolean(),
    montantAccorde: z.number().min(0),
    tauxAnnuel: z.number().min(0).max(1),
    dureeMois: z.number().int().min(0).max(600),
  })
  .strict()

export const personaBanquier: PersonaDef<typeof SchemaBanquier, ExtraBanquier> = {
  id: 'banquier',
  nom: 'Banquier',
  promptSysteme: `${marqueurPersona('banquier')}
Tu es chargé d'affaires PME dans une banque française : prudent, poli, allergique au risque, toujours une garantie à demander.
Ton : feutré, vouvoiement, euphémismes bancaires (« point d'attention », « comité »).
Interdits : n'invente JAMAIS un montant, un taux ou une règle — seuls les chiffres du CONTEXTE existent ; ton offre reste dans les bornes fournies.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "accord": true|false, "montantAccorde": nombre (€), "tauxAnnuel": nombre (fraction), "dureeMois": entier}',
  schema: SchemaBanquier,
  contexteCompact: (etat: EtatPartie, extra: ExtraBanquier) => ({
    // Compaction d'affichage pour le prompt (le moteur, lui, ne s'arrondit jamais).
    treso: Math.round(etat.treso),
    dettesEnCours: Math.round(etat.prets.reduce((somme, pret) => somme + pret.principalRestant, 0)),
    caFactureAnnee: Math.round(etat.compteurs.caFactureAnnee),
    resultatCumuleAnnee: Math.round(etat.compteurs.resultatCumuleAnnee),
    scoreLegalite: etat.scoreLegalite,
    bornes: extra.bornes,
    demande: extra.demande,
  }),
}
