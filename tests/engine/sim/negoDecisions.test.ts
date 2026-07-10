// P7 — Décisions issues des sessions de négociation IA : le turnResolver RE-clampe tout
// dans les bornes moteur (R2 — une décision forgée hors bornes ne passe jamais telle quelle).

import { describe, it, expect } from 'vitest'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { creerPartie } from '../../../src/engine/sim/init'
import { resoudreTour } from '../../../src/engine/sim/turnResolver'
import type { EtatPartie } from '../../../src/engine/sim/state'
import {
  bornesClientGCDepuisEtat,
  bornesFournisseurDepuisEtat,
  bornesInterviewDepuisEtat,
} from '../../../src/engine/nego/bornes'

const { pretBancaire } = LEGAL_FR_2026.aidesCreateur

function partieDeTest(): EtatPartie {
  const etat = creerPartie({
    seed: 20260710,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Négoce & Fils',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
  })
  // Matelas de test : la banque exige un apport, le contrat cadre suppose une activité réelle.
  etat.treso = 100_000
  etat.compteurs.caEncaisseMoisPrecedent = 20_000
  return etat
}

describe('accordFournisseur — clampé dans bornesFournisseur, effet COUT_MULT remplaçable', () => {
  it('une remise délirante est ramenée à la borne moteur et posée en COUT_MULT 12 mois', () => {
    const etat = partieDeTest()
    const bornes = bornesFournisseurDepuisEtat(etat)
    const { etat: apres, rapport } = resoudreTour(etat, {
      signerToutParapheur: true,
      accordFournisseur: { remisePct: 0.99, delaiPaiementJours: 400 },
    })
    const effet = apres.effetsActifs.find((ef) => ef.evenementId === 'nego-fournisseur')
    expect(effet).toBeDefined()
    expect(effet!.type).toBe('COUT_MULT')
    // facteur = 1 − remise clampée : jamais sous 1 − remiseMax des bornes du tour.
    expect(effet!.facteur).toBeGreaterThanOrEqual(1 - bornes.remiseMaxPct - 1e-12)
    expect(effet!.facteur).toBeLessThan(1)
    expect(effet!.moisFin).toBe(etat.meta.mois + 12)
    expect(rapport.alertes.some((a) => a.includes('Accord fournisseur'))).toBe(true)
  })

  it('renégocier REMPLACE l’accord en cours (jamais deux effets empilés)', () => {
    const etat = partieDeTest()
    const t1 = resoudreTour(etat, {
      signerToutParapheur: true,
      accordFournisseur: { remisePct: 0.03, delaiPaiementJours: 30 },
    })
    const t2 = resoudreTour(t1.etat, {
      signerToutParapheur: true,
      accordFournisseur: { remisePct: 0.05, delaiPaiementJours: 45 },
    })
    const effets = t2.etat.effetsActifs.filter((ef) => ef.evenementId === 'nego-fournisseur')
    expect(effets).toHaveLength(1)
  })
})

describe('contratGrandCompte — clampé dans bornesClientGC, gé sur un segment B2B', () => {
  it('pose un DEMANDE_MULT borné (volume rogné par la remise consentie)', () => {
    const etat = partieDeTest()
    const bornes = bornesClientGCDepuisEtat(etat)
    const { etat: apres } = resoudreTour(etat, {
      signerToutParapheur: true,
      contratGrandCompte: { remiseExigeePct: 0.9, delaiPaiementJours: 900 },
    })
    const effet = apres.effetsActifs.find((ef) => ef.evenementId === 'nego-grand-compte')
    expect(effet).toBeDefined()
    expect(effet!.type).toBe('DEMANDE_MULT')
    expect(effet!.facteur).toBeGreaterThan(1)
    // Bonus max 15 % (design), rogné par la remise clampée à la borne moteur.
    expect(effet!.facteur).toBeCloseTo(1 + 0.15 * (1 - bornes.remiseMaxPct), 10)
  })

  it('sans segment B2B : dossier classé sans suite, aucun effet posé', () => {
    const etat = partieDeTest()
    etat.segments = etat.segments.map((s) => ({ ...s, b2b: false }))
    const { etat: apres, rapport } = resoudreTour(etat, {
      signerToutParapheur: true,
      contratGrandCompte: { remiseExigeePct: 0.05, delaiPaiementJours: 45 },
    })
    expect(apres.effetsActifs.some((ef) => ef.evenementId === 'nego-grand-compte')).toBe(false)
    expect(rapport.alertes.some((a) => a.includes('sans suite'))).toBe(true)
  })
})

describe('reponseInterview — delta re-clampé dans bornesInterview, réputation dans [0, 5]', () => {
  it('un delta forgé à +999 ne monte que de la borne moteur', () => {
    const etat = partieDeTest()
    const bornes = bornesInterviewDepuisEtat(etat)
    const avant = etat.entreprise.reputation
    const { etat: apres } = resoudreTour(etat, {
      signerToutParapheur: true,
      reponseInterview: { deltaReputation: 999 },
    })
    expect(apres.entreprise.reputation).toBeCloseTo(avant + bornes.deltaReputationMax, 10)
    expect(apres.entreprise.reputation).toBeLessThanOrEqual(5)
  })

  it('à réputation quasi nulle, un article assassin ne descend jamais sous 0', () => {
    const etat = partieDeTest()
    etat.entreprise.reputation = 0.2
    const { etat: apres } = resoudreTour(etat, {
      signerToutParapheur: true,
      reponseInterview: { deltaReputation: -999 },
    })
    expect(apres.entreprise.reputation).toBeCloseTo(0, 10)
    expect(apres.entreprise.reputation).toBeGreaterThanOrEqual(0)
  })
})

describe('demandePret.tauxAnnuel — taux négocié re-clampé dans la fourchette légale', () => {
  it('un taux d’usure forgé est ramené au plafond légal de la donnée', () => {
    const etat = partieDeTest()
    const { etat: apres } = resoudreTour(etat, {
      signerToutParapheur: true,
      demandePret: { type: 'BANCAIRE', montant: 50_000, dureeMois: 48, tauxAnnuel: 0.99 },
    })
    const pret = apres.prets.find((p) => p.type === 'BANCAIRE')
    expect(pret).toBeDefined()
    expect(pret!.tauxAnnuel).toBeCloseTo(pretBancaire.tauxMax, 10)
  })

  it('un taux cadeau est remonté au plancher légal ; sans taux, milieu de fourchette (historique)', () => {
    const cadeau = resoudreTour(partieDeTest(), {
      signerToutParapheur: true,
      demandePret: { type: 'BANCAIRE', montant: 50_000, dureeMois: 48, tauxAnnuel: 0.0001 },
    })
    expect(cadeau.etat.prets.find((p) => p.type === 'BANCAIRE')!.tauxAnnuel).toBeCloseTo(
      pretBancaire.tauxMin,
      10,
    )
    const historique = resoudreTour(partieDeTest(), {
      signerToutParapheur: true,
      demandePret: { type: 'BANCAIRE', montant: 50_000, dureeMois: 48 },
    })
    expect(historique.etat.prets.find((p) => p.type === 'BANCAIRE')!.tauxAnnuel).toBeCloseTo(
      (pretBancaire.tauxMin + pretBancaire.tauxMax) / 2,
      10,
    )
  })
})
