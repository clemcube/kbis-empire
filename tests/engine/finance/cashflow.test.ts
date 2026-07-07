// Tests P2 — échéancier mensuel aux vraies dates fiscales, paiement des échéances,
// encaissement des factures clients (déterminisme par seed, pénalités de retard).
import { describe, it, expect } from 'vitest'
import {
  anneeCivileCreation,
  echeancesDuMois,
  encaisserFactures,
  payerEcheances,
} from '../../../src/engine/finance/cashflow'
import { calcMicroSocial } from '../../../src/engine/fiscal/microSocial'
import { coutApprenti, coutEmployeur, tauxPatronal } from '../../../src/engine/fiscal/salaryCost'
import { cotisationsTNS } from '../../../src/engine/fiscal/tnsContribs'
import { acomptesIS } from '../../../src/engine/fiscal/is'
import { acreFacteurExoneration } from '../../../src/engine/social/acre'
import { penalitesRetard } from '../../../src/engine/finance/receivables'
import { createRng } from '../../../src/engine/rng'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { Echeance, EtatPartie, Facture, SegmentMarche } from '../../../src/engine/sim/state'
import { expectClose } from '../../helpers'

function creerEtat(): EtatPartie {
  return {
    version: 1,
    meta: { seed: 42, mois: 8, moisCalendaire: 8, annee: 2026, difficulte: 'REALISTE', modeRun: 'EMPIRE' },
    entreprise: {
      nom: 'Test',
      archetypeId: 'test',
      statut: 'MICRO',
      categorieMicro: 'SERVICES_BIC',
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
      loyerMensuel: 800,
      coutsFixesMensuels: 300,
      assurancesAnnuelles: 1_200,
      stocksValeur: 0,
      baseCFECommunale: 1_000,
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

function segment(patch: Partial<SegmentMarche> = {}): SegmentMarche {
  return {
    id: 'seg1',
    nom: 'PME',
    tailleUnitesMois: 100,
    sensibilitePrix: 1,
    sensibiliteReputation: 1,
    sensibiliteMarketing: 1,
    b2b: true,
    delaiPaiementJours: 30,
    probaRetardPaiement: 0,
    ...patch,
  }
}

function unique(echeances: Echeance[], type: Echeance['type']): Echeance {
  const trouvees = echeances.filter((e) => e.type === type)
  expect(trouvees, `attendu exactement 1 échéance ${type}, obtenu ${trouvees.length}`).toHaveLength(1)
  return trouvees[0]!
}

describe('echeancesDuMois — loyer, charges fixes, assurance', () => {
  it('jour 1 : LOYER et CHARGES_FIXES chaque mois, pas d’ASSURANCE hors janvier', () => {
    const etat = creerEtat()
    const echeances = echeancesDuMois(etat)
    const loyer = unique(echeances, 'LOYER')
    expect(loyer.jour).toBe(1)
    expectClose(loyer.montant, 800, 0.01)
    const chargesFixes = unique(echeances, 'CHARGES_FIXES')
    expect(chargesFixes.jour).toBe(1)
    expectClose(chargesFixes.montant, 300, 0.01)
    expect(echeances.some((e) => e.type === 'ASSURANCE')).toBe(false)
  })

  it('en janvier : ASSURANCE annuelle au jour 1', () => {
    const etat = creerEtat()
    etat.meta = { ...etat.meta, mois: 13, moisCalendaire: 1, annee: 2027 }
    const assurance = unique(echeancesDuMois(etat), 'ASSURANCE')
    expect(assurance.jour).toBe(1)
    expectClose(assurance.montant, 1_200, 0.01)
  })
})

describe('echeancesDuMois — URSSAF micro (jour 5)', () => {
  it('micro : URSSAF = totalPrelevements du micro-social sur le CA encaissé du mois précédent', () => {
    const etat = creerEtat()
    etat.compteurs.caEncaisseMoisPrecedent = 10_000
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    expect(urssaf.jour).toBe(5)
    const attendu = calcMicroSocial({ categorie: 'SERVICES_BIC', ca: 10_000 }).totalPrelevements
    expectClose(urssaf.montant, attendu, 0.01)
  })

  it('micro avec ACRE et versement libératoire : taux réduits + VFL appliqués', () => {
    const etat = creerEtat()
    etat.compteurs.caEncaisseMoisPrecedent = 8_000
    etat.entreprise.acreMoisRestants = 3
    etat.entreprise.vflActive = true
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    const attendu = calcMicroSocial({
      categorie: 'SERVICES_BIC',
      ca: 8_000,
      acre: true,
      versementLiberatoire: true,
    }).totalPrelevements
    expectClose(urssaf.montant, attendu, 0.01)
  })

  it('micro avec CA du mois précédent nul : aucune échéance URSSAF (montant 0 ignoré)', () => {
    const etat = creerEtat()
    expect(echeancesDuMois(etat).some((e) => e.type === 'URSSAF')).toBe(false)
  })
})

describe('echeancesDuMois — URSSAF société/EI réel (jour 5)', () => {
  it('EURL à l’IS, 2 salariés + fondateur TNS : charges patronales + salariales + TNS/12', () => {
    const etat = creerEtat()
    etat.entreprise = {
      ...etat.entreprise,
      statut: 'EURL',
      categorieMicro: null,
      regimeImposition: 'IS',
    }
    etat.fondateur.remunerationMensuelle = 2_000
    etat.salaries = [
      { id: 'S1', poste: 'Ouvrier', brutMensuel: 2_000, contrat: 'CDI', anneeContratApprenti: null, moisEmbauche: 2, productiviteUnitesMois: 50 },
      { id: 'S2', poste: 'Technicien', brutMensuel: 2_500, contrat: 'CDD', anneeContratApprenti: null, moisEmbauche: 3, productiviteUnitesMois: 60 },
    ]
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    expect(urssaf.jour).toBe(5)
    const c1 = coutEmployeur({ brutMensuel: 2_000, effectif: 2 })
    const c2 = coutEmployeur({ brutMensuel: 2_500, effectif: 2 })
    const tns = cotisationsTNS({ revenuNet: 24_000, facteurAcre: 0 }).total / 12
    const attendu =
      c1.chargesPatronales + c1.chargesSalariales + c2.chargesPatronales + c2.chargesSalariales + tns
    expectClose(urssaf.montant, attendu, 0.01)
  })

  it('fondateur TNS à rémunération nulle : cotisations minimales annuelles / 12', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'EURL', categorieMicro: null, regimeImposition: 'IS' }
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    expectClose(urssaf.montant, LEGAL_FR_2026.tns.cotisationsMinimalesAnnuelles / 12, 0.01)
  })

  it('fondateur TNS avec ACRE : facteur d’exonération appliqué', () => {
    const etat = creerEtat()
    etat.entreprise = {
      ...etat.entreprise,
      statut: 'EURL',
      categorieMicro: null,
      regimeImposition: 'IS',
      acreMoisRestants: 6,
    }
    etat.fondateur.remunerationMensuelle = 2_000
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    const facteur = acreFacteurExoneration({ revenuAnnuelEstime: 24_000, moisDepuisCreation: 7 })
    expect(facteur).toBe(1)
    const attendu = cotisationsTNS({ revenuNet: 24_000, facteurAcre: facteur }).total / 12
    expectClose(urssaf.montant, attendu, 0.01)
  })

  it('SASU assimilé salarié : cotisations = net versé × chargesSurNetDefaut ; 0 rému = 0 cotisation', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'SASU', categorieMicro: null, regimeImposition: 'IS' }
    etat.fondateur.remunerationMensuelle = 3_000
    const urssaf = unique(echeancesDuMois(etat), 'URSSAF')
    expectClose(urssaf.montant, 3_000 * LEGAL_FR_2026.assimileSalarie.chargesSurNetDefaut, 0.01)

    etat.fondateur.remunerationMensuelle = 0
    expect(echeancesDuMois(etat).some((e) => e.type === 'URSSAF')).toBe(false)
  })

  it('apprenti : charges via coutApprenti + courbe patronale ; salaire net apprenti au jour 28', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'SASU', categorieMicro: null, regimeImposition: 'IS' }
    etat.salaries = [
      { id: 'A1', poste: 'Apprenti', brutMensuel: 0, contrat: 'APPRENTI', anneeContratApprenti: 1, moisEmbauche: 2, productiviteUnitesMois: 20 },
    ]
    const echeances = echeancesDuMois(etat)
    const apprenti = coutApprenti({ anneeContrat: 1, effectif: 1 })
    const urssaf = unique(echeances, 'URSSAF')
    expectClose(
      urssaf.montant,
      apprenti.chargesSalariales + apprenti.remunerationBrute * tauxPatronal(apprenti.remunerationBrute),
      0.01,
    )
    const salaires = unique(echeances, 'SALAIRES')
    expect(salaires.jour).toBe(28)
    expectClose(salaires.montant, apprenti.remunerationBrute - apprenti.chargesSalariales, 0.01)
  })
})

