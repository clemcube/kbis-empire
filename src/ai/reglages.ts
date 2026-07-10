// P7 — Réglages de la couche IA : provider choisi + clés API du joueur, stockés dans
// localStorage UNIQUEMENT (règle R4 : jamais dans l'état de partie, jamais dans une
// sauvegarde, jamais dans un export JSON — testé). Le stockage est injectable (tests node
// sans localStorage) ; en son absence, les défauts s'appliquent : provider « rules », zéro
// clé, ZÉRO réseau — le jeu complet reste excellent dans ce seul mode (spec P7).

import type { ProviderIA, TypeProvider } from './provider'
import { ORDRE_PROVIDERS_DEFAUT } from './orchestrator'
import { ProviderGroq } from './providers/groq'
import { ProviderGemini } from './providers/gemini'
import { ProviderOpenRouter } from './providers/openrouter'
import { ProviderOllama } from './providers/ollama'
import { ProviderWebLLM } from './providers/webllm'

/** Clé localStorage UNIQUE des réglages IA — hors de l'espace des sauvegardes (kbis:slot…). */
export const CLE_REGLAGES_IA = 'kbis:ia:reglages'

/** Providers à clé API personnelle du joueur. */
export type ProviderACle = 'groq' | 'gemini' | 'openrouter'

export interface ReglagesIA {
  /** Provider préféré du joueur — 'rules' par défaut (aucun réseau, aucune clé). */
  providerChoisi: TypeProvider
  /** Clés API personnelles (localStorage uniquement — jamais dans une partie). */
  cles: Partial<Record<ProviderACle, string>>
  /** URL du démon Ollama local (défaut du provider si absent). */
  ollamaUrl?: string
}

/** Le sous-ensemble de Storage utilisé — injectable pour les tests (Map adaptée). */
export interface StockageReglages {
  getItem(cle: string): string | null
  setItem(cle: string, valeur: string): void
}

export const REGLAGES_IA_DEFAUT: ReglagesIA = { providerChoisi: 'rules', cles: {} }

function stockageParDefaut(): StockageReglages | null {
  // jsdom et navigateur exposent localStorage ; les tests node headless non — défauts.
  return typeof localStorage === 'undefined' ? null : localStorage
}

const TYPES_PROVIDERS: readonly TypeProvider[] = [
  'webllm',
  'groq',
  'gemini',
  'openrouter',
  'ollama',
  'rules',
]

/** Charge les réglages IA depuis le stockage (localStorage par défaut) — tolérant : tout
 * contenu illisible ou malformé retombe sur les défauts (rules, zéro clé). */
export function chargerReglagesIA(stockage?: StockageReglages | null): ReglagesIA {
  const source = stockage === undefined ? stockageParDefaut() : stockage
  if (source === null) return structuredClone(REGLAGES_IA_DEFAUT)
  let brut: unknown
  try {
    const json = source.getItem(CLE_REGLAGES_IA)
    if (json === null) return structuredClone(REGLAGES_IA_DEFAUT)
    brut = JSON.parse(json)
  } catch {
    return structuredClone(REGLAGES_IA_DEFAUT)
  }
  if (brut === null || typeof brut !== 'object') return structuredClone(REGLAGES_IA_DEFAUT)
  const objet = brut as Record<string, unknown>
  const providerChoisi = TYPES_PROVIDERS.includes(objet['providerChoisi'] as TypeProvider)
    ? (objet['providerChoisi'] as TypeProvider)
    : 'rules'
  const clesBrutes =
    objet['cles'] !== null && typeof objet['cles'] === 'object'
      ? (objet['cles'] as Record<string, unknown>)
      : {}
  const cles: ReglagesIA['cles'] = {}
  for (const provider of ['groq', 'gemini', 'openrouter'] as const) {
    const cle = clesBrutes[provider]
    if (typeof cle === 'string' && cle.trim().length > 0) cles[provider] = cle
  }
  return {
    providerChoisi,
    cles,
    ...(typeof objet['ollamaUrl'] === 'string' ? { ollamaUrl: objet['ollamaUrl'] } : {}),
  }
}

export function sauverReglagesIA(reglages: ReglagesIA, stockage?: StockageReglages | null): void {
  const cible = stockage === undefined ? stockageParDefaut() : stockage
  if (cible === null) return
  cible.setItem(CLE_REGLAGES_IA, JSON.stringify(reglages))
}

/**
 * Providers candidats dérivés des réglages : les APIs à clé ne sont candidates QUE si le
 * joueur a saisi sa clé ; WebLLM et Ollama QUE s'ils sont explicitement choisis (pas de
 * téléchargement de 2 Go ni de sonde localhost à l'insu du joueur). Sans réglages : liste
 * vide ⇒ l'orchestrateur sert « rules » — aucun réseau possible (contrainte des tests).
 */
export function construireProvidersDepuisReglages(
  reglages: ReglagesIA,
  options?: { fetchImpl?: typeof fetch },
): ProviderIA[] {
  const providers: ProviderIA[] = []
  if (reglages.providerChoisi === 'webllm') providers.push(new ProviderWebLLM())
  if (reglages.cles.groq !== undefined) {
    providers.push(new ProviderGroq({ cleApi: reglages.cles.groq, ...options }))
  }
  if (reglages.cles.gemini !== undefined) {
    providers.push(new ProviderGemini({ cleApi: reglages.cles.gemini, ...options }))
  }
  if (reglages.cles.openrouter !== undefined) {
    providers.push(new ProviderOpenRouter({ cleApi: reglages.cles.openrouter, ...options }))
  }
  if (reglages.providerChoisi === 'ollama') {
    providers.push(
      new ProviderOllama({
        ...(reglages.ollamaUrl !== undefined ? { urlBase: reglages.ollamaUrl } : {}),
        ...options,
      }),
    )
  }
  return providers
}

/** Ordre de priorité dérivé des réglages : le provider choisi passe en tête, le reste suit
 * l'ordre de la spec — « rules » ferme toujours la marche (fallback garanti). */
export function ordreDepuisReglages(reglages: ReglagesIA): TypeProvider[] {
  return [
    reglages.providerChoisi,
    ...ORDRE_PROVIDERS_DEFAUT.filter((type) => type !== reglages.providerChoisi),
  ]
}
