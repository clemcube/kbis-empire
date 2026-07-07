// Tests du moteur d'événements : tirage déterministe, filtres de tags, application pure des effets.

import { describe, expect, it } from 'vitest'
import { createRng } from '../../../src/engine/rng'
import {
  appliquerEffets,
  multiplicateurActif,
  purgerEffetsExpires,
  tirerEvenements,
  type EvenementDef,
} from '../../../src/engine/events/eventEngine'
import { EVENTS_ACTES_1_2 } from '../../../src/data/events'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { EtatPartie, Facture, Salarie } from '../../../src/engine/sim/state'
import { expectClose } from '../../helpers'

// ————————————————————————————————— Fabriques de test —————————————————————————————————

function creerEtat(patch?: Partial<EtatPartie>): EtatPartie {
  const base: EtatPartie = {
    version: 1,
    meta: { seed: 42, mois: 3, moisCalendaire: 3, annee: 2026, difficulte: 'REALISTE', modeRun: 'EMPIRE' },
    entreprise: {
      nom: 'Atelier Témoin',
      archetypeId: 'freelance-dev',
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
      loyerMensuel: 0,
      coutsFixesMensuels: 200,
      assurancesAnnuelles: 300,
      stocksValeur: 0,
      baseCFECommunale: 1000,
      decouvertAutorise: 0,
      capaciteUnitesFondateur: 40,
    },
    fondateur: {
      remunerationMensuelle: 0,
      partsFiscales: 1,
      energie: 80,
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
      caFactureAnnee: 20_000,
      caEncaisseAnnee: 18_000,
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
  return { ...base, ...patch }
}

function creerFacture(id: string, payee = false): Facture {
  return {
    id,
    montantHT: 1000,
    tauxTVA: 0,
    moisEmission: 2,
    moisEcheance: 4,
    payee,
    retardJours: 0,
    etapeRelance: 'AUCUNE',
    segmentId: 'seg-1',
  }
}

function creerSalaries(nombre: number): Salarie[] {
  return Array.from({ length: nombre }, (_, i) => ({
    id: `sal-${i}`,
    poste: 'Opérateur',
    brutMensuel: 2000,
    contrat: 'CDI' as const,
    anneeContratApprenti: null,
    moisEmbauche: 1,
    productiviteUnitesMois: 30,
  }))
}

function defTest(patch?: Partial<EvenementDef>): EvenementDef {
  return {
    id: 'test-evt',
    titre: 'Événement de test',
    expediteur: 'Le laboratoire de tests',
    corps: 'Corps de test suffisamment développé pour ressembler à un vrai courrier administratif.',
    tags: { actes: [1, 2] },
    poids: 100,
    unique: false,
    negatif: false,
    choix: [{ libelle: 'Accuser réception', effets: [] }],
    ...patch,
  }
}

function idsTires(etat: EtatPartie, defs: EvenementDef[], seed: number): string[] {
  return tirerEvenements({ etat, defs, rng: createRng(seed), multPoidsNegatifs: 1 }).map((d) => d.id)
}

// ————————————————————————————————— Tirage —————————————————————————————————

describe('tirerEvenements', () => {
  it('est déterministe : même seed ⇒ mêmes événements, dans le même ordre', () => {
    const etat = creerEtat()
    for (const seed of [1, 7, 99, 12345]) {
      expect(idsTires(etat, EVENTS_ACTES_1_2, seed)).toEqual(idsTires(etat, EVENTS_ACTES_1_2, seed))
    }
  })

  it('ne tire jamais plus de 2 événements hors dates exactes, et jamais de doublon', () => {
    const etat = creerEtat()
    for (let seed = 1; seed <= 150; seed++) {
      const ids = idsTires(etat, EVENTS_ACTES_1_2, seed)
      expect(ids.length).toBeLessThanOrEqual(2)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('tire TOUJOURS un événement dont la dateExacte correspond au mois courant', () => {
    const etat = creerEtat({ meta: { ...creerEtat().meta, moisCalendaire: 9, annee: 2026 } })
    for (let seed = 1; seed <= 30; seed++) {
      expect(idsTires(etat, EVENTS_ACTES_1_2, seed)).toContain('facturation-electronique')
    }
  })

  it('exclut un événement à dateExacte les autres mois', () => {
    const etat = creerEtat() // mars 2026
    for (let seed = 1; seed <= 60; seed++) {
      expect(idsTires(etat, EVENTS_ACTES_1_2, seed)).not.toContain('facturation-electronique')
    }
  })

  it('ne retire jamais un événement unique déjà vu', () => {
    const etat = creerEtat({
      meta: { ...creerEtat().meta, moisCalendaire: 9, annee: 2026 },
      evenementsVus: ['facturation-electronique'],
    })
    for (let seed = 1; seed <= 30; seed++) {
      expect(idsTires(etat, EVENTS_ACTES_1_2, seed)).not.toContain('facturation-electronique')
    }
  })

  it('filtre par score de légalité (scoreLegaliteMax)', () => {
    const defs = [defTest({ id: 'delation', tags: { actes: [1, 2], scoreLegaliteMax: 70 } })]
    const etatIrreprochable = creerEtat({ scoreLegalite: 100 })
    const etatBorderline = creerEtat({ scoreLegalite: 50 })
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etatIrreprochable, defs, seed)).toEqual([])
      tirages += idsTires(etatBorderline, defs, seed).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('filtre par archétype', () => {
    const defs = [defTest({ id: 'ecom-only', tags: { actes: [1, 2], archetypes: ['ecom'] } })]
    const etatFreelance = creerEtat()
    const etatEcom = creerEtat({ entreprise: { ...creerEtat().entreprise, archetypeId: 'ecom' } })
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etatFreelance, defs, seed)).toEqual([])
      tirages += idsTires(etatEcom, defs, seed).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("filtre par acte, dérivé de l'effectif (< 10 salariés → acte 1, sinon acte 2)", () => {
    const defs = [defTest({ id: 'acte2-only', tags: { actes: [2] } })]
    const etatActe1 = creerEtat({ salaries: creerSalaries(9) })
    const etatActe2 = creerEtat({ salaries: creerSalaries(10) })
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etatActe1, defs, seed)).toEqual([])
      tirages += idsTires(etatActe2, defs, seed).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('filtre par régime de TVA', () => {
    const defs = [defTest({ id: 'tva-reel', tags: { actes: [1, 2], regimesTVA: ['REEL_NORMAL'] } })]
    const etatFranchise = creerEtat()
    const etatReel = creerEtat({ entreprise: { ...creerEtat().entreprise, regimeTVA: 'REEL_NORMAL' } })
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etatFranchise, defs, seed)).toEqual([])
      tirages += idsTires(etatReel, defs, seed).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('sur-pondère les événements négatifs via multPoidsNegatifs', () => {
    const defs = [
      defTest({ id: 'gentil', negatif: false, poids: 10 }),
      defTest({ id: 'mechant', negatif: true, poids: 10 }),
    ]
    const etat = creerEtat()
    let mechants = 0
    let total = 0
    for (let seed = 1; seed <= 300; seed++) {
      const ids = tirerEvenements({ etat, defs, rng: createRng(seed), multPoidsNegatifs: 9 }).map((d) => d.id)
      total += ids.length
      mechants += ids.filter((id) => id === 'mechant').length
    }
    expect(total).toBeGreaterThan(0)
    expect(mechants / total).toBeGreaterThan(0.6)
  })
})

// ————————————————————————————————— Application des effets —————————————————————————————————

describe('appliquerEffets', () => {
  it("est pure : l'état d'entrée n'est jamais muté", () => {
    const etat = creerEtat({ factures: [creerFacture('f1'), creerFacture('f2')] })
    const instantane = JSON.stringify(etat)
    appliquerEffets({
      etat,
      effets: [
        { type: 'TRESO_DELTA', montant: 500 },
        { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 2 },
        { type: 'CLIENT_RETARD', ratioFactures: 1, joursRetard: 30 },
        { type: 'CA_DISSIMULE', montant: 1000 },
        { type: 'CONTROLE_URSSAF' },
      ],
      rng: createRng(1),
    })
    expect(JSON.stringify(etat)).toBe(instantane)
  })

  it('TRESO_DELTA et DEPENSE ajustent la trésorerie et produisent des lignes de flux', () => {
    const { etat, lignes } = appliquerEffets({
      etat: creerEtat(),
      effets: [
        { type: 'TRESO_DELTA', montant: 500 },
        { type: 'DEPENSE', libelle: 'Réparation du monte-charge', montant: 800 },
      ],
      rng: createRng(1),
    })
    expect(etat.treso).toBe(10_000 + 500 - 800)
    expect(lignes).toEqual([
      { libelle: 'Événement — encaissement exceptionnel', montant: 500 },
      { libelle: 'Réparation du monte-charge', montant: -800 },
    ])
  })

  it('TRESO_DELTA_PCT_CA_ANNUEL est assis sur le CA facturé de l’année', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'TRESO_DELTA_PCT_CA_ANNUEL', pct: 0.01 }],
      rng: createRng(1),
    })
    expectClose(etat.treso, 10_000 + 0.01 * 20_000)
  })

  it('DEMANDE_MULT enregistre un effet actif borné dans le temps, qui expire puis se purge', () => {
    const applique = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 2 }],
      rng: createRng(1),
      evenementId: 'test-evt',
    }).etat
    expect(applique.effetsActifs).toEqual([
      { evenementId: 'test-evt', type: 'DEMANDE_MULT', facteur: 1.2, moisFin: 5 },
    ])
    expect(multiplicateurActif(applique, 'DEMANDE_MULT')).toBeCloseTo(1.2)
    expect(multiplicateurActif(applique, 'COUT_MULT')).toBe(1)

    const plusTard = { ...applique, meta: { ...applique.meta, mois: 5 } }
    expect(multiplicateurActif(plusTard, 'DEMANDE_MULT')).toBe(1)
    const purge = purgerEffetsExpires(plusTard)
    expect(purge.effetsActifs).toEqual([])
    expect(plusTard.effetsActifs.length).toBe(1) // purge pure : l'entrée est intacte
  })

  it('les multiplicateurs de même type se composent en produit', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(),
      effets: [
        { type: 'COUT_MULT', facteur: 1.1, moisDuree: 3 },
        { type: 'COUT_MULT', facteur: 1.05, moisDuree: 2 },
      ],
      rng: createRng(1),
    })
    expect(multiplicateurActif(etat, 'COUT_MULT')).toBeCloseTo(1.1 * 1.05)
  })

  it('CLIENT_RETARD décale l’échéance des factures impayées, sans toucher les payées', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat({ factures: [creerFacture('f1'), creerFacture('f2'), creerFacture('f3', true)] }),
      effets: [{ type: 'CLIENT_RETARD', ratioFactures: 1, joursRetard: 30 }],
      rng: createRng(1),
    })
    const parId = (id: string) => etat.factures.find((f) => f.id === id)!
    expect(parId('f1').moisEcheance).toBe(5)
    expect(parId('f2').moisEcheance).toBe(5)
    expect(parId('f3').moisEcheance).toBe(4)
  })

  it('CA_DISSIMULE crédite la trésorerie MAIS trace CA, cotisations et TVA éludées', () => {
    const base = creerEtat()
    const { etat } = appliquerEffets({
      etat: base,
      effets: [{ type: 'CA_DISSIMULE', montant: 1000 }],
      rng: createRng(1),
    })
    expect(etat.treso).toBe(11_000)
    expect(etat.irregularites.caDissimule).toBe(1000)
    expectClose(etat.irregularites.cotisationsEludees, 1000 * LEGAL_FR_2026.micro.cotisations.SERVICES_BIC)
    expect(etat.irregularites.tvaEludee).toBe(0) // franchise en base : pas de TVA éludée

    const reel = creerEtat({ entreprise: { ...base.entreprise, regimeTVA: 'REEL_NORMAL' } })
    const { etat: etatReel } = appliquerEffets({
      etat: reel,
      effets: [{ type: 'CA_DISSIMULE', montant: 1000 }],
      rng: createRng(1),
    })
    expectClose(etatReel.irregularites.tvaEludee, 1000 * LEGAL_FR_2026.tva.taux.NORMAL)
  })

  it('COTISATIONS_ELUDEES et TVA_ELUDEE incrémentent les compteurs sans mouvement de trésorerie', () => {
    const { etat, lignes } = appliquerEffets({
      etat: creerEtat(),
      effets: [
        { type: 'COTISATIONS_ELUDEES', montant: 700 },
        { type: 'TVA_ELUDEE', montant: 300 },
      ],
      rng: createRng(1),
    })
    expect(etat.treso).toBe(10_000)
    expect(etat.irregularites.cotisationsEludees).toBe(700)
    expect(etat.irregularites.tvaEludee).toBe(300)
    expect(lignes).toEqual([])
  })

  it('CONTROLE_URSSAF avec irrégularités : redressement majoré + intérêts, compteur remis à zéro', () => {
    const { etat, lignes } = appliquerEffets({
      etat: creerEtat({ irregularites: { cotisationsEludees: 1000, tvaEludee: 0, caDissimule: 0 } }),
      effets: [{ type: 'CONTROLE_URSSAF' }],
      rng: createRng(1),
    })
    const attendu =
      1000 * (1 + LEGAL_FR_2026.controles.majorations.manquementDelibere) +
      1000 * LEGAL_FR_2026.controles.interetRetardMensuel * 12
    expectClose(etat.treso, 10_000 - attendu)
    expect(etat.irregularites.cotisationsEludees).toBe(0)
    expect(lignes).toHaveLength(1)
    expectClose(lignes[0]!.montant, -attendu)
  })

  it('CONTROLE_URSSAF blanc : énergie −5, score de légalité +2, trésorerie intacte', () => {
    const { etat, lignes } = appliquerEffets({
      etat: creerEtat({ scoreLegalite: 90 }),
      effets: [{ type: 'CONTROLE_URSSAF' }],
      rng: createRng(1),
    })
    expect(etat.treso).toBe(10_000)
    expect(etat.fondateur.energie).toBe(75)
    expect(etat.scoreLegalite).toBe(92)
    expect(lignes).toEqual([])
  })

  it('CONTROLE_FISCAL : redresse TVA éludée + impôt sur le CA dissimulé, remet les deux compteurs à zéro', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat({ irregularites: { cotisationsEludees: 400, tvaEludee: 500, caDissimule: 2000 } }),
      effets: [{ type: 'CONTROLE_FISCAL' }],
      rng: createRng(1),
    })
    const base = 500 + 2000 * LEGAL_FR_2026.is.tauxNormal
    const attendu =
      base * (1 + LEGAL_FR_2026.controles.majorations.manquementDelibere) +
      base * LEGAL_FR_2026.controles.interetRetardMensuel * 12
    expectClose(etat.treso, 10_000 - attendu)
    expect(etat.irregularites.tvaEludee).toBe(0)
    expect(etat.irregularites.caDissimule).toBe(0)
    expect(etat.irregularites.cotisationsEludees).toBe(400) // hors périmètre du fisc
  })

  it('borne réputation (0-5), énergie (0-100) et score de légalité (0-100)', () => {
    const base = creerEtat({ scoreLegalite: 99 })
    base.entreprise.reputation = 4.9
    base.fondateur.energie = 3
    const { etat } = appliquerEffets({
      etat: base,
      effets: [
        { type: 'REPUTATION_DELTA', delta: 0.4 },
        { type: 'ENERGIE_DELTA', delta: -10 },
        { type: 'SCORE_LEGALITE_DELTA', delta: 5 },
      ],
      rng: createRng(1),
    })
    expect(etat.entreprise.reputation).toBe(5)
    expect(etat.fondateur.energie).toBe(0)
    expect(etat.scoreLegalite).toBe(100)
  })
})
