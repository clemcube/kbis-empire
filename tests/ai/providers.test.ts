// P7 — Adaptateurs API : requêtes bien formées et réponses parsées, avec un fetch factice
// injecté (ZÉRO réseau). La clé n'apparaît que là où le joueur l'a mise (paramètre).

import { describe, expect, it, vi } from 'vitest'
import { ProviderGroq, MODELE_GROQ_DEFAUT } from '../../src/ai/providers/groq'
import { ProviderGemini } from '../../src/ai/providers/gemini'
import { ProviderOpenRouter, MODELE_OPENROUTER_DEFAUT } from '../../src/ai/providers/openrouter'
import { ProviderOllama } from '../../src/ai/providers/ollama'
import { ProviderWebLLM } from '../../src/ai/providers/webllm'
import type { ChatMsg } from '../../src/ai/provider'
import { reponseFetch } from './aidesTests'

const MESSAGES: ChatMsg[] = [
  { role: 'system', content: 'Tu es un test.' },
  { role: 'user', content: 'Réponds.' },
]

describe('groq', () => {
  it('requête OpenAI bien formée (URL, Bearer, modèle, json), réponse parsée', async () => {
    const fetchFactice = vi.fn(async () =>
      reponseFetch({ choices: [{ message: { content: '{"ok":true}' } }] }),
    )
    const provider = new ProviderGroq({ cleApi: 'cle-du-joueur', fetchImpl: fetchFactice })
    const texte = await provider.chat(MESSAGES, { json: true, maxTokens: 200, temperature: 0.5 })
    expect(texte).toBe('{"ok":true}')
    const [url, init] = fetchFactice.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions')
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer cle-du-joueur')
    const corps = JSON.parse(init.body as string) as Record<string, unknown>
    expect(corps['model']).toBe(MODELE_GROQ_DEFAUT)
    expect(corps['response_format']).toEqual({ type: 'json_object' })
    expect(corps['max_tokens']).toBe(200)
    expect(corps['temperature']).toBe(0.5)
  })

  it('isAvailable : clé vide → false, clé fournie → true (sans réseau)', async () => {
    const fetchFactice = vi.fn()
    expect(await new ProviderGroq({ cleApi: '  ', fetchImpl: fetchFactice }).isAvailable()).toBe(false)
    expect(await new ProviderGroq({ cleApi: 'x', fetchImpl: fetchFactice }).isAvailable()).toBe(true)
    expect(fetchFactice).not.toHaveBeenCalled()
  })

  it('HTTP non-ok ou réponse vide → erreur', async () => {
    const erreur = new ProviderGroq({
      cleApi: 'x',
      fetchImpl: vi.fn(async () => reponseFetch({}, false, 429)),
    })
    await expect(erreur.chat(MESSAGES)).rejects.toThrow('HTTP 429')
    const vide = new ProviderGroq({
      cleApi: 'x',
      fetchImpl: vi.fn(async () => reponseFetch({ choices: [] })),
    })
    await expect(vide.chat(MESSAGES)).rejects.toThrow('sans contenu')
  })
})

describe('openrouter', () => {
  it('refuse tout modèle non « :free » à la construction (jeu 100 % gratuit)', () => {
    expect(
      () => new ProviderOpenRouter({ cleApi: 'x', modele: 'openai/gpt-4o' }),
    ).toThrow(':free')
    expect(MODELE_OPENROUTER_DEFAUT.endsWith(':free')).toBe(true)
  })

  it('requête vers openrouter.ai avec Bearer et modèle :free', async () => {
    const fetchFactice = vi.fn(async () =>
      reponseFetch({ choices: [{ message: { content: 'ok' } }] }),
    )
    const provider = new ProviderOpenRouter({ cleApi: 'cle-or', fetchImpl: fetchFactice })
    await provider.chat(MESSAGES)
    const [url, init] = fetchFactice.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer cle-or')
    expect((JSON.parse(init.body as string) as { model: string }).model).toBe(
      MODELE_OPENROUTER_DEFAUT,
    )
  })
})

describe('gemini', () => {
  it('format generateContent : systemInstruction, rôles mappés, clé en en-tête, JSON exigé', async () => {
    const fetchFactice = vi.fn(async () =>
      reponseFetch({ candidates: [{ content: { parts: [{ text: '{"ok":1}' }] } }] }),
    )
    const provider = new ProviderGemini({ cleApi: 'cle-gemini', fetchImpl: fetchFactice })
    const texte = await provider.chat(
      [...MESSAGES, { role: 'assistant', content: 'Déjà répondu.' }],
      { json: true, maxTokens: 100 },
    )
    expect(texte).toBe('{"ok":1}')
    const [url, init] = fetchFactice.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('generativelanguage.googleapis.com')
    expect(url).toContain(':generateContent')
    expect(url).not.toContain('cle-gemini') // la clé ne fuit pas dans l'URL
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('cle-gemini')
    const corps = JSON.parse(init.body as string) as {
      systemInstruction: { parts: { text: string }[] }
      contents: { role: string }[]
      generationConfig: Record<string, unknown>
    }
    expect(corps.systemInstruction.parts[0]?.text).toBe('Tu es un test.')
    expect(corps.contents.map((c) => c.role)).toEqual(['user', 'model'])
    expect(corps.generationConfig['responseMimeType']).toBe('application/json')
    expect(corps.generationConfig['maxOutputTokens']).toBe(100)
  })
})

describe('ollama', () => {
  it('isAvailable sonde /api/tags : ok → true, échec réseau → false', async () => {
    const dispo = new ProviderOllama({ fetchImpl: vi.fn(async () => reponseFetch({})) })
    expect(await dispo.isAvailable()).toBe(true)
    const mort = new ProviderOllama({
      fetchImpl: vi.fn(async () => {
        throw new Error('ECONNREFUSED')
      }),
    })
    expect(await mort.isAvailable()).toBe(false)
  })

  it('chat natif /api/chat : stream désactivé, format json, options mappées', async () => {
    const fetchFactice = vi.fn(async () => reponseFetch({ message: { content: 'réponse' } }))
    const provider = new ProviderOllama({ fetchImpl: fetchFactice })
    const texte = await provider.chat(MESSAGES, { json: true, temperature: 0.3, maxTokens: 64 })
    expect(texte).toBe('réponse')
    const [url, init] = fetchFactice.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://localhost:11434/api/chat')
    const corps = JSON.parse(init.body as string) as Record<string, unknown>
    expect(corps['stream']).toBe(false)
    expect(corps['format']).toBe('json')
    expect(corps['options']).toEqual({ temperature: 0.3, num_predict: 64 })
  })
})

describe('webllm', () => {
  it('isAvailable = WebGPU présent : false sans navigator.gpu (environnement de test)', async () => {
    const provider = new ProviderWebLLM()
    expect(await provider.isAvailable()).toBe(false)
  })
})
