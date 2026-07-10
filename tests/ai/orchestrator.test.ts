// P7 — Orchestrateur : priorité réglable, timeout 15 s simulé (fake timers), 1 retry sur
// sortie invalide puis bascule rules, température plafonnée à 0,7, état { providerActif,
// enFallback }. ZÉRO réseau : uniquement des providers factices.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { OrchestrateurIA } from '../../src/ai/orchestrator'
import { TIMEOUT_IA_MS } from '../../src/ai/provider'
import { personaDelegueSyndical, type ExtraDelegueSyndical } from '../../src/ai/personas/delegueSyndical'
import { ProviderFactice, SORTIES_VALIDES, etatDeTest } from './aidesTests'

const EXTRA_NAO: ExtraDelegueSyndical = {
  bornes: { augmentationMin: 0.012, augmentationMax: 0.035, primeMax: 900 },
}
const SORTIE_NAO_VALIDE = JSON.stringify(SORTIES_VALIDES['delegue-syndical'])

afterEach(() => {
  vi.useRealTimers()
})

describe('orchestrateur — sélection par priorité', () => {
  it('webllm indisponible → première API à clé disponible', async () => {
    const webllm = new ProviderFactice('webllm', { disponible: false })
    const groq = new ProviderFactice('groq', { reponses: [SORTIE_NAO_VALIDE] })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [webllm, groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat()).toEqual({ providerActif: 'groq', enFallback: false })
    expect(groq.appels).toHaveLength(1)
  })

  it('aucun provider fourni → rules, sans marquer le fallback (mode assumé)', async () => {
    const orchestrateur = new OrchestrateurIA({ seed: 1 })
    const sortie = await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(personaDelegueSyndical.schema.safeParse(sortie).success).toBe(true)
    expect(orchestrateur.etat()).toEqual({ providerActif: 'rules', enFallback: false })
  })

  it('ordre réglable : la priorité fournie est respectée', async () => {
    const groq = new ProviderFactice('groq', { reponses: [SORTIE_NAO_VALIDE] })
    const ollama = new ProviderFactice('ollama', { reponses: [SORTIE_NAO_VALIDE] })
    const orchestrateur = new OrchestrateurIA({
      seed: 1,
      providers: [groq, ollama],
      ordre: ['ollama', 'groq', 'rules'],
    })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().providerActif).toBe('ollama')
    expect(groq.appels).toHaveLength(0)
  })

  it('un isAvailable qui explose vaut indisponible : on passe au suivant', async () => {
    const casse = new ProviderFactice('webllm')
    casse.isAvailable = async () => {
      throw new Error('WebGPU en vrac')
    }
    const groq = new ProviderFactice('groq', { reponses: [SORTIE_NAO_VALIDE] })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [casse, groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().providerActif).toBe('groq')
  })

  it('reinitialiser() relance la sélection (ex. après saisie d’une clé)', async () => {
    const groq = new ProviderFactice('groq', { disponible: false })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().providerActif).toBe('rules')
    groq.disponible = true
    groq.reponses.push(SORTIE_NAO_VALIDE)
    orchestrateur.reinitialiser()
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().providerActif).toBe('groq')
  })
})

describe('orchestrateur — retry et bascule rules', () => {
  it('sortie invalide puis valide : 1 retry, pas de fallback', async () => {
    const groq = new ProviderFactice('groq', {
      reponses: ['{"nimporte": "quoi"}', SORTIE_NAO_VALIDE],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    const sortie = await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(groq.appels).toHaveLength(2)
    expect(sortie.augmentation).toBe(0.03)
    expect(orchestrateur.etat().enFallback).toBe(false)
  })

  it('deux sorties invalides : bascule rules, enFallback = true, sortie toujours valide', async () => {
    const groq = new ProviderFactice('groq', {
      reponses: ['pas du JSON du tout', '{"replique": 42}'],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    const sortie = await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(groq.appels).toHaveLength(2)
    expect(personaDelegueSyndical.schema.safeParse(sortie).success).toBe(true)
    expect(orchestrateur.etat()).toEqual({ providerActif: 'groq', enFallback: true })
  })

  it('erreur réseau du provider : bascule rules immédiate (pas de retry réseau)', async () => {
    const groq = new ProviderFactice('groq') // file vide → chat() lève
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    const sortie = await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(groq.appels).toHaveLength(1)
    expect(personaDelegueSyndical.schema.safeParse(sortie).success).toBe(true)
    expect(orchestrateur.etat().enFallback).toBe(true)
  })

  it('après un fallback, une réponse valide remet enFallback à false', async () => {
    const groq = new ProviderFactice('groq', {
      reponses: ['invalide', 'invalide encore', SORTIE_NAO_VALIDE],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().enFallback).toBe(true)
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(orchestrateur.etat().enFallback).toBe(false)
  })
})

describe('orchestrateur — timeout 15 s', () => {
  it('un provider muet est abandonné au timeout et rules répond', async () => {
    vi.useFakeTimers()
    const muet = new ProviderFactice('groq')
    muet.bloque = true
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [muet] })
    const promesse = orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    await vi.advanceTimersByTimeAsync(TIMEOUT_IA_MS)
    const sortie = await promesse
    expect(personaDelegueSyndical.schema.safeParse(sortie).success).toBe(true)
    expect(orchestrateur.etat().enFallback).toBe(true)
    expect(muet.appels).toHaveLength(1) // pas de retry après timeout
  })

  it('le timeout est réglable', async () => {
    vi.useFakeTimers()
    const muet = new ProviderFactice('groq')
    muet.bloque = true
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [muet], timeoutMs: 500 })
    const promesse = orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    await vi.advanceTimersByTimeAsync(500)
    await expect(promesse).resolves.toBeDefined()
  })
})

describe('orchestrateur — garde-fous de génération', () => {
  it('température plafonnée à 0,7 et JSON exigé par défaut', async () => {
    const groq = new ProviderFactice('groq', { reponses: [SORTIE_NAO_VALIDE, SORTIE_NAO_VALIDE] })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    expect(groq.appels[0]?.opts?.temperature).toBeLessThanOrEqual(0.7)
    expect(groq.appels[0]?.opts?.json).toBe(true)
    // Même une demande explicite à 1,5 est plafonnée (chat brut).
    await orchestrateur.chat([{ role: 'user', content: 'test' }], { temperature: 1.5 })
    expect(groq.appels[1]?.opts?.temperature).toBe(0.7)
  })

  it('les messages envoyés contiennent le prompt persona et le contexte compact', async () => {
    const groq = new ProviderFactice('groq', { reponses: [SORTIE_NAO_VALIDE] })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [groq] })
    await orchestrateur.demander(personaDelegueSyndical, etatDeTest(), EXTRA_NAO)
    const messages = groq.appels[0]?.msgs ?? []
    expect(messages[0]?.role).toBe('system')
    expect(messages[0]?.content).toContain('[[persona:delegue-syndical]]')
    expect(messages[1]?.content).toContain('CONTEXTE')
    expect(messages[1]?.content).toContain('"augmentationMin":0.012')
  })
})
