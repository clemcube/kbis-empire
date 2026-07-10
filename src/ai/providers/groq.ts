// P7 — Provider Groq (API gratuite, clé perso du joueur — jamais en dur, R4).
// La clé arrive en paramètre de construction ; son stockage (localStorage) viendra avec l'UI.

import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'
import { chatFormatOpenAI } from './openaiCompat'

const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions'
// Modèle du tier gratuit Groq, bon en français — réglable par configuration (design).
export const MODELE_GROQ_DEFAUT = 'llama-3.3-70b-versatile'

export interface ConfigGroq {
  cleApi: string
  modele?: string
  /** Injectable pour les tests (zéro réseau). */
  fetchImpl?: typeof fetch
}

export class ProviderGroq implements ProviderIA {
  readonly type = 'groq' as const
  private readonly cleApi: string
  private readonly modele: string
  private readonly fetchImpl: typeof fetch

  constructor(config: ConfigGroq) {
    this.cleApi = config.cleApi
    this.modele = config.modele ?? MODELE_GROQ_DEFAUT
    this.fetchImpl = config.fetchImpl ?? fetch
  }

  async isAvailable(): Promise<boolean> {
    return this.cleApi.trim().length > 0
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    return chatFormatOpenAI({
      url: URL_GROQ,
      entetes: { authorization: `Bearer ${this.cleApi}` },
      modele: this.modele,
      msgs,
      opts,
      fetchImpl: this.fetchImpl,
      nomProvider: 'Groq',
    })
  }
}