describe('echeancesDuMois — acomptes IS (le 15 des mois 3/6/9/12)', () => {
  it('présent aux mois 3/6/9/12 avec isN1 ≥ seuil, montant = isN1/4 au jour 15', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'SASU', categorieMicro: null, regimeImposition: 'IS' }
    etat.compteurs.isN1 = 8_000
    for (const moisCalendaire of [3, 6, 9, 12]) {
      etat.meta = { ...etat.meta, moisCalendaire }
      const acompte = unique(
        echeancesDuMois(etat).filter((e) => e.type === 'ACOMPTE_IS'),
        'ACOMPTE_IS',
      )
      expect(acompte.jour).toBe(15)
      expectClose(acompte.montant, acomptesIS(8_000)[0]!.montant, 0.01)
      expectClose(acompte.montant, 2_000, 0.01)
    }
  })

  it('absent hors mois 3/6/9/12', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'SASU', categorieMicro: null, regimeImposition: 'IS' }
    etat.compteurs.isN1 = 8_000
    for (const moisCalendaire of [1, 2, 4, 5, 7, 8, 10, 11]) {
      etat.meta = { ...etat.meta, moisCalendaire }
      expect(echeancesDuMois(etat).some((e) => e.type === 'ACOMPTE_IS')).toBe(false)
    }
  })

  it('absent si isN1 sous le seuil de dispense', () => {
    const etat = creerEtat()
    etat.entreprise = { ...etat.entreprise, statut: 'SASU', categorieMicro: null, regimeImposition: 'IS' }
    etat.compteurs.isN1 = LEGAL_FR_2026.is.acomptes.dispenseSeuilISN1 - 1
    etat.meta = { ...etat.meta, moisCalendaire: 3 }
    expect(echeancesDuMois(etat).some((e) => e.type === 'ACOMPTE_IS')).toBe(false)
  })

  it('absent si le régime n’est pas l’IS', () => {
    const etat = creerEtat()
    etat.compteurs.isN1 = 8_000
    etat.meta = { ...etat.meta, moisCalendaire: 3 }
    expect(echeancesDuMois(etat).some((e) => e.type === 'ACOMPTE_IS')).toBe(false)
  })
})

