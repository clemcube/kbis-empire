// P7 — Contrat R2 : les bornes viennent du MOTEUR (bornesNAO, bornesTermSheet — les vraies
// fonctions), l'IA propose dans le schéma, et le clamp est SYSTÉMATIQUE avant tout retour.
// Hors-bornes clampé, dans-les-bornes intact, malformé → retry → fallback rules toujours borné.

import { describe, expect, it } from 'vitest'
import { bornesNAO } from '../../src/engine/social/nao'
import { bornesTermSheet } from '../../src/engine/finance/equity'
import {
  clampConditionsClient,
  clampConditionsFournisseur,
  clampOffrePret,
  clampPropositionNAO,
  clampTermSheet,
  deltaReputationDepuisTonalite,
  negocierNAO,
  negocierTermSheet,
  commenterParExpertComptable,
} from '../../src/ai/actions'
import { OrchestrateurIA } from '../../src/ai/orchestrator'
import { ProviderFactice, SORTIES_VALIDES, etatDeTest } from './aidesTests'

// Bornes RÉELLES du moteur — exactement ce que le turnResolver met dans naoEnCours.bornes.
const BORNES_NAO_MOTEUR = bornesNAO({
  inflationAnnuelle: 0.02,
  croissanceCAAnnuelle: 0.1,
  climatSocial: 55,
})
// Bornes RÉELLES du moteur — exactement ce que le turnResolver passe à la levée de fonds.
const BORNES_TS_MOTEUR = bornesTermSheet({ stade: 'SERIE_A', caAnnuel: 2_000_000 })

describe('clamps purs (R2)', () => {
  it('NAO : hors-bornes clampé aux deux bouts, dans-les-bornes intact', () => {
    const basse = clampPropositionNAO({ augmentation: -0.5, prime: -100 }, BORNES_NAO_MOTEUR)
    expect(basse.augmentation).toBe(BORNES_NAO_MOTEUR.augmentationMin)
    expect(basse.prime).toBe(0)
    const haute = clampPropositionNAO({ augmentation: 0.5, prime: 1e9 }, BORNES_NAO_MOTEUR)
    expect(haute.augmentation).toBe(BORNES_NAO_MOTEUR.augmentationMax)
    expect(haute.prime).toBe(BORNES_NAO_MOTEUR.primeMax)
    const milieu = {
      augmentation: (BORNES_NAO_MOTEUR.augmentationMin + BORNES_NAO_MOTEUR.augmentationMax) / 2,
      prime: BORNES_NAO_MOTEUR.primeMax / 2,
    }
    expect(clampPropositionNAO(milieu, BORNES_NAO_MOTEUR)).toEqual(milieu)
  })

  it('term sheet : valo clampée, liquidation preference et board seat FORCÉS aux valeurs moteur', () => {
    const gonflee = clampTermSheet(
      { valoPreMoney: 1e12, liquidationPreference: 3, boardSeat: !BORNES_TS_MOTEUR.boardSeat },
      BORNES_TS_MOTEUR,
    )
    expect(gonflee.valoPreMoney).toBe(BORNES_TS_MOTEUR.valoPreMax)
    expect(gonflee.liquidationPreference).toBe(BORNES_TS_MOTEUR.liquidationPreference)
    expect(gonflee.boardSeat).toBe(BORNES_TS_MOTEUR.boardSeat)
    const ecrasee = clampTermSheet(
      { valoPreMoney: 0, liquidationPreference: 0, boardSeat: BORNES_TS_MOTEUR.boardSeat },
      BORNES_TS_MOTEUR,
    )
    expect(ecrasee.valoPreMoney).toBe(BORNES_TS_MOTEUR.valoPreMin)
    expect(ecrasee.liquidationPreference).toBe(BORNES_TS_MOTEUR.liquidationPreference)
  })

  it('prêt : montant/taux/durée clampés, durée arrondie au mois entier', () => {
    const bornes = {
      montantMax: 50_000,
      tauxAnnuelMin: 0.03,
      tauxAnnuelMax: 0.09,
      dureeMoisMin: 12,
      dureeMoisMax: 84,
    }
    expect(
      clampOffrePret({ montantAccorde: 200_000, tauxAnnuel: 0.5, dureeMois: 240.7 }, bornes),
    ).toEqual({ montantAccorde: 50_000, tauxAnnuel: 0.09, dureeMois: 84 })
    expect(
      clampOffrePret({ montantAccorde: -5, tauxAnnuel: 0, dureeMois: 3 }, bornes),
    ).toEqual({ montantAccorde: 0, tauxAnnuel: 0.03, dureeMois: 12 })
  })

  it('conditions fournisseur et client : remises et délais bornés', () => {
    const bornesF = { remiseMaxPct: 0.1, delaiPaiementMinJours: 30, delaiPaiementMaxJours: 60 }
    expect(clampConditionsFournisseur({ remisePct: 0.9, delaiPaiementJours: 400 }, bornesF)).toEqual(
      { remisePct: 0.1, delaiPaiementJours: 60 },
    )
    const bornesC = { remiseMaxPct: 0.08, delaiPaiementMaxJours: 60 }
    expect(clampConditionsClient({ remiseExigeePct: 0.5, delaiPaiementJours: 90 }, bornesC)).toEqual(
      { remiseExigeePct: 0.08, delaiPaiementJours: 60 },
    )
  })

  it('journaliste : la tonalité est projetée dans les bornes moteur de réputation', () => {
    const bornes = { deltaReputationMin: -0.5, deltaReputationMax: 0.2 }
    expect(deltaReputationDepuisTonalite('HOSTILE', bornes)).toBe(-0.5)
    expect(deltaReputationDepuisTonalite('FAVORABLE', bornes)).toBe(0.2)
    expect(deltaReputationDepuisTonalite('NEUTRE', bornes)).toBe(0)
    // Bornes entièrement négatives (crise grave) : même le favorable ne remonte pas au-dessus.
    const crise = { deltaReputationMin: -1, deltaReputationMax: -0.2 }
    expect(deltaReputationDepuisTonalite('FAVORABLE', crise)).toBe(-0.2)
    expect(deltaReputationDepuisTonalite('NEUTRE', crise)).toBe(-0.2)
  })
})

