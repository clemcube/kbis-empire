// Tests P2 — prêts : annuité constante, création (bornes légales), amortissement, octroi.
import { describe, it, expect } from 'vitest'
import {
  avancerPret,
  creerPret,
  evaluerDemandePret,
  mensualiteAnnuiteConstante,
} from '../../../src/engine/finance/loans'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const { pretHonneur, pretBancaire } = LEGAL_FR_2026.aidesCreateur

describe('mensualiteAnnuiteConstante', () => {
  it('taux 0 : amortissement linéaire montant/durée', () => {
    expectClose(mensualiteAnnuiteConstante(1_200, 0, 12), 100, 0.001)
  })

  it('valeur de référence calculée à la main : 10 000 € à 12 % sur 2 mois → 5 075,12 €', () => {
    expectClose(mensualiteAnnuiteConstante(10_000, 0.12, 2), 5_075.1244, 0.01)
  })

  it('Σ mensualités = montant + Σ intérêts et solde final ≈ 0 (50 000 € à 4 % sur 60 mois)', () => {
    let pret = creerPret({ id: 'P1', type: 'BANCAIRE', montant: 50_000, dureeMois: 60, tauxAnnuel: 0.04 })
    const mensualite = pret.mensualite
    let totalInterets = 0
    let totalPrincipal = 0
    for (let m = 0; m < 60; m++) {
      const r = avancerPret(pret)
      totalInterets += r.interets
      totalPrincipal += r.principal
      pret = r.pret
    }
    expectClose(totalPrincipal, 50_000, 1)
    expectClose(pret.principalRestant, 0, 1)
    expect(pret.moisRestants).toBe(0)
    expectClose(60 * mensualite, 50_000 + totalInterets, 1)
  })
})

describe('creerPret', () => {
  it('HONNEUR : taux légal 0, mensualité linéaire', () => {
    const pret = creerPret({ id: 'H1', type: 'HONNEUR', montant: 9_000, dureeMois: 36 })
    expect(pret.tauxAnnuel).toBe(pretHonneur.taux)
    expectClose(pret.mensualite, 9_000 / 36, 0.001)
    expect(pret.principalRestant).toBe(9_000)
    expect(pret.moisRestants).toBe(36)
  })

  it('HONNEUR : montant borné au plafond légal', () => {
    const pret = creerPret({ id: 'H2', type: 'HONNEUR', montant: 200_000, dureeMois: 60 })
    expect(pret.principalRestant).toBe(pretHonneur.max)
  })

  it('HONNEUR : montant remonté au plancher légal', () => {
    const pret = creerPret({ id: 'H3', type: 'HONNEUR', montant: 200, dureeMois: 12 })
    expect(pret.principalRestant).toBe(pretHonneur.min)
  })

  it('BANCAIRE sans taux : milieu de la fourchette légale', () => {
    const pret = creerPret({ id: 'B1', type: 'BANCAIRE', montant: 30_000, dureeMois: 48 })
    expectClose(pret.tauxAnnuel, (pretBancaire.tauxMin + pretBancaire.tauxMax) / 2, 1e-9)
    expectClose(pret.mensualite, mensualiteAnnuiteConstante(30_000, pret.tauxAnnuel, 48), 0.001)
  })

  it('BANCAIRE avec taux explicite : respecté', () => {
    const pret = creerPret({ id: 'B2', type: 'BANCAIRE', montant: 30_000, dureeMois: 48, tauxAnnuel: 0.038 })
    expect(pret.tauxAnnuel).toBe(0.038)
  })
})

describe('avancerPret', () => {
  it('décompose la mensualité : intérêts = principal × taux/12, principal = mensualité − intérêts', () => {
    const pret = creerPret({ id: 'B1', type: 'BANCAIRE', montant: 24_000, dureeMois: 24, tauxAnnuel: 0.06 })
    const r = avancerPret(pret)
    expectClose(r.interets, 24_000 * 0.005, 0.001)
    expectClose(r.principal, pret.mensualite - 24_000 * 0.005, 0.001)
    expectClose(r.pret.principalRestant, 24_000 - r.principal, 0.001)
    expect(r.pret.moisRestants).toBe(23)
  })

  it('ne mute pas le prêt d’entrée', () => {
    const pret = creerPret({ id: 'B1', type: 'BANCAIRE', montant: 24_000, dureeMois: 24, tauxAnnuel: 0.06 })
    avancerPret(pret)
    expect(pret.principalRestant).toBe(24_000)
    expect(pret.moisRestants).toBe(24)
  })

  it('prêt soldé (moisRestants = 0) : inchangé, intérêts et principal nuls', () => {
    const solde = { id: 'B1', type: 'BANCAIRE' as const, principalRestant: 0, tauxAnnuel: 0.04, mensualite: 500, moisRestants: 0 }
    const r = avancerPret(solde)
    expect(r.pret).toEqual(solde)
    expect(r.interets).toBe(0)
    expect(r.principal).toBe(0)
  })
})

describe('evaluerDemandePret', () => {
  const dossierSain = {
    montant: 50_000,
    apportDisponible: 15_000,
    caAnnualise: 100_000,
    dejaPretBancaire: false,
  }

  it('dossier sain : accordé, sans motif de refus', () => {
    const r = evaluerDemandePret(dossierSain)
    expect(r.accorde).toBe(true)
    expect(r.motifRefus).toBeNull()
  })

  it('refus : apport < apport minimal légal (% du montant)', () => {
    const r = evaluerDemandePret({
      ...dossierSain,
      apportDisponible: pretBancaire.apportMinPct * 50_000 - 1,
    })
    expect(r.accorde).toBe(false)
    expect(r.motifRefus).toContain('Apport insuffisant')
  })

  it('refus : montant > 1,5 × CA annualisé', () => {
    const r = evaluerDemandePret({ ...dossierSain, montant: 200_000, apportDisponible: 60_000 })
    expect(r.accorde).toBe(false)
    expect(r.motifRefus).toContain('trop élevé')
  })

  it('refus : un prêt bancaire est déjà en cours', () => {
    const r = evaluerDemandePret({ ...dossierSain, dejaPretBancaire: true })
    expect(r.accorde).toBe(false)
    expect(r.motifRefus).toContain('déjà en cours')
  })

  it('apport exactement au minimum légal : accordé', () => {
    const r = evaluerDemandePret({
      ...dossierSain,
      apportDisponible: pretBancaire.apportMinPct * 50_000,
    })
    expect(r.accorde).toBe(true)
  })
})
