// P7 — Orchestrateur de la couche IA. Sélection du provider par priorité RÉGLABLE
// (webllm → clés joueur → rules), timeout 15 s, 1 retry sur sortie invalide puis bascule
// sur le fallback rules, température plafonnée à 0,7 (garde-fous spec P7, non négociables).
// État exposé { providerActif, enFallback } pour la future jauge UI « IA active / fallback ».
// R2 : l'orchestrateur VALIDE (Zod) mais ne clampe pas — le clamp dans les bornes moteur est
// systématique dans actions.ts avant tout retour au jeu.

import type { z } from 'zod'
import type { EtatPartie } from '../engine/sim/state'
import {
  MAX_TOKENS_DEFAUT,
  TEMPERATURE_MAX,
  TIMEOUT_IA_MS,
  type ChatMsg,
  type ChatOpts,
  type ProviderIA,
  type TypeProvider,
} from './provider'
import { ProviderRules } from './providers/rules'
import { extrairePremierObjetJSON } from './json'
import type { PersonaDef } from './personas/persona'

/** Priorité par défaut de la spec : IA locale, puis APIs à clé du joueur, puis fallback. */
export const ORDRE_PROVIDERS_DEFAUT: readonly TypeProvider[] = [
  'webllm',
  'groq',
  'gemini',
  'openrouter',
  'ollama',
  'rules',
]

export interface EtatIA {
  providerActif: TypeProvider
  /** true si la dernière réponse a été servie par rules ALORS qu'un autre provider est actif. */
  enFallback: boolean
}

export interface ConfigOrchestrateur {
  /** Graine de la partie (R6) — alimente le fallback rules. */
  seed: number
  /** Providers candidats, dans n'importe quel ordre (rules est toujours garanti en dernier recours). */
  providers?: ProviderIA[]
  /** Priorité réglable — défaut ORDRE_PROVIDERS_DEFAUT. */
  ordre?: readonly TypeProvider[]
  /** Défaut TIMEOUT_IA_MS (15 s, spec P7). */
  timeoutMs?: number
}

/** Rejette après timeoutMs — le timer est toujours nettoyé (pas de fuite en tests fake timers). */
async function avecTimeout<T>(promesse: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promesse,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`IA : timeout après ${timeoutMs} ms`)), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}


export function construireMessages(
  persona: Pick<PersonaDef, 'promptSysteme' | 'formatSortie'>,
  contexte: Record<string, unknown>,
): ChatMsg[] {
  return [
    { role: 'system', content: persona.promptSysteme },
    {
      role: 'user',
      content:
        `CONTEXTE (chiffres calculés par le moteur de jeu — seule source de vérité) :\n` +
        `${JSON.stringify(contexte)}\n\n` +
        `Réponds UNIQUEMENT par un objet JSON strict au format :\n${persona.formatSortie}`,
    },
  ]
}

export class OrchestrateurIA {
  private readonly rules: ProviderRules
  private readonly candidats: ProviderIA[]
  private readonly ordre: readonly TypeProvider[]
  private readonly timeoutMs: number
  private providerActif: ProviderIA | null = null
  private enFallback = false

  constructor(config: ConfigOrchestrateur) {
    this.ordre = config.ordre ?? ORDRE_PROVIDERS_DEFAUT
    this.timeoutMs = config.timeoutMs ?? TIMEOUT_IA_MS
    const fournis = config.providers ?? []
    const rulesFourni = fournis.find((p): p is ProviderRules => p.type === 'rules')
    this.rules = rulesFourni ?? new ProviderRules({ seed: config.seed })
    this.candidats = fournis.filter((p) => p.type !== 'rules')
  }

  etat(): EtatIA {
    return {
      providerActif: this.providerActif?.type ?? 'rules',
      enFallback: this.enFallback,
    }
  }

  /** Re-sélectionne le provider (ex. après saisie d'une clé par le joueur). */
  reinitialiser(): void {
    this.providerActif = null
    this.enFallback = false
  }

  /** Premier provider disponible dans l'ordre de priorité ; rules en dernier recours garanti. */
  private async choisirProvider(): Promise<ProviderIA> {
    if (this.providerActif !== null) return this.providerActif
    for (const type of this.ordre) {
      if (type === 'rules') break
      const candidat = this.candidats.find((p) => p.type === type)
      if (candidat === undefined) continue
      try {
        if (await candidat.isAvailable()) {
          this.providerActif = candidat
          return candidat
        }
      } catch {
        // Un isAvailable qui explose vaut « indisponible » — on passe au suivant.
      }
    }
    this.providerActif = this.rules
    return this.rules
  }

  /** Complétion brute avec garde-fous (timeout, température plafonnée) — sans validation. */
  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    const provider = await this.choisirProvider()
    return avecTimeout(this.appliquerGardeFous(provider, msgs, opts), this.timeoutMs)
  }

  private appliquerGardeFous(
    provider: ProviderIA,
    msgs: ChatMsg[],
    opts?: ChatOpts,
  ): Promise<string> {
    return provider.chat(msgs, {
      json: opts?.json ?? true,
      maxTokens: opts?.maxTokens ?? MAX_TOKENS_DEFAUT,
      // Température ≤ 0,7 quoi qu'il arrive (spec P7).
      temperature: Math.min(opts?.temperature ?? TEMPERATURE_MAX, TEMPERATURE_MAX),
    })
  }

  /**
   * Interroge un persona : contexte compact → chat JSON → validation Zod stricte.
   * 1 retry sur sortie invalide, puis bascule rules (enFallback = true). Timeout → rules
   * directement. La sortie rules est elle-même validée (elle est construite pour l'être).
   */
  async demander<S extends z.ZodTypeAny, X>(
    persona: PersonaDef<S, X>,
    etat: EtatPartie,
    extra: X,
  ): Promise<z.infer<S>> {
    const contexte = persona.contexteCompact(etat, extra)
    const messages = construireMessages(persona, contexte)
    const provider = await this.choisirProvider()

    if (provider.type !== 'rules') {
      const TENTATIVES = 2 // 1 essai + 1 retry sur sortie invalide (spec P7)
      for (let tentative = 1; tentative <= TENTATIVES; tentative++) {
        let brut: string
        try {
          brut = await avecTimeout(
            this.appliquerGardeFous(provider, messages),
            this.timeoutMs,
          )
        } catch {
          break // timeout ou erreur réseau : bascule rules sans retry
        }
        try {
          const valide = persona.schema.safeParse(extrairePremierObjetJSON(brut))
          if (valide.success) {
            this.enFallback = false
            return valide.data as z.infer<S>
          }
        } catch {
          // JSON illisible : compte comme sortie invalide → retry puis bascule.
        }
      }
      this.enFallback = true
    }

    const brutRules = await this.rules.chat(messages)
    const valideRules = persona.schema.safeParse(extrairePremierObjetJSON(brutRules))
    if (!valideRules.success) {
      throw new Error(
        `IA : le fallback rules a produit une sortie invalide pour « ${persona.id} » — bug d'arbre de décision`,
      )
    }
    return valideRules.data as z.infer<S>
  }
}
