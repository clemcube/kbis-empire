// P7 — Expert-comptable narratif : la note EC du moteur mise en voix par le persona (rules
// par défaut, seedé R6 — zéro réseau). R2 : les seuls chiffres du texte final sont des
// montants DU MOTEUR injectés par la couche de narration dans les placeholders fermés.

import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { OrchestrateurIA } from '../../src/ai/orchestrator'
import {
  formaterMoisAnnee,
  formaterMontantEUR,
  formaterTauxPct,
  narrerNoteEC,
  substituerPlaceholders,
} from '../../src/ai/narration'
import { creerPartie } from '../../src/engine/sim/init'
import { resoudreTour } from '../../src/engine/sim/turnResolver'
import type { EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { useGameStore } from '../../src/store/gameStore'

function partieDecouverte(): EtatPartie {
  return creerPartie({
    seed: 20260710,
    archetypeId: 'food-truck',
    nomEntreprise: 'Camion Fantastique',
    statut: 'MICRO',
    difficulte: 'DECOUVERTE',
    modeRun: 'SPRINT',
  })
}

describe('substitution des placeholders (liste fermée de dialogues.ts)', () => {
  it('remplace les jetons connus, laisse visibles ceux sans valeur', () => {
    const texte = `À {montant} près, {entreprise} tient {mois} — soit {taux} du marché. {inconnu}`
    expect(
      substituerPlaceholders(texte, {
        montant: formaterMontantEUR(12_400),
        entreprise: 'Camion Fantastique',
        mois: formaterMoisAnnee(9, 2027),
        taux: formaterTauxPct(0.032),
      }),
    ).toBe(
      `À ${formaterMontantEUR(12_400)} près, Camion Fantastique tient septembre 2027 — soit 3,2 % du marché. {inconnu}`,
    )
    expect(substituerPlaceholders('{montant} restant', {})).toBe('{montant} restant')
  })
})

describe('narrerNoteEC — gate moteur, déterminisme rules', () => {
  it('null quand le rapport ne porte pas de note EC (le moteur n’a pas parlé)', async () => {
    const orchestrateur = new OrchestrateurIA({ seed: 1 })
    const etat = partieDecouverte()
    const rapportSansNote = { guichet: undefined } as unknown as RapportMensuel
    expect(await narrerNoteEC(orchestrateur, etat, rapportSansNote)).toBeNull()
  })

  it('narration déterministe (même seed ⇒ même texte) sur une vraie note EC de DECOUVERTE', async () => {
    // 3 tours DECOUVERTE : l'auto-signature produit une note EC dès qu'un pli est signé.
    let etat = partieDecouverte()
    let rapportAvecNote: RapportMensuel | null = null
    for (let t = 0; t < 4 && rapportAvecNote === null; t++) {
      const tour = resoudreTour(etat, {})
      etat = tour.etat
      if (tour.rapport.guichet?.noteEC != null) rapportAvecNote = tour.rapport
    }
    expect(rapportAvecNote).not.toBeNull()

    const narrer = () =>
      narrerNoteEC(new OrchestrateurIA({ seed: 777 }), etat, rapportAvecNote!)
    const a = await narrer()
    const b = await narrer()
    expect(a).not.toBeNull()
    expect(a).toBe(b)
    // Les points de vigilance citent les clés des MONTANTS MOTEUR passés en calculsMoteur.
    expect(a).toMatch(/totalDecaisseDuMois|totalEncaisseDuMois|tresorerieFinDeMois|•/)
  })
})

describe('store — noteECNarrative posée après la clôture quand le moteur a produit la note', () => {
  it('DECOUVERTE : la narration arrive avec la note EC, et tombe au retour à l’accueil', async () => {
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie({
      seed: 20260710,
      archetypeId: 'food-truck',
      nomEntreprise: 'Camion Fantastique',
      statut: 'MICRO',
      difficulte: 'DECOUVERTE',
      modeRun: 'SPRINT',
    })
    let narration: string | null = null
    for (let t = 0; t < 4 && narration === null; t++) {
      await useGameStore.getState().finDuMois({})
      narration = useGameStore.getState().noteECNarrative
    }
    expect(narration).not.toBeNull()
    expect(useGameStore.getState().ia.providerActif).toBe('rules')
    // Cohérence : la narration n'existe que si le rapport du mois porte bien la note moteur.
    expect(useGameStore.getState().dernierRapport?.guichet?.noteEC).not.toBeNull()
    // Jamais dans l'état de partie ni l'export (couche de présentation, R6).
    expect(useGameStore.getState().exporterJSON()).not.toContain(narration!.slice(0, 24))
    useGameStore.getState().quitterVersAccueil()
    expect(useGameStore.getState().noteECNarrative).toBeNull()
  })

  it('REALISTE sans mandat : aucune note moteur ⇒ aucune narration', async () => {
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie({
      seed: 4242,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Cabinet Sobre',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
    })
    await useGameStore.getState().finDuMois({ signerToutParapheur: true })
    expect(useGameStore.getState().noteECNarrative).toBeNull()
  })
})
