// P7 — Provider WebLLM (IA locale dans le navigateur, zéro clé, zéro serveur).
// RÈGLE DE BUNDLE : @mlc-ai/web-llm n'est importé QUE dynamiquement (await import(...)) —
// Vite le code-splitte dans un chunk séparé, jamais dans le bundle principal (~2 Go de poids
// modèle téléchargés une seule fois, cache IndexedDB géré par la lib elle-même).
// Les imports « import type » sont effacés à la compilation : ils n'entrent pas dans le bundle.

import type { InitProgressReport, MLCEngineInterface } from '@mlc-ai/web-llm'
import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'

// CHOIX DU MODÈLE (catalogue MLC courant, instruct ≤ 4B, correct en français) :
// Ministral 3B Instruct (Mistral AI) — modèle d'un éditeur français, nettement au-dessus de
// Llama-3.2-3B et Qwen2.5-3B en qualité de français ; bonne discipline JSON en instruct ;
// quantisation q4f16_1 ≈ 2 Go téléchargés one-shot (barre de progression via onProgression).
export const MODELE_WEBLLM_DEFAUT = 'Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC'

export interface ProgressionWebLLM {
  /** Fraction 0-1 du téléchargement/chargement du modèle. */
  pct: number
  texte: string
}

export interface ConfigWebLLM {
  modele?: string
  /** Progression du téléchargement du modèle (à brancher sur la future jauge UI). */
  onProgression?: (progression: ProgressionWebLLM) => void
}

export class ProviderWebLLM implements ProviderIA {
  readonly type = 'webllm' as const
  private readonly modele: string
  private readonly onProgression: ((progression: ProgressionWebLLM) => void) | undefined
  private moteur: MLCEngineInterface | null = null

  constructor(config: ConfigWebLLM = {}) {
    this.modele = config.modele ?? MODELE_WEBLLM_DEFAUT
    this.onProgression = config.onProgression
  }

  /** Disponible si WebGPU est présent (navigator.gpu) — spec P7. */
  async isAvailable(): Promise<boolean> {
    return (
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { gpu?: unknown }).gpu !== undefined
    )
  }

  private async obtenirMoteur(): Promise<MLCEngineInterface> {
    if (this.moteur !== null) return this.moteur
    // IMPORT DYNAMIQUE UNIQUEMENT — ne jamais transformer en import statique (code-split).
    const { CreateMLCEngine } = await import('@mlc-ai/web-llm')
    this.moteur = await CreateMLCEngine(this.modele, {
      initProgressCallback: (rapport: InitProgressReport) => {
        this.onProgression?.({ pct: rapport.progress, texte: rapport.text })
      },
    })
    return this.moteur
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    const moteur = await this.obtenirMoteur()
    const reponse = await moteur.chat.completions.create({
      // Nos rôles (system/user/assistant) sont un sous-ensemble des rôles web-llm.
      messages: msgs.map((m) => ({ role: m.role, content: m.content })) as Parameters<
        MLCEngineInterface['chat']['completions']['create']
      >[0]['messages'],
      max_tokens: opts?.maxTokens,
      temperature: opts?.temperature,
      ...(opts?.json === true ? { response_format: { type: 'json_object' as const } } : {}),
    })
    const texte = 'choices' in reponse ? reponse.choices[0]?.message.content : null
    if (typeof texte !== 'string' || texte.length === 0) {
      throw new Error('WebLLM : réponse sans contenu')
    }
    return texte
  }
}