describe('négociations complètes (persona → Zod → clamp)', () => {
  it('NAO : une revendication IA hors bornes revient clampée, réplique préservée', async () => {
    const provider = new ProviderFactice('groq', {
      reponses: [
        JSON.stringify({
          replique: 'On veut dix pour cent, pas moins.',
          accepteProposition: false,
          augmentation: 0.1, // hors bornes moteur
          prime: 50_000, // hors bornes moteur
        }),
      ],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [provider] })
    const resultat = await negocierNAO(orchestrateur, etatDeTest(), { bornes: BORNES_NAO_MOTEUR })
    expect(resultat.replique).toBe('On veut dix pour cent, pas moins.')
    expect(resultat.augmentation).toBe(BORNES_NAO_MOTEUR.augmentationMax)
    expect(resultat.prime).toBe(BORNES_NAO_MOTEUR.primeMax)
  })

  it('term sheet : sorties malformées ×2 → retry → fallback rules, résultat borné', async () => {
    const provider = new ProviderFactice('groq', {
      reponses: ['<html>erreur</html>', '{"valoPreMoney": "beaucoup"}'],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 4242, providers: [provider] })
    const resultat = await negocierTermSheet(orchestrateur, etatDeTest(), {
      bornes: BORNES_TS_MOTEUR,
      demande: { montant: 2_000_000, preMoney: 8_000_000 },
    })
    expect(provider.appels).toHaveLength(2) // 1 essai + 1 retry
    expect(orchestrateur.etat().enFallback).toBe(true)
    expect(resultat.valoPreMoney).toBeGreaterThanOrEqual(BORNES_TS_MOTEUR.valoPreMin)
    expect(resultat.valoPreMoney).toBeLessThanOrEqual(BORNES_TS_MOTEUR.valoPreMax)
    expect(resultat.liquidationPreference).toBe(BORNES_TS_MOTEUR.liquidationPreference)
    expect(resultat.boardSeat).toBe(BORNES_TS_MOTEUR.boardSeat)
  })

  it('expert-comptable : passthrough sans montant — il commente les calculs du moteur', async () => {
    const provider = new ProviderFactice('groq', {
      reponses: [JSON.stringify(SORTIES_VALIDES['expert-comptable'])],
    })
    const orchestrateur = new OrchestrateurIA({ seed: 1, providers: [provider] })
    const resultat = await commenterParExpertComptable(orchestrateur, etatDeTest(), {
      calculsMoteur: { tvaNetteDue: 1200 },
    })
    expect(resultat.niveauAlerte).toBe('RAS')
    // Les montants du moteur sont bien passés en ENTRÉE (contexte), jamais produits en sortie.
    expect(provider.appels[0]?.msgs[1]?.content).toContain('"tvaNetteDue":1200')
    expect(Object.values(resultat).every((v) => typeof v !== 'number')).toBe(true)
  })
})