describe('echeancesDuMois — CFE (15 décembre)', () => {
  it('décembre N+1 : CFE = base communale × réduction première année, jour 15', () => {
    const etat = creerEtat()
    // Création en janvier 2026 (mois de jeu 1) → décembre 2027 = mois de jeu 24.
    etat.meta = { ...etat.meta, mois: 24, moisCalendaire: 12, annee: 2027 }
    etat.compteurs.caEncaisseAnnee = 50_000
    expect(anneeCivileCreation(etat)).toBe(2026)
    const cfe = unique(echeancesDuMois(etat), 'CFE')
    expect(cfe.jour).toBe(15)
    expectClose(cfe.montant, 1_000 * LEGAL_FR_2026.cfe.reductionPremiereAnneeImposition, 0.01)
  })

  it('année de création : exonérée, aucune échéance CFE', () => {
    const etat = creerEtat()
    etat.meta = { ...etat.meta, mois: 12, moisCalendaire: 12, annee: 2026 }
    etat.compteurs.caEncaisseAnnee = 50_000
    expect(echeancesDuMois(etat).some((e) => e.type === 'CFE')).toBe(false)
  })

  it('hors décembre : aucune échéance CFE', () => {
    const etat = creerEtat()
    etat.meta = { ...etat.meta, mois: 23, moisCalendaire: 11, annee: 2027 }
    etat.compteurs.caEncaisseAnnee = 50_000
    expect(echeancesDuMois(etat).some((e) => e.type === 'CFE')).toBe(false)
  })
})

