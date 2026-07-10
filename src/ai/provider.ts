// P7 — Contrat des providers IA (spec exacte). La couche IA RACONTE, le moteur CALCULE (R2) :
// aucun provider ne produit de montant légal — leurs sorties sont validées (Zod) puis clampées
// dans des bornes calculées par le moteur avant tout retour (src/ai/actions.ts).
// Aucune clé d'API n'est jamais écrite ici ni ailleurs dans le code (R4) : elles arrivent en
// paramètre de construction (le stockage localStorage viendra avec l'UI).

export type TypeProvider = 'webllm' | 'groq' | 'gemini' | 'openrouter' | 'ollama' | 'rules'

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOpts {
  /** Exiger une sortie JSON (response_format json_object ou équivalent du provider). */
  json?: boolean
  maxTokens?: number
  /** Température demandée — l'orchestrateur la plafonne à TEMPERATURE_MAX (0,7). */
  temperature?: number
}

export interface ProviderIA {
  readonly type: TypeProvider
  /** Le provider peut-il répondre ici et maintenant (WebGPU présent, clé fournie, démon local…) ? */
  isAvailable(): Promise<boolean>
  /** Une complétion de chat brute (texte) — le parsing/validation JSON relève de l'orchestrateur. */
  chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string>
}

// Garde-fous de la spec P7 (design, pas des valeurs légales).
export const TEMPERATURE_MAX = 0.7
export const TIMEOUT_IA_MS = 15_000
export const MAX_TOKENS_DEFAUT = 400
