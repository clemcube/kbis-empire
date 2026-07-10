// P7 — Bornes moteur des négociations (engine/nego/bornes) : fonctions pures, R2.
// Les valeurs légales attendues sont LUES dans les fichiers de vérité (jamais recopiées).

import { describe, it, expect } from 'vitest'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { RATIO_MAX_PRET_SUR_CA } from '../../../src/engine/finance/loans'
import {
  bornesClientGC,
  bornesClientGCDepuisEtat,
  bornesFournisseur,
  bornesInterview,
  bornesPret,
  bornesPretDepuisEtat,
} from '../../../src/engine/nego/bornes'
import { creerPartie } from '../../../src/engine/sim/init'

const { pretBancaire } = LEGAL_FR_2026.aidesCreateur
const { delaiMaxFactureJours, indemniteForfaitaireParFacture, tauxBCE, majorationPenalites } =
  LEGAL_FR_2026.encaissements

function etatDeTest() {
  return creerPartie({
    seed: 4242,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Bureau des Bornes',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
  })
}

describe('bornesPret — même mécanique que evaluerDemandePret', () => {
  it('montantMax = min(ratio prudentiel × CA annualisé, apport / apport minimal légal)', () => {
    const bornes = bornesPret({
      tresorerieDisponible: 20_000,
      caAnnualise: 100_000,
      scoreLegalite: 100,
      dejaPretBancaire: false,
    })
    expect(bornes.montantMax).toBeCloseTo(
      Math.min(RATIO_MAX_PRET_SUR_CA * 100_000, 20_000 / pretBancaire.apportMinPct),
      6,
    )
  })

  it('un prêt bancaire en cours ferme le guichet (montantMax = 0)', () => {
    const bornes = bornesPret({
      tresorerieDisponible: 50_000,
      caAnnualise: 500_000,
      scoreLegalite: 100,
      dejaPretBancaire: true,
    })
    expect(bornes.montantMax).toBe(0)
  })

  it('trésorerie négative ou CA nul ⇒ montantMax = 0', () => {
    expect(
      bornesPret({ tresorerieDisponible: -5_000, caAnnualise: 100_000, scoreLegalite: 80, dejaPretBancaire: false })
        .montantMax,
    ).toBe(0)
    expect(
      bornesPret({ tresorerieDisponible: 10_000, caAnnualise: 0, scoreLegalite: 80, dejaPretBancaire: false })
        .montantMax,
    ).toBe(0)
  })

  it('la fourchette de taux est la fourchette légale, plancher remonté par le score de légalité', () => {
    const parfait = bornesPret({
      tresorerieDisponible: 10_000,
      caAnnualise: 100_000,
      scoreLegalite: 100,
      dejaPretBancaire: false,
    })
    expect(parfait.tauxAnnuelMin).toBeCloseTo(pretBancaire.tauxMin, 10)
    expect(parfait.tauxAnnuelMax).toBeCloseTo(pretBancaire.tauxMax, 10)

    const douteux = bornesPret({
      tresorerieDisponible: 10_000,
      caAnnualise: 100_000,
      scoreLegalite: 0,
      dejaPretBancaire: false,
    })
    expect(douteux.tauxAnnuelMin).toBeCloseTo(pretBancaire.tauxMax, 10)

    const moyen = bornesPret({
      tresorerieDisponible: 10_000,
      caAnnualise: 100_000,
      scoreLegalite: 50,
      dejaPretBancaire: false,
    })
    expect(moyen.tauxAnnuelMin).toBeCloseTo((pretBancaire.tauxMin + pretBancaire.tauxMax) / 2, 10)
    expect(moyen.tauxAnnuelMin).toBeLessThanOrEqual(moyen.tauxAnnuelMax)
    expect(moyen.dureeMoisMin).toBeLessThanOrEqual(moyen.dureeMoisMax)
  })

  it("l'adaptateur d'état suit les conventions du turnResolver (CA mensuel × 12, apport = tréso)", () => {
    const etat = etatDeTest()
    etat.treso = 30_000
    etat.compteurs.caEncaisseMoisPrecedent = 10_000
    const bornes = bornesPretDepuisEtat(etat)
    expect(bornes.montantMax).toBeCloseTo(
      Math.min(RATIO_MAX_PRET_SUR_CA * 120_000, 30_000 / pretBancaire.apportMinPct),
      6,
    )
  })
})

