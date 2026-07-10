// P7 — Contrat R2 de la couche IA : « le moteur calcule, l'IA raconte ». Chaque négociation
// prend en ENTRÉE des bornes calculées par le moteur (ex. NAO : naoEnCours.bornes issu de
// bornesNAO ; term sheet : bornesTermSheet), l'IA joue le personnage et produit une
// proposition DANS le schéma Zod, puis une fonction PURE clampe SYSTÉMATIQUEMENT la
// proposition dans les bornes avant tout retour au jeu. L'expert-comptable et le DAF ne
// produisent JAMAIS un montant : leurs schémas n'ont aucun champ numérique libre — ils
// commentent des montants passés en entrée (calculsMoteur).

import type { z } from 'zod'
import type { EtatPartie } from '../engine/sim/state'
import type { OrchestrateurIA } from './orchestrator'
import {
  personaBanquier,
  type BornesPret,
  type ExtraBanquier,
  SchemaBanquier,
} from './personas/banquier'
import {
  personaClientGrandCompte,
  type BornesClientGrandCompte,
  SchemaClientGrandCompte,
} from './personas/clientGrandCompte'
import {
  personaDelegueSyndical,
  type BornesNAOContrat,
  type ExtraDelegueSyndical,
  SchemaDelegueSyndical,
} from './personas/delegueSyndical'
import {
  personaFournisseur,
  type BornesFournisseur,
  type ExtraFournisseur,
  SchemaFournisseur,
} from './personas/fournisseur'
import {
  personaJournaliste,
  type BornesReputation,
  type ExtraJournaliste,
  SchemaJournaliste,
} from './personas/journaliste'
import {
  personaVC,
  type BornesTermSheetContrat,
  type ExtraVC,
  SchemaVC,
} from './personas/vc'
import { personaExpertComptable, type ExtraExpertComptable, SchemaExpertComptable } from './personas/expertComptable'
import { personaDAF, type ExtraDAF, SchemaDAF } from './personas/daf'
import { personaAdministrateurBoard, type ExtraAdministrateurBoard, SchemaAdministrateurBoard } from './personas/administrateurBoard'
import { personaAuditeur, SchemaAuditeur } from './personas/auditeur'
import { personaConcurrent, SchemaConcurrent } from './personas/concurrent'

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

// ————————————————————————— Clamps purs (testables isolément) —————————————————————————

export function clampPropositionNAO(
  proposition: { augmentation: number; prime: number },
  bornes: BornesNAOContrat,
): { augmentation: number; prime: number } {
  return {
    augmentation: clamp(proposition.augmentation, bornes.augmentationMin, bornes.augmentationMax),
    prime: clamp(proposition.prime, 0, bornes.primeMax),
  }
}

/** Valo clampée dans la fourchette ; liquidation preference et board seat FORCÉS aux valeurs
 * moteur — ce ne sont pas des variables de négociation ouvertes à l'IA (R2). */
export function clampTermSheet(
  proposition: { valoPreMoney: number; liquidationPreference: number; boardSeat: boolean },
  bornes: BornesTermSheetContrat,
): { valoPreMoney: number; liquidationPreference: number; boardSeat: boolean } {
  return {
    valoPreMoney: clamp(proposition.valoPreMoney, bornes.valoPreMin, bornes.valoPreMax),
    liquidationPreference: bornes.liquidationPreference,
    boardSeat: bornes.boardSeat,
  }
}

export function clampOffrePret(
  proposition: { montantAccorde: number; tauxAnnuel: number; dureeMois: number },
  bornes: BornesPret,
): { montantAccorde: number; tauxAnnuel: number; dureeMois: number } {
  return {
    montantAccorde: clamp(proposition.montantAccorde, 0, bornes.montantMax),
    tauxAnnuel: clamp(proposition.tauxAnnuel, bornes.tauxAnnuelMin, bornes.tauxAnnuelMax),
    dureeMois: Math.round(clamp(proposition.dureeMois, bornes.dureeMoisMin, bornes.dureeMoisMax)),
  }
}

export function clampConditionsFournisseur(
  proposition: { remisePct: number; delaiPaiementJours: number },
  bornes: BornesFournisseur,
): { remisePct: number; delaiPaiementJours: number } {
  return {
    remisePct: clamp(proposition.remisePct, 0, bornes.remiseMaxPct),
    delaiPaiementJours: Math.round(
      clamp(proposition.delaiPaiementJours, bornes.delaiPaiementMinJours, bornes.delaiPaiementMaxJours),
    ),
  }
}