describe('echeancesDuMois — TVA (jour 20)', () => {
  it('réel normal : max(0, collectée − déductible) du mois précédent', () => {
    const etat = creerEtat()
    etat.entreprise.regimeTVA = 'REEL_NORMAL'
    etat.compteurs.tvaCollecteeMoisPrecedent = 4_000
    etat.compteurs.tvaDeductibleMoisPrecedent = 1_500
    const tva = unique(echeancesDuMois(etat), 'TVA')
    expect(tva.jour).toBe(LEGAL_FR_2026.tva.reelNormal.jourEcheanceDefaut)
    expectClose(tva.montant, 2_500, 0.01)
  })

  it('réel normal avec déductible > collectée : aucune échéance (crédit non modélisé ici)', () => {
    const etat = creerEtat()
    etat.entreprise.regimeTVA = 'REEL_NORMAL'
    etat.compteurs.tvaCollecteeMoisPrecedent = 1_000
    etat.compteurs.tvaDeductibleMoisPrecedent = 2_500
    expect(echeancesDuMois(etat).some((e) => e.type === 'TVA')).toBe(false)
  })

  it('réel simplifié : acomptes en juillet (55 %) et décembre (40 %) de la TVA nette N-1', () => {
    const etat = creerEtat()
    etat.entreprise.regimeTVA = 'REEL_SIMPLIFIE'
    etat.compteurs.tvaNetteDueN1 = 6_000

    etat.meta = { ...etat.meta, moisCalendaire: 7 }
    const juillet = unique(echeancesDuMois(etat), 'TVA')
    expectClose(juillet.montant, 0.55 * 6_000, 0.01)

    etat.meta = { ...etat.meta, mois: 12, moisCalendaire: 12 }
    const decembre = unique(echeancesDuMois(etat), 'TVA')
    expectClose(decembre.montant, 0.4 * 6_000, 0.01)

    etat.meta = { ...etat.meta, mois: 8, moisCalendaire: 8 }
    expect(echeancesDuMois(etat).some((e) => e.type === 'TVA')).toBe(false)
  })

  it('franchise en base : aucune échéance TVA', () => {
    const etat = creerEtat()
    etat.compteurs.tvaCollecteeMoisPrecedent = 4_000
    expect(echeancesDuMois(etat).some((e) => e.type === 'TVA')).toBe(false)
  })
})