describe('bornesFournisseur — remise croissante avec le volume, délai plafonné LME', () => {
  it('volume nul ⇒ remise plancher ; la remise croît strictement avec le volume, sous le plafond', () => {
    const zero = bornesFournisseur({ volumeAchatsMensuel: 0 })
    const petit = bornesFournisseur({ volumeAchatsMensuel: 10_000 })
    const gros = bornesFournisseur({ volumeAchatsMensuel: 1_000_000 })
    expect(petit.remiseMaxPct).toBeGreaterThan(zero.remiseMaxPct)
    expect(gros.remiseMaxPct).toBeGreaterThan(petit.remiseMaxPct)
    expect(gros.remiseMaxPct).toBeLessThan(0.1000001) // asymptote de design jamais dépassée
  })

  it('le délai de paiement maximal est le plafond légal inter-entreprises (donnée R1)', () => {
    const bornes = bornesFournisseur({ volumeAchatsMensuel: 42_000 })
    expect(bornes.delaiPaiementMaxJours).toBe(delaiMaxFactureJours)
    expect(bornes.delaiPaiementMinJours).toBe(0)
  })
})

describe('bornesClientGC — délai légal, volume de design, pénalités légales rappelées', () => {
  it('le délai imposable est plafonné au maximum légal, la remise décroît avec la réputation', () => {
    const fragile = bornesClientGC({ tailleSegmentB2BUnitesMois: 1_000, reputation: 0 })
    const solide = bornesClientGC({ tailleSegmentB2BUnitesMois: 1_000, reputation: 5 })
    expect(fragile.delaiPaiementMaxJours).toBe(delaiMaxFactureJours)
    expect(solide.remiseMaxPct).toBeLessThan(fragile.remiseMaxPct)
    expect(solide.remiseMaxPct).toBeCloseTo(fragile.remiseMaxPct / 2, 10)
  })

  it('volume du contrat = fraction de design du segment B2B ; pénalités depuis la donnée', () => {
    const bornes = bornesClientGC({ tailleSegmentB2BUnitesMois: 1_000, reputation: 3 })
    expect(bornes.volumeUnitesMoisMax).toBeGreaterThan(0)
    expect(bornes.volumeUnitesMoisMax).toBeLessThanOrEqual(1_000)
    expect(bornes.indemniteForfaitaireParFacture).toBe(indemniteForfaitaireParFacture)
    expect(bornes.tauxPenalitesRetardAnnuel).toBeCloseTo(tauxBCE + majorationPenalites, 10)
  })

  it("l'adaptateur d'état ne compte que les segments B2B", () => {
    const etat = etatDeTest()
    const tailleB2B = etat.segments
      .filter((s) => s.b2b)
      .reduce((somme, s) => somme + s.tailleUnitesMois, 0)
    const bornes = bornesClientGCDepuisEtat(etat)
    expect(bornes.volumeUnitesMoisMax).toBeCloseTo(0.2 * tailleB2B, 6)
  })
})

describe('bornesInterview — la réputation reste dans [0, 5] quoi qu’il arrive', () => {
  it('réputation médiane : ±0,5 étoile en jeu', () => {
    const bornes = bornesInterview({ reputation: 3 })
    expect(bornes.deltaReputationMin).toBeCloseTo(-0.5, 10)
    expect(bornes.deltaReputationMax).toBeCloseTo(0.5, 10)
  })

  it('près des bords, les bornes se resserrent (jamais hors échelle)', () => {
    const bas = bornesInterview({ reputation: 0.2 })
    expect(bas.deltaReputationMin).toBeCloseTo(-0.2, 10)
    expect(bas.deltaReputationMax).toBeCloseTo(0.5, 10)
    const haut = bornesInterview({ reputation: 4.8 })
    expect(haut.deltaReputationMax).toBeCloseTo(0.2, 10)
    const plancher = bornesInterview({ reputation: 0 })
    expect(plancher.deltaReputationMin).toBe(-0)
    const plafond = bornesInterview({ reputation: 5 })
    expect(plafond.deltaReputationMax).toBe(0)
  })
})
