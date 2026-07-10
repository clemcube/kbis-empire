// P7 — Provider Ollama (démon local, http://localhost:11434, aucune clé nécessaire).
// isAvailable sonde /api/tags ; fetchImpl injectable pour des tests SANS réseau.

import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'

export const URL_OLLAMA_DEFAUT = 'http://localhost:11434'
// Modèle local par défaut (léger, correct en français) — réglable par configuration (design).
export const MODELE_OLLAMA_DEFAUT = 'llama3.2'

export interface ConfigOllama {
  urlBase?: string
  modele?: string
  fetchImpl?: typeof fetch
}

interface ReponseOllama {
  message?: { content?: unknown }
}

export class ProviderOllama implements ProviderIA {
  readonly type = 'ollama' as const
  private readonly urlBase: string
  private readonly modele: string
  private readonly fetchImpl: typeof fetch

  constructor(config: ConfigOllama = {}) {
    this.urlBase = config.urlBase ?? URL_OLLAMA_DEFAUT
    this.modele = config.modele ?? MODELE_OLLAMA_DEFAUT
    this.fetchImpl = config.fetchImpl ?? fetch
  }

  async isAvailable(): Promise<boolean> {
    try {
      const reponse = await this.fetchImpl(`${this.urlBase}/api/tags`)
      return reponse.ok
    } catch {
      return false
    }
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    const reponse = await this.fetchImpl(`${this.urlBase}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: this.modele,
        messages: msgs,
        stream: false,
        ...(opts?.json === true ? { format: 'json' } : {}),
        options: {
          ...(opts?.temperature !== undefined ? { temperature: opts.temperature } : {}),
          ...(opts?.maxTokens !== undefined ? { num_predict: opts.maxTokens } : {}),
        },
      }),
    })
    if (!reponse.ok) throw new Error(`Ollama : HTTP ${reponse.status}`)
    const corps = (await reponse.json()) as ReponseOllama
    const texte = corps.message?.content
    if (typeof texte !== 'string' || texte.length === 0) {
      throw new Error('Ollama : réponse sans contenu')
    }
    return texte
  }
}
