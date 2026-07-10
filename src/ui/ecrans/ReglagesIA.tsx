// Réglages IA (P7) — la modale du guichet des conseillers : choix du provider, saisie des
// clés API (localStorage UNIQUEMENT — règle R4 : jamais dans l'état de partie, jamais dans
// une sauvegarde, jamais dans un export), test de disponibilité et préchargement WebLLM avec
// barre de progression (callback onProgression du provider). Sans réglages, le jeu tourne en
// « règles » : hors-ligne, zéro réseau — et il reste excellent comme ça.

import { useState } from 'react'
import type { ProviderIA, TypeProvider } from '../../ai/provider'
import {
  chargerReglagesIA,
  sauverReglagesIA,
  type ProviderACle,
  type ReglagesIA as ReglagesIAType,
} from '../../ai/reglages'
import { ProviderGroq } from '../../ai/providers/groq'
import { ProviderGemini } from '../../ai/providers/gemini'
import { ProviderOpenRouter } from '../../ai/providers/openrouter'
import { ProviderOllama } from '../../ai/providers/ollama'
import { ProviderWebLLM, type ProgressionWebLLM } from '../../ai/providers/webllm'
import { Bouton } from '../composants/Bouton'

export interface ReglagesIAProps {
  onFermer: () => void
}

/** Fiches de présentation des providers proposés — ordre d'affichage stable. */
const FICHES_PROVIDERS: { type: TypeProvider; nom: string; description: string }[] = [
  {
    type: 'rules',
    nom: 'Hors-ligne (règles)',
    description:
      'Le mode par défaut : réponses par formulaire administratif, zéro réseau, zéro clé. Fonctionne toujours.',
  },
  {
    type: 'webllm',
    nom: 'WebLLM — IA locale dans le navigateur',
    description:
      'Modèle téléchargé une seule fois (~2 Go) puis exécuté sur votre machine (WebGPU requis). Aucune donnée ne sort de votre appareil.',
  },
  { type: 'groq', nom: 'Groq (clé API personnelle)', description: 'API distante — votre clé, votre compte.' },
  { type: 'gemini', nom: 'Gemini (clé API personnelle)', description: 'API distante — votre clé, votre compte.' },
  {
    type: 'openrouter',
    nom: 'OpenRouter (clé API personnelle)',
    description: 'API distante — modèles :free disponibles avec votre clé.',
  },
  {
    type: 'ollama',
    nom: 'Ollama (démon local)',
    description: 'Votre propre serveur Ollama, sur votre machine ou votre réseau.',
  },
]

const CLES_SAISISSABLES: { provider: ProviderACle; libelle: string }[] = [
  { provider: 'groq', libelle: 'Clé API Groq' },
  { provider: 'gemini', libelle: 'Clé API Gemini' },
  { provider: 'openrouter', libelle: 'Clé API OpenRouter' },
]

/** Construit le provider correspondant au choix courant — pour le test de disponibilité. */
function providerPourTest(
  reglages: ReglagesIAType,
  onProgression: (progression: ProgressionWebLLM) => void,
): ProviderIA | null {
  switch (reglages.providerChoisi) {
    case 'webllm':
      return new ProviderWebLLM({ onProgression })
    case 'groq':
      return reglages.cles.groq !== undefined ? new ProviderGroq({ cleApi: reglages.cles.groq }) : null
    case 'gemini':
      return reglages.cles.gemini !== undefined
        ? new ProviderGemini({ cleApi: reglages.cles.gemini })
        : null
    case 'openrouter':
      return reglages.cles.openrouter !== undefined
        ? new ProviderOpenRouter({ cleApi: reglages.cles.openrouter })
        : null
    case 'ollama':
      return new ProviderOllama(
        reglages.ollamaUrl !== undefined ? { urlBase: reglages.ollamaUrl } : {},
      )
    case 'rules':
      return null
  }
}

const CHAMP = 'w-full border-2 border-texte bg-carte px-2 py-1.5 font-corps text-sm text-texte'

