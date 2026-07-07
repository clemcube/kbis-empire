// Tests P2 — BFR (stocks + créances clients TTC) et projection naïve de trésorerie.
import { describe, it, expect } from 'vitest'
import { calculerBFR, projectionTreso } from '../../../src/engine/finance/bfr'
import type { EtatPartie, Facture, RapportMensuel } from '../../../src/engine/sim/state'
import { expectClose } from '../../helpers'

function creerEtat(): EtatPartie {
  return {
    version: 1,
    meta: { seed: 1, mois: 6, moisCalendaire: 6, annee: 2026, difficulte: 'REALISTE', modeRun: 'EMPIRE' },
    entreprise: {
      nom: 'Test',
      archetypeId: 'test',
      statut: 'MICRO',
      categorieMicro: 'VENTES',
      regimeImposition: 'IR_MICRO',
      regimeTVA: 'FRANCHISE',
      vflActive: false,
      moisCreation: 1,
      acreMoisRestants: 0,
      capitalSocial: 0,
      tauxTVAVentes: 'NORMAL',
      prixVente: 100,
      prixReference: 100,
      margeBrute: 0.5,
      budgetMarketing: 0,
      reputation: 3,
      loyerMensuel: 0,
      coutsFixesMensuels: 0,
      assurancesAnnuelles: 0,
      stocksValeur: 5_000,
      baseCFECommunale: 500,
      decouvertAutorise: 0,
      capaciteUnitesFondateur: 100,
    },
    fondateur: {
      remunerationMensuelle: 0,
      partsFiscales: 1,
      energie: 100,
      areAllocationJournaliere: 0,
      areMoisRestants: 0,
      patrimoineNetPreleve: 0,
    },
    treso: 10_000,
    factures: [],
    salaries: [],
    prets: [],
    segments: [],
    concurrents: [],
    saisonnalite: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    macroCycle: 1,
    carnetCommandesUnites: 0,
    compteurs: {
      caEncaisseMoisPrecedent: 0,
      caFactureAnnee: 0,
      caEncaisseAnnee: 0,
      caN1: 0,
      tvaCollecteeMoisPrecedent: 0,
      tvaDeductibleMoisPrecedent: 0,
      tvaNetteDueN1: 0,
      isN1: 0,
      resultatCumuleAnnee: 0,
      brutsVersesMoisPrecedent: 0,
      dateFranchissementMajoreTVA: null,
      penalitesEnAttente: [],
    },
    irregularites: { cotisationsEludees: 0, tvaEludee: 0, caDissimule: 0 },
    effetsActifs: [],
    evenementsVus: [],
    evenementsEnAttente: [],
    scoreLegalite: 100,
    cessation: { active: false, moisDebut: null },
    gameOver: null,
    historique: [],
  }
}

function facture(patch: Partial<Facture> = {}): Facture {
  return {
    id: 'F1',
    montantHT: 1_000,
    tauxTVA: 0.2,
    moisEmission: 1,
    moisEcheance: 2,
    payee: false,
    retardJours: 0,
    etapeRelance: 'AUCUNE',
    segmentId: 'seg1',
    ...patch,
  }
}

function rapport(totalEncaissements: number, totalDecaissements: number): RapportMensuel {
  return {
    mois: 1,
    moisCalendaire: 1,
    annee: 2026,
    caFacture: 0,
    ventesUnites: 0,
    encaissements: [],
    decaissements: [],
    totalEncaissements,
    totalDecaissements,
    tresoDebut: 0,
    tresoFin: 0,
    partMarche: 0,
    carnetCommandesUnites: 0,
    bfr: 0,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
  }
}

describe('calculerBFR', () => {
  it('stocks + Σ TTC des factures clients impayées (les payées sont exclues)', () => {
    const etat = creerEtat()
    etat.factures = [
      facture({ id: 'F1', montantHT: 1_000, tauxTVA: 0.2 }), // 1 200 TTC
      facture({ id: 'F2', montantHT: 500, tauxTVA: 0.1 }), // 550 TTC
      facture({ id: 'F3', montantHT: 2_000, tauxTVA: 0.2, payee: true }), // exclue
    ]
    expectClose(calculerBFR(etat), 5_000 + 1_200 + 550, 0.01)
  })

  it('sans facture : BFR = valeur des stocks', () => {
    expectClose(calculerBFR(creerEtat()), 5_000, 0.01)
  })
})

describe('projectionTreso', () => {
  it('flux net moyen des 3 derniers rapports appliqué n fois', () => {
    const etat = creerEtat()
    etat.historique = [rapport(5_000, 4_000), rapport(6_000, 4_000), rapport(7_000, 4_000)]
    const projection = projectionTreso(etat, 3)
    expect(projection).toHaveLength(3)
    expectClose(projection[0]!, 12_000, 0.01)
    expectClose(projection[1]!, 14_000, 0.01)
    expectClose(projection[2]!, 16_000, 0.01)
  })

  it('ignore les rapports antérieurs aux 3 derniers', () => {
    const etat = creerEtat()
    etat.historique = [
      rapport(1_000_000, 0),
      rapport(1_000_000, 0),
      rapport(5_000, 4_000),
      rapport(6_000, 4_000),
      rapport(7_000, 4_000),
    ]
    expectClose(projectionTreso(etat, 1)[0]!, 12_000, 0.01)
  })

  it('historique de moins de 3 rapports : moyenne sur ce qui existe (flux négatif)', () => {
    const etat = creerEtat()
    etat.historique = [rapport(3_500, 4_000)]
    const projection = projectionTreso(etat, 2)
    expectClose(projection[0]!, 9_500, 0.01)
    expectClose(projection[1]!, 9_000, 0.01)
  })

  it('historique vide : projection plate à la trésorerie courante', () => {
    const projection = projectionTreso(creerEtat(), 2)
    expectClose(projection[0]!, 10_000, 0.01)
    expectClose(projection[1]!, 10_000, 0.01)
  })

  it('nMois = 0 : projection vide', () => {
    expect(projectionTreso(creerEtat(), 0)).toEqual([])
  })
})