describe('echeancesDuMois — prêts, pénalités, salaires, tri', () => {
  it('jour 10 : une échéance PRET par prêt actif, les prêts soldés sont ignorés', () => {
    const etat = creerEtat()
    etat.prets = [
      { id: 'P1', type: 'BANCAIRE', principalRestant: 20_000, tauxAnnuel: 0.04, mensualite: 500, moisRestants: 40 },
      { id: 'P2', type: 'HONNEUR', principalRestant: 0, tauxAnnuel: 0, mensualite: 200, moisRestants: 0 },
    ]
    const prets = echeancesDuMois(etat).filter((e) => e.type === 'PRET')
    expect(prets).toHaveLength(1)
    expect(prets[0]!.jour).toBe(10)
    expectClose(prets[0]!.montant, 500, 0.01)
  })

  it('jour 25 : chaque pénalité en attente devient une échéance PENALITE', () => {
    const etat = creerEtat()
    etat.compteurs.penalitesEnAttente = [
      { libelle: 'Majoration retard TVA', montant: 250 },
      { libelle: 'Pénalité déclaration manquante', montant: 60 },
    ]
    const penalites = echeancesDuMois(etat).filter((e) => e.type === 'PENALITE')
    expect(penalites).toHaveLength(2)
    expect(penalites.every((e) => e.jour === 25)).toBe(true)
    expectClose(penalites[0]!.montant + penalites[1]!.montant, 310, 0.01)
  })

  it('jour 28 : rémunération du fondateur ; résultat trié par jour croissant, aucun montant nul', () => {
    const etat = creerEtat()
    etat.fondateur.remunerationMensuelle = 1_500
    etat.compteurs.caEncaisseMoisPrecedent = 5_000
    etat.prets = [
      { id: 'P1', type: 'HONNEUR', principalRestant: 5_000, tauxAnnuel: 0, mensualite: 200, moisRestants: 25 },
    ]
    const echeances = echeancesDuMois(etat)
    const remu = unique(echeances, 'REMUNERATION_FONDATEUR')
    expect(remu.jour).toBe(28)
    expectClose(remu.montant, 1_500, 0.01)
    for (let i = 1; i < echeances.length; i++) {
      expect(echeances[i]!.jour).toBeGreaterThanOrEqual(echeances[i - 1]!.jour)
    }
    expect(echeances.every((e) => e.montant > 0)).toBe(true)
  })
})

describe('payerEcheances', () => {
  const e = (jour: number, montant: number): Echeance => ({
    jour,
    libelle: `échéance J${jour}`,
    type: 'AUTRE',
    montant,
  })

  it('sans découvert : une grosse échéance impayée n’empêche pas les suivantes plus petites', () => {
    const r = payerEcheances({ treso: 1_000, echeances: [e(5, 800), e(10, 600), e(20, 100)], decouvertAutorise: 0 })
    expect(r.payees.map((x) => x.montant)).toEqual([800, 100])
    expect(r.impayees.map((x) => x.montant)).toEqual([600])
    expectClose(r.tresoFinale, 100, 0.01)
  })

  it('avec découvert : paye jusqu’à la limite exacte du découvert autorisé', () => {
    const r = payerEcheances({ treso: 1_000, echeances: [e(5, 800), e(10, 600), e(20, 100)], decouvertAutorise: 500 })
    expect(r.impayees).toHaveLength(0)
    expectClose(r.tresoFinale, -500, 0.01)
  })

  it('trie par jour avant de payer et ne mute pas le tableau d’entrée', () => {
    const echeances = [e(20, 100), e(5, 800), e(10, 600)]
    const r = payerEcheances({ treso: 850, echeances, decouvertAutorise: 0 })
    expect(r.payees.map((x) => x.jour)).toEqual([5])
    expect(r.impayees.map((x) => x.jour)).toEqual([10, 20])
    expect(echeances.map((x) => x.jour)).toEqual([20, 5, 10])
  })
})

