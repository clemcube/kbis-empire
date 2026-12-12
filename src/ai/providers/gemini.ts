// P7 — Provider Google AI Studio (Gemini, tier gratuit). Clé perso du joueur en paramètre —
// jamais en dur (R4). Format natif generateContent (systemInstruction + contents).

import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'

const URL_BASE_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models'
// Modèle du tier gratuit AI Studio, bon en français — réglable par configuration (design).
export const MODELE_GEMINI_DEFAUT = 'gemini-3.6-flash'

export interface ConfigGemini {
  cleApi: string
  modele?: string
  fetchImpl?: typeof fetch
}

interface ReponseGemini {
  candidates?: { content?: { parts?: { text?: unknown }[] } }[]
}

export class ProviderGemini implements ProviderIA {
  readonly type = 'gemini' as const
  private readonly cleApi: string
  private readonly modele: string
  private readonly fetchImpl: typeof fetch

  constructor(config: ConfigGemini) {
    this.cleApi = config.cleApi
    this.modele = config.modele ?? MODELE_GEMINI_DEFAUT
    this.fetchImpl = config.fetchImpl ?? fetch
  }

  async isAvailable(): Promise<boolean> {
    return this.cleApi.trim().length > 0
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    const systeme = msgs
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n')
    const contents = msgs
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }))
    const reponse = await this.fetchImpl(`${URL_BASE_GEMINI}/${this.modele}:generateContent`, {
      method: 'POST',
      // La clé passe par un en-tête, pas par l'URL (pas de fuite dans les logs de requêtes).
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.cleApi },
      body: JSON.stringify({
        ...(systeme.length > 0 ? { systemInstruction: { parts: [{ text: systeme }] } } : {}),
        contents,
        generationConfig: {
          ...(opts?.maxTokens !== undefined ? { maxOutputTokens: opts.maxTokens } : {}),
          ...(opts?.temperature !== undefined ? { temperature: opts.temperature } : {}),
          ...(opts?.json === true ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    })
    if (!reponse.ok) throw new Error(`Gemini : HTTP ${reponse.status}`)
    const corps = (await reponse.json()) as ReponseGemini
    const texte = corps.candidates?.[0]?.content?.parts?.[0]?.text
    if (typeof texte !== 'string' || texte.length === 0) {
      throw new Error('Gemini : réponse sans contenu')
    }
    return texte
  }
}
