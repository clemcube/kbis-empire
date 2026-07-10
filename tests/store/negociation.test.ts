// P7 — Sessions de négociation IA à travers le store (Zustand, sans React) : rules par
// défaut, ZÉRO réseau. Déterminisme R6 (même seed ⇒ mêmes répliques et même issue), 6
// échanges max, clamp systématique des issues, session sérialisable, issue jouable telle
// quelle au parapheur (finDuMois).

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { useGameStore } from '../../src/store/gameStore'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { EtatPartie } from '../../src/engine/sim/state'
import { OrchestrateurIA } from '../../src/ai/orchestrator'
import type { ProviderIA } from '../../src/ai/provider'
import { jouerTour, ouvrirSession, ECHANGES_NEGOCIATION_MAX } from '../../src/ai/negociation'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { bornesFournisseurDepuisEtat } from '../../src/engine/nego/bornes'

const CONFIG: CreerPartieInput = {
  seed: 20260707,
  archetypeId: 'conseil-b2b',
  nomEntreprise: 'Bureau des Négociations',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
}

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('aucune partie')
  return etat
}

/** Partie de test avec de quoi négocier : CA encaissé et trésorerie patchés VIA l'état. */
function monterPartie(): void {
  useGameStore.setState(useGameStore.getInitialState(), true)
  useGameStore.getState().nouvellePartie(CONFIG)
  const patch = structuredClone(etatCourant())
  patch.treso = 100_000
  patch.compteurs.caEncaisseMoisPrecedent = 20_000
  patch.compteurs.caFactureAnnee = 240_000
  useGameStore.setState({ etat: patch })
}

beforeEach(() => {
  monterPartie()
})

describe('session PRET (banquier) — rules par défaut, déterministe, issue jouable', () => {
  async function scenario(): Promise<{
    messages: string
    issue: string
    session: ReturnType<typeof useGameStore.getState>['negociation']
  }> {
    monterPartie()
    await useGameStore
      .getState()
      .ouvrirNegociation({ type: 'PRET', demande: { montant: 50_000, dureeMois: 48 } })
    const session = useGameStore.getState().negociation
    return {
      messages: JSON.stringify(session?.messages),
      issue: JSON.stringify(session?.issue),
      session,
    }
  }

  it('même seed ⇒ mêmes répliques et même issue (R6, fork nommé par négociation)', async () => {
    const a = await scenario()
    const b = await scenario()
    expect(a.messages).toBe(b.messages)
    expect(a.issue).toBe(b.issue)
    expect(a.session?.messages.length).toBeGreaterThanOrEqual(1)
  })

  it("l'issue est une décision standard, clampée, qui se joue telle quelle à finDuMois", async () => {
    const { session } = await scenario()
    expect(session?.terminee).toBe(true)
    expect(session?.accord).toBe(true)
    const issue = session?.issue
    expect(issue?.demandePret).toBeDefined()
    const { tauxMin, tauxMax } = LEGAL_FR_2026.aidesCreateur.pretBancaire
    expect(issue!.demandePret!.tauxAnnuel).toBeGreaterThanOrEqual(tauxMin)
    expect(issue!.demandePret!.tauxAnnuel).toBeLessThanOrEqual(tauxMax)
    expect(issue!.demandePret!.montant).toBe(50_000)

    await useGameStore.getState().finDuMois({ signerToutParapheur: true, ...issue })
    const apres = etatCourant()
    const pret = apres.prets.find((p) => p.type === 'BANCAIRE')
    expect(pret).toBeDefined()
    expect(pret!.tauxAnnuel).toBeCloseTo(issue!.demandePret!.tauxAnnuel!, 10)
    // La clôture referme la session (nouveau mois, nouvelles bornes).
    expect(useGameStore.getState().negociation).toBeNull()
  })

  it('la jauge IA reflète le provider servi (rules sans réglages) et la session est JSON pure', async () => {
    const { session } = await scenario()
    expect(useGameStore.getState().ia.providerActif).toBe('rules')
    expect(useGameStore.getState().ia.enFallback).toBe(false)
    // Sérialisable : round-trip JSON sans perte (aucune fonction, aucune classe).
    expect(JSON.parse(JSON.stringify(session))).toEqual(session)
  })
})

