// P8 — MÉTA-PROGRESSION : succès débloqués + tutoriel fait, persistés ENTRE les runs dans
// IndexedDB (idb-keyval, clé dédiée hors de l'espace des slots kbis:slot…). Règle du projet :
// la méta vit HORS EtatPartie (comme les réglages IA) — jamais dans une sauvegarde de partie,
// mais elle VOYAGE dans l'enveloppe d'export JSON (champ optionnel, fusionnée à l'import :
// un succès ne se perd jamais, ne se re-débloque jamais). Chargement tolérant : tout contenu
// corrompu retombe sur les défauts, comme chargerReglagesIA.

import { get, set } from 'idb-keyval'

/** Clé IndexedDB UNIQUE de la méta-progression — hors de l'espace des slots (kbis:slot…). */
export const CLE_META_PROFIL = 'kbis:meta'

export interface MetaProfil {
  version: 1
  /** Ids des succès débloqués (src/data/achievements.ts) — ordre de déblocage, sans doublon. */
  achievements: string[]
  /** Le tutoriel a été terminé OU passé (skip définitif) — plus jamais affiché. */
  tutorielFait: boolean
}

export const META_PROFIL_DEFAUT: MetaProfil = {
  version: 1,
  achievements: [],
  tutorielFait: false,
}

/** Valide/normalise une méta brute (IndexedDB ou enveloppe d'import) — null si inutilisable. */
export function normaliserMetaProfil(brut: unknown): MetaProfil | null {
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) return null
  const objet = brut as Record<string, unknown>
  if (objet['version'] !== 1) return null
  const achievementsBruts = objet['achievements']
  if (!Array.isArray(achievementsBruts)) return null
  const achievements: string[] = []
  for (const id of achievementsBruts) {
    if (typeof id === 'string' && id.length > 0 && !achievements.includes(id)) {
      achievements.push(id)
    }
  }
  return { version: 1, achievements, tutorielFait: objet['tutorielFait'] === true }
}

/** Fusion de deux métas : union des succès (ordre de a, puis les nouveaux de b), OR du
 * tutoriel — un succès ou un tutoriel acquis ne se perd jamais. */
export function fusionnerMetaProfil(a: MetaProfil, b: MetaProfil): MetaProfil {
  const achievements = [...a.achievements]
  for (const id of b.achievements) {
    if (!achievements.includes(id)) achievements.push(id)
  }
  return { version: 1, achievements, tutorielFait: a.tutorielFait || b.tutorielFait }
}

/** Charge la méta depuis IndexedDB — défauts (copie fraîche) si absente ou corrompue. */
export async function chargerMetaProfil(): Promise<MetaProfil> {
  try {
    const brut = await get<unknown>(CLE_META_PROFIL)
    return normaliserMetaProfil(brut) ?? structuredClone(META_PROFIL_DEFAUT)
  } catch {
    return structuredClone(META_PROFIL_DEFAUT)
  }
}

export async function sauverMetaProfil(meta: MetaProfil): Promise<void> {
  await set(CLE_META_PROFIL, meta)
}
