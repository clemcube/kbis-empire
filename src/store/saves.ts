// Sauvegardes locales — 3 slots manuels + autosave via IndexedDB (idb-keyval), et
// export/import JSON pour le partage de parties. Règle R4 : tout est local, zéro backend.
// serialiser/deserialiser restent purs (aucun Date.now — l'UI stampe dateExport si besoin).

import { get, set, del } from 'idb-keyval'
import type { EtatPartie } from '../engine/sim/state'
import { normaliserMetaProfil } from './meta'
import type { MetaProfil } from './meta'

export const SLOTS = ['slot1', 'slot2', 'slot3', 'autosave'] as const
export type SlotId = (typeof SLOTS)[number]

/** Enveloppe d'export : versionnée pour permettre les migrations de format futures. */
export interface EnveloppeSauvegarde {
  formatVersion: 1
  /** Stampée par l'UI au moment de l'export (ISO 8601) — jamais par le moteur (R5). */
  dateExport: string | null
  etat: EtatPartie
  /** P8 — méta-progression (succès, tutoriel) embarquée dans l'export : FUSIONNÉE à l'import
   * (jamais perdue, jamais re-débloquée). Optionnel : les exports antérieurs restent valides. */
  metaProfil?: MetaProfil
}

export interface InfoSlot {
  slot: SlotId
  present: boolean
  mois: number | null
  nomEntreprise: string | null
}

const PREFIXE_CLE = 'kbis:'

function cleSlot(slot: SlotId): string {
  return `${PREFIXE_CLE}${slot}`
}

/** Clés racines attendues d'un EtatPartie (vérifiées par présence, `gameOver` pouvant être null). */
const CLES_RACINES_ETAT = [
  'version',
  'meta',
  'entreprise',
  'fondateur',
  'treso',
  'factures',
  'salaries',
  'prets',
  'segments',
  'concurrents',
  'saisonnalite',
  'macroCycle',
  'carnetCommandesUnites',
  'compteurs',
  'irregularites',
  'effetsActifs',
  'evenementsVus',
  'evenementsEnAttente',
  'scoreLegalite',
  'cessation',
  'gameOver',
  'historique',
] as const

export function serialiser(etat: EtatPartie): string {
  const enveloppe: EnveloppeSauvegarde = { formatVersion: 1, dateExport: null, etat }
  return JSON.stringify(enveloppe)
}

/** Désérialise l'enveloppe complète : état de partie (strict) + méta-progression éventuelle
 * (tolérante — une méta malformée est ignorée, l'import de la partie n'échoue pas pour ça). */
export function deserialiserEnveloppe(json: string): {
  etat: EtatPartie
  metaProfil: MetaProfil | null
} {
  const etat = deserialiser(json)
  const enveloppe = JSON.parse(json) as Record<string, unknown>
  return { etat, metaProfil: normaliserMetaProfil(enveloppe['metaProfil']) }
}

export function deserialiser(json: string): EtatPartie {
  let brut: unknown
  try {
    brut = JSON.parse(json)
  } catch {
    throw new Error('Sauvegarde illisible : le contenu fourni n\'est pas du JSON valide.')
  }

  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) {
    throw new Error('Sauvegarde invalide : enveloppe absente ou malformée (objet attendu).')
  }
  const enveloppe = brut as Record<string, unknown>

  if (enveloppe['formatVersion'] !== 1) {
    throw new Error(
      `Sauvegarde incompatible : formatVersion 1 attendu, reçu ${JSON.stringify(enveloppe['formatVersion'])}.`,
    )
  }

  const etat = enveloppe['etat']
  if (typeof etat !== 'object' || etat === null || Array.isArray(etat)) {
    throw new Error('Sauvegarde invalide : état de partie absent ou malformé (objet attendu).')
  }
  const etatObj = etat as Record<string, unknown>

  if (etatObj['version'] !== 1) {
    throw new Error(
      `Sauvegarde incompatible : version d'état 1 attendue, reçu ${JSON.stringify(etatObj['version'])}.`,
    )
  }

  const clesManquantes = CLES_RACINES_ETAT.filter((cle) => !(cle in etatObj))
  if (clesManquantes.length > 0) {
    throw new Error(
      `Sauvegarde invalide : clés manquantes dans l'état de partie — ${clesManquantes.join(', ')}.`,
    )
  }

  // APPROX : validation structurelle superficielle (présence des clés racines uniquement) —
  // la validation fine des contenus (schémas Zod) arrive en P7.
  return etatObj as unknown as EtatPartie
}

export async function sauvegarder(slot: SlotId, etat: EtatPartie): Promise<void> {
  await set(cleSlot(slot), etat)
}

export async function charger(slot: SlotId): Promise<EtatPartie | null> {
  const etat = await get<EtatPartie>(cleSlot(slot))
  return etat ?? null
}

export async function supprimer(slot: SlotId): Promise<void> {
  await del(cleSlot(slot))
}

export async function listerSlots(): Promise<InfoSlot[]> {
  return Promise.all(
    SLOTS.map(async (slot): Promise<InfoSlot> => {
      const etat = await get<EtatPartie>(cleSlot(slot))
      if (etat === undefined) {
        return { slot, present: false, mois: null, nomEntreprise: null }
      }
      return { slot, present: true, mois: etat.meta.mois, nomEntreprise: etat.entreprise.nom }
    }),
  )
}

export const exporterJSON = serialiser
export const importerJSON = deserialiser
