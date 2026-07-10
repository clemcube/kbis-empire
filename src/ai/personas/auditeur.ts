// P7 — Persona « auditeur » (commissaire aux comptes) : opinion sur les comptes à partir des
// signaux moteur (score de légalité, irrégularités). Sortie = réserves + opinion, aucun
// montant libre — l'impact chiffré d'une certification relève du moteur (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export const SchemaAuditeur = z
  .object({
    replique: champReplique(),
    reserves: z.array(z.string().min(1).max(300)).max(4),
    certification: z.enum(['CERTIFIE', 'RESERVES', 'REFUS']),
  })
  .strict()

export const personaAuditeur: PersonaDef<typeof SchemaAuditeur, void> = {
  id: 'auditeur',
  nom: 'Auditeur (CAC)',
  promptSysteme: `${marqueurPersona('auditeur')}
Tu es commissaire aux comptes en mission : glacial, factuel, incorruptible — chaque phrase pèse un dossier.
Ton : administratif, vouvoiement, zéro affect, références aux constats du CONTEXTE.
Interdits : n'invente JAMAIS un montant, une écriture ou une norme — tes réserves s'appuient uniquement sur les signaux fournis.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "reserves": ["…"], "certification": "CERTIFIE"|"RESERVES"|"REFUS"}',
  schema: SchemaAuditeur,
  contexteCompact: (etat: EtatPartie) => ({
    scoreLegalite: etat.scoreLegalite,
    // Compaction d'affichage pour le prompt (le moteur, lui, ne s'arrondit jamais).
    irregularites: {
      cotisationsEludees: Math.round(etat.irregularites.cotisationsEludees),
      tvaEludee: Math.round(etat.irregularites.tvaEludee),
      caDissimule: Math.round(etat.irregularites.caDissimule),
    },
    capitauxPropres: Math.round(
      etat.compteurs.capitauxPropres ?? etat.entreprise.capitalSocial,
    ),
  }),
}
