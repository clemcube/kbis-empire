// P7 — Provider OpenRouter, restreint aux modèles « :free » (spec P7 : APIs gratuites
// uniquement). Clé perso du joueur en paramètre — jamais en dur (R4).

import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'
import { chatFormatOpenAI } from './openaiCompat'

const URL_OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions'
// Modèle gratuit par défaut, correct en français — réglable, mais TOUJOURS suffixé « :free ».
export const MODELE_OPENROUTER_DEFAUT = 'meta-llama/llama-3.3-70b-instruct:free'

export interface ConfigOpenRouter {
  cleApi: string
  /** Doit être un modèle « :free » — sinon rejeté à la construction (jeu 100 % gratuit). */
  modele?: string
  fetchImpl?: typeof fetch
}

export class ProviderOpenRouter implements ProviderIA {
  readonly type = 'openrouter' as const
  private readonly cleApi: string
  private readonly modele: string
  private readonly fetchImpl: typeof fetch

  constructor(config: ConfigOpenRouter) {
    const modele = config.modele ?? MODELE_OPENROUTER_DEFAUT
    if (!modele.endsWith(':free')) {
      throw new Error(`OpenRouter : seuls les modèles « :free » sont admis (reçu « ${modele} »)`)
    }
    this.cleApi = config.cleApi
    this.modele = modele
    this.fetchImpl = config.fetchImpl ?? fetch
  }

  async isAvailable(): Promise<boolean> {
    return this.cleApi.trim().length > 0
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    return chatFormatOpenAI({
      url: URL_OPENROUTER,
      entetes: {
        authorization: `Bearer ${this.cleApi}`,
        // En-têtes d'attribution recommandés par OpenRouter (constantes publiques, pas des secrets).
        'x-title': 'KBIS EMPIRE',
      },
      modele: this.modele,
      msgs,
      opts,
      fetchImpl: this.fetchImpl,
      nomProvider: 'OpenRouter',
    })
  }
}