describe('encaisserFactures', () => {
  it('probabilité de retard nulle : facture due encaissée, TTC et TVA collectée corrects', () => {
    const f = facture()
    const r = encaisserFactures({ factures: [f], moisCourant: 2, segments: [segment()], rng: createRng(1) })
    expect(r.factures[0]!.payee).toBe(true)
    expectClose(r.totalTTC, 1_200, 0.01)
    expectClose(r.tvaCollectee, 200, 0.01)
    expect(r.lignes).toHaveLength(1)
    expect(f.payee).toBe(false) // l'entrée n'est pas mutée
  })

  it('probabilité de retard 1 : facture non payée, +30 jours et étape de relance mise à jour', () => {
    const f = facture()
    const r = encaisserFactures({
      factures: [f],
      moisCourant: 2,
      segments: [segment({ probaRetardPaiement: 1 })],
      rng: createRng(1),
    })
    expect(r.factures[0]!.payee).toBe(false)
    expect(r.factures[0]!.retardJours).toBe(30)
    expect(r.factures[0]!.etapeRelance).toBe('MISE_EN_DEMEURE') // 30 j ≥ seuil mise en demeure
    expect(r.totalTTC).toBe(0)
    expect(f.retardJours).toBe(0) // l'entrée n'est pas mutée
  })

  it('facture payée en retard : pénalités de retard (assises sur le TTC) encaissées en plus', () => {
    const f = facture({ retardJours: 60, etapeRelance: 'INJONCTION' })
    const r = encaisserFactures({ factures: [f], moisCourant: 4, segments: [segment()], rng: createRng(1) })
    const penalites = penalitesRetard({ montant: 1_200, joursRetard: 60 }).total
    expect(r.lignes).toHaveLength(2)
    expectClose(r.totalTTC, 1_200 + penalites, 0.01)
    expectClose(r.tvaCollectee, 200, 0.01) // pas de TVA sur les pénalités
  })

  it('factures non échues ou déjà payées : intactes, aucun encaissement', () => {
    const pasEchue = facture({ id: 'F2', moisEcheance: 5 })
    const dejaPayee = facture({ id: 'F3', payee: true })
    const r = encaisserFactures({
      factures: [pasEchue, dejaPayee],
      moisCourant: 2,
      segments: [segment()],
      rng: createRng(1),
    })
    expect(r.factures[0]).toEqual(pasEchue)
    expect(r.factures[1]).toEqual(dejaPayee)
    expect(r.totalTTC).toBe(0)
    expect(r.lignes).toHaveLength(0)
  })

  it('déterministe : même seed ⇒ mêmes encaissements, mêmes retards', () => {
    const factures = Array.from({ length: 10 }, (_, i) =>
      facture({ id: `F${i}`, montantHT: 500 + 100 * i }),
    )
    const segments = [segment({ probaRetardPaiement: 0.5 })]
    const r1 = encaisserFactures({ factures, moisCourant: 2, segments, rng: createRng(42) })
    const r2 = encaisserFactures({ factures, moisCourant: 2, segments, rng: createRng(42) })
    expect(r1).toEqual(r2)
    expect(r1.factures.some((f) => f.payee)).toBe(true)
    expect(r1.factures.some((f) => !f.payee)).toBe(true)
  })

  it('segment introuvable : probabilité de retard par défaut ≈ 10 %', () => {
    const factures = Array.from({ length: 300 }, (_, i) =>
      facture({ id: `F${i}`, segmentId: 'inconnu' }),
    )
    const r = encaisserFactures({ factures, moisCourant: 2, segments: [], rng: createRng(7) })
    const payees = r.factures.filter((f) => f.payee).length
    expect(payees).toBeGreaterThanOrEqual(255)
    expect(payees).toBeLessThanOrEqual(285)
  })

  it('totalTTC = somme des lignes de flux (factures + pénalités)', () => {
    const factures = [facture({ id: 'F1' }), facture({ id: 'F2', retardJours: 45 })]
    const r = encaisserFactures({ factures, moisCourant: 3, segments: [segment()], rng: createRng(3) })
    const sommeLignes = r.lignes.reduce((s, l) => s + l.montant, 0)
    expectClose(r.totalTTC, sommeLignes, 0.001)
  })
})