export function clampConditionsClient(
  proposition: { remiseExigeePct: number; delaiPaiementJours: number },
  bornes: BornesClientGrandCompte,
): { remiseExigeePct: number; delaiPaiementJours: number } {
  return {
    remiseExigeePct: clamp(proposition.remiseExigeePct, 0, bornes.remiseMaxPct),
    delaiPaiementJours: Math.round(clamp(proposition.delaiPaiementJours, 0, bornes.delaiPaiementMaxJours)),
  }
}

/** L'interview influence la réputation DANS des bornes moteur : la tonalité (récit IA) est
 * projetée sur [deltaMin, deltaMax] — jamais un chiffre libre de l'IA. */
export function deltaReputationDepuisTonalite(
  tonalite: 'HOSTILE' | 'NEUTRE' | 'FAVORABLE',
  bornes: BornesReputation,
): number {
  const delta =
    tonalite === 'HOSTILE'
      ? bornes.deltaReputationMin
      : tonalite === 'FAVORABLE'
        ? bornes.deltaReputationMax
        : 0
  return clamp(delta, bornes.deltaReputationMin, bornes.deltaReputationMax)
}

// ————————————————————————— Négociations complètes (persona → Zod → clamp) —————————————————————————

export async function negocierNAO(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraDelegueSyndical,
): Promise<z.infer<typeof SchemaDelegueSyndical>> {
  const sortie = await orchestrateur.demander(personaDelegueSyndical, etat, extra)
  return { ...sortie, ...clampPropositionNAO(sortie, extra.bornes) }
}

export async function negocierTermSheet(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraVC,
): Promise<z.infer<typeof SchemaVC>> {
  const sortie = await orchestrateur.demander(personaVC, etat, extra)
  return { ...sortie, ...clampTermSheet(sortie, extra.bornes) }
}

export async function negocierPret(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraBanquier,
): Promise<z.infer<typeof SchemaBanquier>> {
  const sortie = await orchestrateur.demander(personaBanquier, etat, extra)
  return { ...sortie, ...clampOffrePret(sortie, extra.bornes) }
}

export async function negocierFournisseur(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraFournisseur,
): Promise<z.infer<typeof SchemaFournisseur>> {
  const sortie = await orchestrateur.demander(personaFournisseur, etat, extra)
  return { ...sortie, ...clampConditionsFournisseur(sortie, extra.bornes) }
}

export async function negocierClientGrandCompte(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: { bornes: BornesClientGrandCompte },
): Promise<z.infer<typeof SchemaClientGrandCompte>> {
  const sortie = await orchestrateur.demander(personaClientGrandCompte, etat, extra)
  return { ...sortie, ...clampConditionsClient(sortie, extra.bornes) }
}

export async function interviewJournaliste(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraJournaliste,
): Promise<z.infer<typeof SchemaJournaliste> & { deltaReputation: number }> {
  const sortie = await orchestrateur.demander(personaJournaliste, etat, extra)
  return { ...sortie, deltaReputation: deltaReputationDepuisTonalite(sortie.tonaliteArticle, extra.bornes) }
}

// Commentateurs purs (R2) : leurs schémas ne contiennent AUCUN montant libre — passthrough.

export async function commenterParExpertComptable(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraExpertComptable,
): Promise<z.infer<typeof SchemaExpertComptable>> {
  return orchestrateur.demander(personaExpertComptable, etat, extra)
}

export async function commenterParDAF(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraDAF,
): Promise<z.infer<typeof SchemaDAF>> {
  return orchestrateur.demander(personaDAF, etat, extra)
}

export async function interpellerParBoard(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  extra: ExtraAdministrateurBoard,
): Promise<z.infer<typeof SchemaAdministrateurBoard>> {
  return orchestrateur.demander(personaAdministrateurBoard, etat, extra)
}

export async function opinionAuditeur(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
): Promise<z.infer<typeof SchemaAuditeur>> {
  return orchestrateur.demander(personaAuditeur, etat, undefined as void)
}

export async function provoquerConcurrent(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
): Promise<z.infer<typeof SchemaConcurrent>> {
  return orchestrateur.demander(personaConcurrent, etat, undefined as void)
}