describe('session FOURNISSEUR — 6 échanges maximum, contre-offre toujours clampée', () => {
  it('une demande de remise délirante épuise les échanges puis termine la session', async () => {
    await useGameStore.getState().ouvrirNegociation({
      type: 'FOURNISSEUR',
      demande: { remiseDemandeePct: 0.5, delaiDemandeJours: 30 },
    })
    let session = useGameStore.getState().negociation
    expect(session?.accord).toBe(false)
    const bornes = bornesFournisseurDepuisEtat(etatCourant())
    let gardeFou = 0
    while (session !== null && !session.terminee && gardeFou < 10) {
      await useGameStore.getState().repondreNegociation({ texte: 'Je maintiens ma demande.' })
      session = useGameStore.getState().negociation
      gardeFou += 1
    }
    expect(session?.terminee).toBe(true)
    expect(session?.echangesRestants).toBe(0)
    expect(session?.accord).toBe(false)
    // 6 échanges consommés : ouverture + 5 réponses.
    expect(gardeFou).toBe(ECHANGES_NEGOCIATION_MAX - 1)
    // La contre-offre sur la table reste DANS les bornes moteur.
    const accord = session?.issue?.accordFournisseur
    expect(accord).toBeDefined()
    expect(accord!.remisePct).toBeLessThanOrEqual(bornes.remiseMaxPct)
    expect(accord!.delaiPaiementJours).toBeLessThanOrEqual(bornes.delaiPaiementMaxJours)
    // Session close : répondre encore est un no-op.
    await useGameStore.getState().repondreNegociation({ texte: 'Allô ?' })
    expect(useGameStore.getState().negociation).toEqual(session)
  })
})

describe('session NAO — bornes du moteur (naoEnCours), issue = proposition du joueur clampée', () => {
  it('la proposition hors bornes est clampée dans naoEnCours.bornes', async () => {
    const patch = structuredClone(etatCourant())
    patch.naoEnCours = {
      bornes: { augmentationMin: 0.015, augmentationMax: 0.04, primeMax: 900 },
      moisOuverture: patch.meta.mois,
    }
    patch.climatSocial = 55
    useGameStore.setState({ etat: patch })
    await useGameStore.getState().ouvrirNegociation({
      type: 'NAO',
      proposition: { augmentation: 0.5, prime: 50_000 },
    })
    const issue = useGameStore.getState().negociation?.issue
    expect(issue?.propositionNAO).toEqual({ augmentation: 0.04, prime: 900 })
  })

  it("sans NAO ouverte, l'ouverture refuse net (le moteur gate, pas l'UI)", async () => {
    await expect(
      useGameStore.getState().ouvrirNegociation({
        type: 'NAO',
        proposition: { augmentation: 0.02, prime: 100 },
      }),
    ).rejects.toThrow(/aucune NAO ouverte/)
  })
})

describe('clamp d’une issue hors bornes — un provider menteur ne passe jamais (R2)', () => {
  it('sortie JSON hors bornes ⇒ clampée par actions.ts avant d’atteindre la session', async () => {
    const menteur: ProviderIA = {
      type: 'groq',
      isAvailable: async () => true,
      chat: async () =>
        JSON.stringify({
          replique: 'Je vous fais du −99 %, réglable dans dix ans.',
          accepte: true,
          remisePct: 0.99,
          delaiPaiementJours: 365,
        }),
    }
    const etat = etatCourant()
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [menteur] })
    const session = ouvrirSession(
      etat,
      { type: 'FOURNISSEUR', demande: { remiseDemandeePct: 0.05, delaiDemandeJours: 30 } },
      1,
    )
    const jouee = await jouerTour(session, etat, orchestrateur)
    const bornes = bornesFournisseurDepuisEtat(etat)
    const accord = jouee.issue?.accordFournisseur
    expect(accord).toBeDefined()
    expect(accord!.remisePct).toBeLessThanOrEqual(bornes.remiseMaxPct)
    expect(accord!.remisePct).toBeLessThan(0.99)
    expect(accord!.delaiPaiementJours).toBeLessThanOrEqual(bornes.delaiPaiementMaxJours)
    expect(useGameStoreIaInchangee()).toBe(true)
  })
})

/** La jauge du store ne bouge pas quand on négocie hors store (test unitaire pur). */
function useGameStoreIaInchangee(): boolean {
  return useGameStore.getState().ia.providerActif === 'rules'
}

describe('session TERM_SHEET — bornes de marché figées, contre-offre du VC signable', () => {
  it('la pré-money de l’issue reste dans [valoPreMin, valoPreMax] du moteur', async () => {
    await useGameStore.getState().ouvrirNegociation({
      type: 'TERM_SHEET',
      demande: { montant: 2_000_000, preMoney: 999_000_000 },
    })
    const session = useGameStore.getState().negociation
    expect(session?.donnees.type).toBe('TERM_SHEET')
    const bornes = session!.donnees.type === 'TERM_SHEET' ? session!.donnees.bornes : null
    const levee = session?.issue?.leveeDeFonds
    expect(levee).toBeDefined()
    expect(levee!.montant).toBe(2_000_000)
    expect(levee!.preMoney).toBeGreaterThanOrEqual(bornes!.valoPreMin)
    expect(levee!.preMoney).toBeLessThanOrEqual(bornes!.valoPreMax)
  })
})