export function ReglagesIA({ onFermer }: ReglagesIAProps) {
  const [reglages, setReglages] = useState<ReglagesIAType>(() => chargerReglagesIA())
  const [verdictTest, setVerdictTest] = useState<string | null>(null)
  const [testEnCours, setTestEnCours] = useState(false)
  const [progression, setProgression] = useState<ProgressionWebLLM | null>(null)
  const [enregistre, setEnregistre] = useState(false)

  function changerCle(provider: ProviderACle, valeur: string): void {
    setReglages((r) => {
      const cles = { ...r.cles }
      if (valeur.trim().length > 0) cles[provider] = valeur
      else delete cles[provider]
      return { ...r, cles }
    })
    setEnregistre(false)
  }

  async function tester(): Promise<void> {
    setVerdictTest(null)
    if (reglages.providerChoisi === 'rules') {
      setVerdictTest('Disponible — l’administration répond toujours, c’est sa force.')
      return
    }
    const provider = providerPourTest(reglages, setProgression)
    if (provider === null) {
      setVerdictTest('Indisponible — saisissez d’abord la clé API correspondante.')
      return
    }
    setTestEnCours(true)
    try {
      const disponible = await provider.isAvailable()
      setVerdictTest(
        disponible
          ? 'Disponible — le conseiller prend votre appel.'
          : 'Indisponible — le conseiller est en congé, l’administration répondra par formulaire.',
      )
    } catch {
      setVerdictTest(
        'Indisponible — le conseiller est en congé, l’administration répondra par formulaire.',
      )
    } finally {
      setTestEnCours(false)
    }
  }

  async function prechargerWebLLM(): Promise<void> {
    // Le téléchargement (~2 Go, une seule fois, cache navigateur) ne démarre JAMAIS à l'insu
    // du joueur : uniquement sur ce clic explicite. La progression vient du provider.
    const provider = new ProviderWebLLM({ onProgression: setProgression })
    setTestEnCours(true)
    setProgression({ pct: 0, texte: 'Préparation du téléchargement…' })
    try {
      await provider.chat([{ role: 'user', content: 'Répondez {"ok":true}' }], { maxTokens: 8 })
      setVerdictTest('Modèle prêt — l’IA locale répondra sans réseau.')
    } catch {
      setVerdictTest('Préchargement impossible (WebGPU absent ou téléchargement interrompu).')
    } finally {
      setTestEnCours(false)
    }
  }

  function enregistrer(): void {
    sauverReglagesIA(reglages)
    setEnregistre(true)
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-reglages-ia"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onFermer()
        }}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <p className="libelle-cerfa text-xs opacity-75">
              Formulaire n° 2026-IA-01 — déclaration de conseiller
            </p>
            <h2 id="titre-reglages-ia" className="font-display text-xl font-bold">
              Réglages de l'IA
            </h2>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer les réglages de l'IA"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        <fieldset className="mb-4">
          <legend className="libelle-cerfa mb-2 text-sm font-semibold">
            Qui met en voix vos interlocuteurs ?
          </legend>
          <div className="flex flex-col gap-2">
            {FICHES_PROVIDERS.map((fiche) => (
              <label
                key={fiche.type}
                className={`flex cursor-pointer items-start gap-2 border p-2 text-sm ${
                  reglages.providerChoisi === fiche.type
                    ? 'border-marianne bg-marianne/10'
                    : 'border-trait bg-carte'
                }`}
              >
                <input
                  type="radio"
                  name="provider-ia"
                  value={fiche.type}
                  checked={reglages.providerChoisi === fiche.type}
                  onChange={() => {
                    setReglages((r) => ({ ...r, providerChoisi: fiche.type }))
                    setVerdictTest(null)
                    setEnregistre(false)
                  }}
                  className="mt-0.5 accent-[#000091]"
                />
                <span>
                  <span className="font-semibold">{fiche.nom}</span>
                  <span className="block text-xs opacity-75">{fiche.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mb-4 border-t border-dashed border-trait pt-3">
          <legend className="libelle-cerfa float-left mb-2 text-sm font-semibold">
            Clés API personnelles
          </legend>
          <div className="clear-left flex flex-col gap-2">
            <p className="border-l-4 border-surligneur bg-surligneur/10 px-3 py-2 text-xs leading-relaxed">
              Vos clés sont stockées sur votre appareil uniquement (localStorage de ce
              navigateur). Elles ne figurent jamais dans une partie, une sauvegarde ou un
              export — l'administration n'archive pas ce qui ne la regarde pas.
            </p>
            {CLES_SAISISSABLES.map(({ provider, libelle }) => (
              <div key={provider}>
                <label htmlFor={`cle-${provider}`} className="text-xs opacity-85">
                  {libelle}
                </label>
                <input
                  id={`cle-${provider}`}
                  type="password"
                  autoComplete="off"
                  value={reglages.cles[provider] ?? ''}
                  onChange={(e) => changerCle(provider, e.target.value)}
                  className={CHAMP}
                />
              </div>
            ))}
            {reglages.providerChoisi === 'ollama' && (
              <div>
                <label htmlFor="ollama-url" className="text-xs opacity-85">
                  URL du démon Ollama (laisser vide pour la valeur par défaut)
                </label>
                <input
                  id="ollama-url"
                  type="text"
                  value={reglages.ollamaUrl ?? ''}
                  onChange={(e) => {
                    const valeur = e.target.value.trim()
                    setReglages(({ ollamaUrl: _retire, ...reste }) =>
                      valeur.length > 0 ? { ...reste, ollamaUrl: valeur } : reste,
                    )
                    setEnregistre(false)
                  }}
                  className={CHAMP}
                />
              </div>
            )}
          </div>
        </fieldset>

        <div className="mb-4 flex flex-col gap-2 border-t border-dashed border-trait pt-3">
          <div className="flex flex-wrap gap-2">
            <Bouton
              variante="secondaire"
              onClick={() => void tester()}
              disabled={testEnCours}
              aria-busy={testEnCours}
              className="text-sm"
            >
              Tester la disponibilité
            </Bouton>
            {reglages.providerChoisi === 'webllm' && (
              <Bouton
                variante="secondaire"
                onClick={() => void prechargerWebLLM()}
                disabled={testEnCours}
                className="text-sm"
              >
                Précharger le modèle (~2 Go)
              </Bouton>
            )}
          </div>
          {progression !== null && (
            <div>
              <div
                role="progressbar"
                aria-label="Téléchargement du modèle WebLLM"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progression.pct * 100)}
                className="h-3 w-full border border-texte bg-carte"
              >
                <div
                  className="h-full bg-marianne"
                  style={{ width: `${Math.round(progression.pct * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-xs opacity-75">{progression.texte}</p>
            </div>
          )}
          {verdictTest !== null && (
            <p role="status" className="text-sm">
              {verdictTest}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-dashed border-trait pt-3 sm:flex-row sm:items-center sm:justify-end">
          {enregistre && (
            <span role="status" className="text-sm text-valide">
              Réglages consignés — applicables à la prochaine conversation.
            </span>
          )}
          <Bouton variante="primaire" onClick={enregistrer} className="text-sm">
            Enregistrer les réglages
          </Bouton>
        </div>
      </div>
    </div>
  )
}
