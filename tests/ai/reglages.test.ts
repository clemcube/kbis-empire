// @vitest-environment jsdom
// P7 — Réglages IA : provider choisi + clés API dans localStorage UNIQUEMENT (R4).
// Le test cardinal : une clé saisie par le joueur n'apparaît JAMAIS dans l'état de partie,
// ni dans une sauvegarde, ni dans un export JSON — on sérialise et on greppe.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  CLE_REGLAGES_IA,
  REGLAGES_IA_DEFAUT,
  chargerReglagesIA,
  construireProvidersDepuisReglages,
  ordreDepuisReglages,
  sauverReglagesIA,
  type StockageReglages,
} from '../../src/ai/reglages'
import { useGameStore } from '../../src/store/gameStore'
import { serialiser } from '../../src/store/saves'

const CLE_TEST = 'gsk_cle-de-test-jamais-dans-une-sauvegarde-12345'

function stockageMemoire(): StockageReglages & { interne: Map<string, string> } {
  const interne = new Map<string, string>()
  return {
    interne,
    getItem: (cle) => interne.get(cle) ?? null,
    setItem: (cle, valeur) => void interne.set(cle, valeur),
  }
}

describe('chargement / sauvegarde (stockage injectable)', () => {
  it('round-trip complet ; défauts sur stockage vide, null, ou JSON illisible', () => {
    const stockage = stockageMemoire()
    expect(chargerReglagesIA(stockage)).toEqual(REGLAGES_IA_DEFAUT)
    expect(chargerReglagesIA(null)).toEqual(REGLAGES_IA_DEFAUT)

    sauverReglagesIA(
      { providerChoisi: 'groq', cles: { groq: CLE_TEST }, ollamaUrl: 'http://localhost:11434' },
      stockage,
    )
    expect(chargerReglagesIA(stockage)).toEqual({
      providerChoisi: 'groq',
      cles: { groq: CLE_TEST },
      ollamaUrl: 'http://localhost:11434',
    })

    stockage.interne.set(CLE_REGLAGES_IA, '{pas du json')
    expect(chargerReglagesIA(stockage)).toEqual(REGLAGES_IA_DEFAUT)
    stockage.interne.set(CLE_REGLAGES_IA, JSON.stringify({ providerChoisi: 'skynet', cles: { groq: '  ' } }))
    expect(chargerReglagesIA(stockage)).toEqual(REGLAGES_IA_DEFAUT)
  })

  it('les providers candidats dérivent des réglages : clé ⇒ candidat, pas de clé ⇒ rien', () => {
    expect(construireProvidersDepuisReglages(REGLAGES_IA_DEFAUT)).toEqual([])
    const avecCle = construireProvidersDepuisReglages({
      providerChoisi: 'groq',
      cles: { groq: CLE_TEST, openrouter: 'sk-or-xyz' },
    })
    expect(avecCle.map((p) => p.type).sort()).toEqual(['groq', 'openrouter'])
    // WebLLM et Ollama : opt-in explicite uniquement (pas de 2 Go ni de sonde localhost subis).
    const webllm = construireProvidersDepuisReglages({ providerChoisi: 'webllm', cles: {} })
    expect(webllm.map((p) => p.type)).toEqual(['webllm'])
    const ollama = construireProvidersDepuisReglages({ providerChoisi: 'ollama', cles: {} })
    expect(ollama.map((p) => p.type)).toEqual(['ollama'])
  })

  it('ordre de priorité : le provider choisi passe en tête, rules ferme toujours la marche', () => {
    const ordre = ordreDepuisReglages({ providerChoisi: 'gemini', cles: {} })
    expect(ordre[0]).toBe('gemini')
    expect(ordre.at(-1)).toBe('rules')
    expect(new Set(ordre).size).toBe(ordre.length)
  })
})

describe('AUCUNE clé dans les parties (R4) — sérialise et greppe', () => {
  beforeEach(() => {
    localStorage.clear()
    useGameStore.setState(useGameStore.getInitialState(), true)
  })

  it('clé en localStorage, partie jouée et négociée : zéro fuite dans état, export, session', async () => {
    // Le joueur saisit sa clé (localStorage réel de jsdom — le stockage par défaut du module).
    sauverReglagesIA({ providerChoisi: 'rules', cles: { groq: CLE_TEST } })
    expect(localStorage.getItem(CLE_REGLAGES_IA)).toContain(CLE_TEST)

    useGameStore.getState().nouvellePartie({
      seed: 4242,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Société Sans Fuites',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
    })
    // Négociation menée (providerChoisi = rules : la clé existe mais AUCUN réseau n'est requis).
    const patch = structuredClone(useGameStore.getState().etat!)
    patch.treso = 100_000
    patch.compteurs.caEncaisseMoisPrecedent = 20_000
    useGameStore.setState({ etat: patch })
    await useGameStore
      .getState()
      .ouvrirNegociation({ type: 'PRET', demande: { montant: 30_000, dureeMois: 36 } })
    await useGameStore.getState().finDuMois({ signerToutParapheur: true })

    const etat = useGameStore.getState().etat!
    expect(JSON.stringify(etat)).not.toContain(CLE_TEST)
    expect(serialiser(etat)).not.toContain(CLE_TEST)
    expect(useGameStore.getState().exporterJSON()).not.toContain(CLE_TEST)
    expect(JSON.stringify(useGameStore.getState().negociation)).not.toContain(CLE_TEST)
    // Et même l'intégralité de l'état du store (hors fonctions) reste propre.
    const { etat: _e, ...reste } = useGameStore.getState()
    expect(JSON.stringify(reste, (_cle, valeur: unknown) =>
      typeof valeur === 'function' ? undefined : valeur,
    )).not.toContain(CLE_TEST)
  })
})
