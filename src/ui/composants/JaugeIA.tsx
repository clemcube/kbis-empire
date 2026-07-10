// Jauge IA (P7) — indicateur discret du provider qui met en voix les personas : jamais
// bloquant, jamais un chiffre. Composant PUR : il affiche l'état { providerActif, enFallback }
// exposé par le store (orchestrateur), sans rien décider — l'IA raconte, le moteur calcule (R2).

import type { TypeProvider } from '../../ai/provider'

export interface JaugeIAProps {
  providerActif: TypeProvider
  /** true : la dernière réponse a été servie par les règles alors qu'un provider était choisi. */
  enFallback: boolean
  className?: string
}

/** Libellés d'affichage des providers — pure présentation. */
const LIBELLES_PROVIDERS: Record<TypeProvider, string> = {
  webllm: 'WebLLM (IA locale)',
  groq: 'Groq',
  gemini: 'Gemini',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
  rules: 'hors-ligne (règles)',
}

export function JaugeIA({ providerActif, enFallback, className = '' }: JaugeIAProps) {
  const horsLigne = providerActif === 'rules'
  return (
    <p className={`text-xs opacity-70 ${className}`.trim()} data-testid="jauge-ia">
      <span className="libelle-cerfa font-semibold">IA : </span>
      <span className="chiffres">{LIBELLES_PROVIDERS[providerActif]}</span>
      {(horsLigne || enFallback) && (
        <span>
          {' '}
          — le conseiller est en congé, l'administration répond par formulaire.
        </span>
      )}
    </p>
  )
}
