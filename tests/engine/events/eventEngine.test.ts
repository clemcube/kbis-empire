// Tests du moteur d'événements : tirage déterministe, filtres de tags, application pure des effets.

import { describe, expect, it } from 'vitest'
import { createRng } from '../../../src/engine/rng'
import {
  appliquerEffets,
  embargoActif,
  facteurChocChange,
  facteurGuerreDesPrix,
  multiplicateurActif,
  purgerEffetsExpires,
  tirerEvenements,
  type EtatEvenements,
  type EvenementDef,
} from '../../../src/engine/events/eventEngine'
import type { Directeur } from '../../../src/engine/org/orgchart'
import { EVENTS_ACTES_1_2, EVENTS_ACTE_3, EVENTS_ACTE_4, EVENTS_ACTE_5 } from '../../../src/data/events'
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

function idsTires(etat: EtatPartie, defs: EvenementDef[], seed: number, effectif?: number): string[] {
  return tirerEvenements({ etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif }).map((d) => d.id)
}

function creerDirecteur(poste: Directeur['poste']): Directeur {
  return {
    id: `dir-${poste.toLowerCase()}-test`,
    poste,
    nom: 'Directeur Témoin',
    brutMensuel: 6000,
    competence: 0.7,
    moisEmbauche: 1,
  }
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

  it('filtre par effectifMin : exclu à 30 salariés, éligible à 60 (paramètre effectif explicite)', () => {
    const defs = [defTest({ id: 'grande-maison', tags: { actes: [2, 3], effectifMin: 50 } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etat, defs, seed, 30)).toEqual([])
      tirages += idsTires(etat, defs, seed, 60).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("dérive l'effectif des salariés de l'état quand le paramètre effectif est omis (compat P2/P3)", () => {
    const defs = [defTest({ id: 'grande-maison', tags: { actes: [2, 3], effectifMin: 50 } })]
    const etat30 = creerEtat({ salaries: creerSalaries(30) })
    const etat60 = creerEtat({ salaries: creerSalaries(60) })
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etat30, defs, seed)).toEqual([])
      tirages += idsTires(etat60, defs, seed).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("acte 3 dérivé de l'effectif : un événement actes [3] sort à 60 salariés, jamais à 30", () => {
    const defs = [defTest({ id: 'acte3-only', tags: { actes: [3] } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etat, defs, seed, 30)).toEqual([])
      tirages += idsTires(etat, defs, seed, 60).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("nao-ouverture (pool réel) : tirable à 60 salariés, hors de portée à 30", () => {
    const defs = EVENTS_ACTE_3.filter((d) => d.id === 'nao-ouverture')
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 60; seed++) {
      expect(idsTires(etat, defs, seed, 30)).toEqual([])
      tirages += idsTires(etat, defs, seed, 60).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("acte 4 dérivé de l'effectif : un événement actes [4] sort à 300 salariés, jamais à 100", () => {
    const defs = [defTest({ id: 'acte4-only', tags: { actes: [4] } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etat, defs, seed, 100)).toEqual([])
      tirages += idsTires(etat, defs, seed, 300).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('filtre par groupeRequis : exclu sans groupe, éligible quand le paramètre groupe est vrai', () => {
    const defs = [defTest({ id: 'vie-de-groupe', tags: { actes: [4], groupeRequis: true } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      const sansGroupe = tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 300, groupe: false,
      })
      expect(sansGroupe).toEqual([])
      tirages += tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 300, groupe: true,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("dérive le groupe des filiales de l'état quand le paramètre groupe est omis (compat P5)", () => {
    const defs = [defTest({ id: 'vie-de-groupe', tags: { actes: [4], groupeRequis: true } })]
    const sansFiliale = creerEtat()
    const avecFiliale: EtatEvenements = { ...creerEtat(), filiales: [{ id: 'fil-1' }] }
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(sansFiliale, defs, seed, 300)).toEqual([])
      tirages += tirerEvenements({
        etat: avecFiliale, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 300,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("un événement sans groupeRequis reste tirable sans groupe (l'amorce du groupe doit exister)", () => {
    const defs = EVENTS_ACTE_4.filter((d) => d.id === 'banquier-affaires-cible')
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 60; seed++) {
      tirages += tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 300, groupe: false,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("acte 5 dérivé de l'effectif : un événement actes [5] sort à 1 200 salariés, jamais à 600", () => {
    const defs = [defTest({ id: 'acte5-only', tags: { actes: [5] } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(idsTires(etat, defs, seed, 600)).toEqual([])
      tirages += idsTires(etat, defs, seed, 1200).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('filtre par filialesEtrangeresRequises : exclu sans filiale étrangère, éligible quand le paramètre est vrai', () => {
    const defs = [defTest({ id: 'vie-internationale', tags: { actes: [5], filialesEtrangeresRequises: true } })]
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      const sans = tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200, filialesEtrangeres: false,
      })
      expect(sans).toEqual([])
      tirages += tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200, filialesEtrangeres: true,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("dérive les filiales étrangères de l'état quand le paramètre est omis (pays ≠ FR requis, pays absent = domestique)", () => {
    const defs = [defTest({ id: 'vie-internationale', tags: { actes: [5], filialesEtrangeresRequises: true } })]
    const sansPays: EtatEvenements = { ...creerEtat(), filiales: [{ id: 'fil-1' }] }
    const domestique: EtatEvenements = { ...creerEtat(), filiales: [{ id: 'fil-1', pays: 'FR' }] }
    const etrangere: EtatEvenements = { ...creerEtat(), filiales: [{ id: 'fil-1', pays: 'FR' }, { id: 'fil-2', pays: 'US' }] }
    let tirages = 0
    for (let seed = 1; seed <= 40; seed++) {
      expect(
        tirerEvenements({ etat: sansPays, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200 }),
      ).toEqual([])
      expect(
        tirerEvenements({ etat: domestique, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200 }),
      ).toEqual([])
      tirages += tirerEvenements({
        etat: etrangere, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it("un événement acte V sans filialesEtrangeresRequises (pool réel) reste tirable sans filiale étrangère", () => {
    const defs = EVENTS_ACTE_5.filter((d) => d.id === 'opa-hostile-concurrent')
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 60; seed++) {
      tirages += tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200, filialesEtrangeres: false,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
  })

  it('controle-pilier2 (pool réel) : hors de portée à 1 200 salariés SANS filiale étrangère, tirable avec', () => {
    const defs = EVENTS_ACTE_5.filter((d) => d.id === 'controle-pilier2')
    const etat = creerEtat()
    let tirages = 0
    for (let seed = 1; seed <= 60; seed++) {
      expect(
        tirerEvenements({
          etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200, filialesEtrangeres: false,
        }),
      ).toEqual([])
      tirages += tirerEvenements({
        etat, defs, rng: createRng(seed), multPoidsNegatifs: 1, effectif: 1200, filialesEtrangeres: true,
      }).length
    }
    expect(tirages).toBeGreaterThan(0)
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

// ————————————————————————————————— Effets acte III (P4) —————————————————————————————————

describe('appliquerEffets — effets acte III', () => {
  it("est pure sur les nouveaux effets : l'état d'entrée (climat + directeurs) n'est jamais muté", () => {
    const etat: EtatEvenements = {
      ...creerEtat(),
      climatSocial: 55,
      directeurs: [creerDirecteur('COMMERCIAL'), creerDirecteur('FINANCE')],
    }
    const instantane = JSON.stringify(etat)
    appliquerEffets({
      etat,
      effets: [
        { type: 'CLIMAT_SOCIAL_DELTA', delta: -20 },
        { type: 'GREVE', joursParMois: 6, moisDuree: 2 },
        { type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' },
        { type: 'SUBVENTION', libelle: 'Subvention test', montant: 50_000 },
        { type: 'AUDIT_CAC' },
      ],
      rng: createRng(1),
    })
    expect(JSON.stringify(etat)).toBe(instantane)
  })

  it('CLIMAT_SOCIAL_DELTA part du défaut 70 quand le champ est absent, et reste borné 0-100', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -10 }],
      rng: createRng(1),
    })
    expect(etat.climatSocial).toBe(60)

    const { etat: plafonne } = appliquerEffets({
      etat: { ...creerEtat(), climatSocial: 95 },
      effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: 15 }],
      rng: createRng(1),
    })
    expect(plafonne.climatSocial).toBe(100)

    const { etat: plancher } = appliquerEffets({
      etat: { ...creerEtat(), climatSocial: 5 },
      effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -15 }],
      rng: createRng(1),
    })
    expect(plancher.climatSocial).toBe(0)
  })

  it('GREVE se traduit en CAPACITE_MULT de facteur 1 − jours/30, qui expire puis se purge', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'GREVE', joursParMois: 6, moisDuree: 2 }],
      rng: createRng(1),
      evenementId: 'greve-test',
    })
    expect(etat.effetsActifs).toEqual([
      { evenementId: 'greve-test', type: 'CAPACITE_MULT', facteur: 1 - 6 / 30, moisFin: 5 },
    ])
    expect(multiplicateurActif(etat, 'CAPACITE_MULT')).toBeCloseTo(0.8)

    const pendant = { ...etat, meta: { ...etat.meta, mois: 4 } }
    expect(multiplicateurActif(pendant, 'CAPACITE_MULT')).toBeCloseTo(0.8)

    const apres = { ...etat, meta: { ...etat.meta, mois: 5 } }
    expect(multiplicateurActif(apres, 'CAPACITE_MULT')).toBe(1)
    expect(purgerEffetsExpires(apres).effetsActifs).toEqual([])
  })

  it('GREVE borne le facteur à 0 même au-delà de 30 jours par mois (arrêt total, jamais négatif)', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'GREVE', joursParMois: 45, moisDuree: 1 }],
      rng: createRng(1),
    })
    expect(etat.effetsActifs[0]?.facteur).toBe(0)
  })

  it('DEPART_DIRECTEUR retire le directeur du poste visé et lui seul', () => {
    const { etat } = appliquerEffets({
      etat: {
        ...creerEtat(),
        directeurs: [creerDirecteur('COMMERCIAL'), creerDirecteur('PRODUCTION'), creerDirecteur('RH')],
      },
      effets: [{ type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' }],
      rng: createRng(1),
    })
    expect(etat.directeurs?.map((d) => d.poste)).toEqual(['PRODUCTION', 'RH'])
  })

  it('DEPART_DIRECTEUR est un no-op silencieux sans organigramme (état P2/P3) ou poste vacant', () => {
    const { etat: sansOrganigramme } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'DEPART_DIRECTEUR', poste: 'FINANCE' }],
      rng: createRng(1),
    })
    expect(sansOrganigramme.directeurs).toBeUndefined()

    const { etat: posteVacant } = appliquerEffets({
      etat: { ...creerEtat(), directeurs: [creerDirecteur('RH')] },
      effets: [{ type: 'DEPART_DIRECTEUR', poste: 'FINANCE' }],
      rng: createRng(1),
    })
    expect(posteVacant.directeurs?.map((d) => d.poste)).toEqual(['RH'])
  })

  it('SUBVENTION crédite la trésorerie et produit une ligne de flux libellée', () => {
    const { etat, lignes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'SUBVENTION', libelle: 'Subvention France 2030 — premier versement', montant: 50_000 }],
      rng: createRng(1),
    })
    expect(etat.treso).toBe(60_000)
    expect(lignes).toEqual([{ libelle: 'Subvention France 2030 — premier versement', montant: 50_000 }])
  })

  it('AUDIT_CAC — certification sans réserve : score ≥ 60 et zéro irrégularité → légalité +2, aucune alerte', () => {
    const { etat, lignes, alertes } = appliquerEffets({
      etat: creerEtat({ scoreLegalite: 80 }),
      effets: [{ type: 'AUDIT_CAC' }],
      rng: createRng(1),
    })
    expect(etat.scoreLegalite).toBe(82)
    expect(alertes).toEqual([])
    expect(lignes).toEqual([])
    expect(etat.treso).toBe(10_000)
  })

  it('AUDIT_CAC — réserves sur score de légalité < 60 : légalité −5 et alerte remontée', () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat({ scoreLegalite: 50 }),
      effets: [{ type: 'AUDIT_CAC' }],
      rng: createRng(1),
    })
    expect(etat.scoreLegalite).toBe(45)
    expect(alertes).toHaveLength(1)
    expect(alertes[0]).toContain('RÉSERVES')
  })

  it('AUDIT_CAC — réserves sur irrégularités même à score irréprochable', () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat({
        scoreLegalite: 100,
        irregularites: { cotisationsEludees: 0, tvaEludee: 0, caDissimule: 2000 },
      }),
      effets: [{ type: 'AUDIT_CAC' }],
      rng: createRng(1),
    })
    expect(etat.scoreLegalite).toBe(95)
    expect(alertes).toHaveLength(1)
    // le CAC signale, il ne redresse pas : les compteurs d'irrégularités restent en l'état
    expect(etat.irregularites.caDissimule).toBe(2000)
  })
})

// ————————————————————————————————— Effets acte IV (P5) —————————————————————————————————

describe('appliquerEffets — effets acte IV', () => {
  it("est pure sur les nouveaux effets : l'état d'entrée (acquisitions + filiales) n'est jamais muté", () => {
    const etat: EtatEvenements = {
      ...creerEtat(),
      filiales: [{ id: 'fil-1' }],
      acquisitions: [{ id: 'acq-1' }, { id: 'acq-2' }],
    }
    const instantane = JSON.stringify(etat)
    appliquerEffets({
      etat,
      effets: [
        { type: 'CIBLE_MA_SURGIT' },
        { type: 'GAP_ACTIVEE', passifPct: 0.15 },
        { type: 'BRIS_COVENANT_TEST' },
        { type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.85, moisDuree: 6 },
      ],
      rng: createRng(1),
    })
    expect(JSON.stringify(etat)).toBe(instantane)
  })

  it('CIBLE_MA_SURGIT pose le flag cibleMASignalee et remonte une alerte, sans mouvement de trésorerie', () => {
    const { etat, lignes, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'CIBLE_MA_SURGIT' }],
      rng: createRng(1),
    })
    expect(etat.cibleMASignalee).toBe(true)
    expect(alertes).toHaveLength(1)
    expect(alertes[0]).toContain('cible')
    expect(lignes).toEqual([])
    expect(etat.treso).toBe(10_000)
  })

  it('GAP_ACTIVEE marque la DERNIÈRE acquisition (passifRevelePct cumulé) et remonte une alerte', () => {
    const base: EtatEvenements = {
      ...creerEtat(),
      acquisitions: [{ id: 'acq-1' }, { id: 'acq-2', passifRevelePct: 0.05 }],
    }
    const { etat, alertes } = appliquerEffets({
      etat: base,
      effets: [{ type: 'GAP_ACTIVEE', passifPct: 0.15 }],
      rng: createRng(1),
    })
    expect(etat.acquisitions?.[0]?.passifRevelePct).toBeUndefined()
    expect(etat.acquisitions?.[1]?.passifRevelePct).toBeCloseTo(0.20)
    expect(alertes).toHaveLength(1)
    expect(alertes[0]).toContain('actif-passif')
  })

  it("GAP_ACTIVEE sans acquisition : aucun crash, aucune écriture, une alerte de classement sans suite", () => {
    const { etat, lignes, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'GAP_ACTIVEE', passifPct: 0.15 }],
      rng: createRng(1),
    })
    expect(etat.acquisitions).toBeUndefined()
    expect(lignes).toEqual([])
    expect(alertes).toHaveLength(1)
    expect(alertes[0]).toContain('sans acquisition')
  })

  it('BRIS_COVENANT_TEST force la vérification du tour via covenantTestForce', () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'BRIS_COVENANT_TEST' }],
      rng: createRng(1),
    })
    expect(etat.covenantTestForce).toBe(true)
    expect(alertes.some((a) => a.includes('covenant'))).toBe(true)
  })

  it('GUERRE_DES_PRIX pose un effet actif borné dans le temps, lu par facteurGuerreDesPrix', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.85, moisDuree: 6 }],
      rng: createRng(1),
    })
    expect(etat.guerreDesPrix).toEqual({ facteurPrixConcurrents: 0.85, moisFin: 9 })
    expect(facteurGuerreDesPrix(etat)).toBeCloseTo(0.85)

    const pendant = { ...etat, meta: { ...etat.meta, mois: 8 } }
    expect(facteurGuerreDesPrix(pendant)).toBeCloseTo(0.85)

    const apres = { ...etat, meta: { ...etat.meta, mois: 9 } }
    expect(facteurGuerreDesPrix(apres)).toBe(1)
  })

  it('purgerEffetsExpires retire la guerre des prix expirée et conserve celle en cours (pur)', () => {
    const { etat } = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.9, moisDuree: 2 }],
      rng: createRng(1),
    })
    const enCours = purgerEffetsExpires(etat)
    expect(enCours.guerreDesPrix).toBeDefined()

    const expire: EtatEvenements = { ...etat, meta: { ...etat.meta, mois: 5 } }
    const purge = purgerEffetsExpires(expire)
    expect(purge.guerreDesPrix).toBeUndefined()
    expect(expire.guerreDesPrix).toBeDefined() // purge pure : l'entrée est intacte
  })

  it('une nouvelle GUERRE_DES_PRIX remplace la précédente (pas de cumul multiplicatif)', () => {
    const premiere = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.9, moisDuree: 2 }],
      rng: createRng(1),
    }).etat
    const seconde = appliquerEffets({
      etat: premiere,
      effets: [{ type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.8, moisDuree: 6 }],
      rng: createRng(1),
    }).etat
    expect(seconde.guerreDesPrix).toEqual({ facteurPrixConcurrents: 0.8, moisFin: 9 })
    expect(facteurGuerreDesPrix(seconde)).toBeCloseTo(0.8)
  })

  it("facteurGuerreDesPrix vaut 1 sur un état P2/P3 qui n'a jamais connu de guerre des prix", () => {
    expect(facteurGuerreDesPrix(creerEtat())).toBe(1)
  })
})

// ————————————————————————————————— Effets acte V (P8) —————————————————————————————————

describe('appliquerEffets — effets acte V', () => {
  it("est pure sur les six nouveaux effets : l'état d'entrée n'est jamais muté", () => {
    const etat: EtatEvenements = {
      ...creerEtat(),
      filiales: [{ id: 'fil-1', pays: 'US' }],
      chocsChange: [{ pays: 'PL', facteur: 1.05, moisFin: 10 }],
      embargos: [{ pays: 'MA', moisFin: 10 }],
    }
    const instantane = JSON.stringify(etat)
    appliquerEffets({
      etat,
      effets: [
        { type: 'OPA_HOSTILE_LANCEE' },
        { type: 'PROFIT_WARNING_EXIGE' },
        { type: 'CONTROLE_PILIER2' },
        { type: 'CONTROLE_PRIX_TRANSFERT' },
        { type: 'CHOC_CHANGE', pays: 'US', facteur: 0.88, moisDuree: 6 },
        { type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 },
      ],
      rng: createRng(1),
    })
    expect(JSON.stringify(etat)).toBe(instantane)
  })

  it('OPA_HOSTILE_LANCEE pose le flag opaHostileEnCours et remonte une alerte, sans mouvement de trésorerie', () => {
    const { etat, lignes, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'OPA_HOSTILE_LANCEE' }],
      rng: createRng(1),
    })
    expect(etat.opaHostileEnCours).toBe(true)
    expect(alertes).toHaveLength(1)
    expect(alertes[0]).toContain('offre publique')
    expect(lignes).toEqual([])
    expect(etat.treso).toBe(10_000)
  })

  it('PROFIT_WARNING_EXIGE pose le flag profitWarningExige et remonte une alerte', () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'PROFIT_WARNING_EXIGE' }],
      rng: createRng(1),
    })
    expect(etat.profitWarningExige).toBe(true)
    expect(alertes.some((a) => a.includes('avertissement sur résultats'))).toBe(true)
  })

  it('CONTROLE_PILIER2 et CONTROLE_PRIX_TRANSFERT posent leurs flags (signaux P6) avec alertes, sans redressement immédiat', () => {
    const { etat, lignes, alertes } = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'CONTROLE_PILIER2' }, { type: 'CONTROLE_PRIX_TRANSFERT' }],
      rng: createRng(1),
    })
    expect(etat.controlePilier2).toBe(true)
    expect(etat.controlePrixTransfert).toBe(true)
    expect(alertes).toHaveLength(2)
    expect(alertes[0]).toContain('Pilier 2')
    expect(alertes[1]).toContain('prix de transfert')
    expect(lignes).toEqual([]) // aucun montant : le calcul appartient au moteur P6 (R2)
    expect(etat.treso).toBe(10_000)
  })

  it('CHOC_CHANGE pose un choc borné dans le temps, lu par facteurChocChange pays par pays', () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'CHOC_CHANGE', pays: 'US', facteur: 0.88, moisDuree: 6 }],
      rng: createRng(1),
    })
    expect(etat.chocsChange).toEqual([{ pays: 'US', facteur: 0.88, moisFin: 9 }])
    expect(facteurChocChange(etat, 'US')).toBeCloseTo(0.88)
    expect(facteurChocChange(etat, 'CN')).toBe(1)
    expect(alertes.some((a) => a.includes('États-Unis'))).toBe(true)

    const pendant = { ...etat, meta: { ...etat.meta, mois: 8 } }
    expect(facteurChocChange(pendant, 'US')).toBeCloseTo(0.88)

    const apres = { ...etat, meta: { ...etat.meta, mois: 9 } }
    expect(facteurChocChange(apres, 'US')).toBe(1)
  })

  it('CHOC_CHANGE : un nouveau choc sur le MÊME pays remplace le précédent, les pays différents coexistent', () => {
    const premier = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'CHOC_CHANGE', pays: 'US', facteur: 0.9, moisDuree: 2 }],
      rng: createRng(1),
    }).etat
    const second = appliquerEffets({
      etat: premier,
      effets: [
        { type: 'CHOC_CHANGE', pays: 'US', facteur: 0.8, moisDuree: 6 },
        { type: 'CHOC_CHANGE', pays: 'PL', facteur: 1.08, moisDuree: 4 },
      ],
      rng: createRng(1),
    }).etat
    expect(second.chocsChange).toEqual([
      { pays: 'US', facteur: 0.8, moisFin: 9 },
      { pays: 'PL', facteur: 1.08, moisFin: 7 },
    ])
    expect(facteurChocChange(second, 'US')).toBeCloseTo(0.8)
    expect(facteurChocChange(second, 'PL')).toBeCloseTo(1.08)
  })

  it('purgerEffetsExpires retire les chocs de change expirés, conserve les actifs, et reste pur', () => {
    const etat: EtatEvenements = {
      ...creerEtat(), // mois 3
      chocsChange: [
        { pays: 'US', facteur: 0.9, moisFin: 3 }, // expiré (moisFin ≤ mois)
        { pays: 'PL', facteur: 1.08, moisFin: 8 },
      ],
    }
    const purge = purgerEffetsExpires(etat)
    expect(purge.chocsChange).toEqual([{ pays: 'PL', facteur: 1.08, moisFin: 8 }])
    expect(etat.chocsChange).toHaveLength(2) // purge pure : l'entrée est intacte

    const toutExpire: EtatEvenements = { ...creerEtat(), chocsChange: [{ pays: 'US', facteur: 0.9, moisFin: 2 }] }
    expect(purgerEffetsExpires(toutExpire).chocsChange).toBeUndefined()
  })

  it("EMBARGO_PAYS pose l'embargo borné dans le temps, lu par embargoActif pays par pays", () => {
    const { etat, alertes } = appliquerEffets({
      etat: creerEtat(), // mois 3
      effets: [{ type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 }],
      rng: createRng(1),
    })
    expect(etat.embargos).toEqual([{ pays: 'CN', moisFin: 15 }])
    expect(embargoActif(etat, 'CN')).toBe(true)
    expect(embargoActif(etat, 'US')).toBe(false)
    expect(alertes.some((a) => a.includes('Chine'))).toBe(true)

    const apres = { ...etat, meta: { ...etat.meta, mois: 15 } }
    expect(embargoActif(apres, 'CN')).toBe(false)
  })

  it('EMBARGO_PAYS : renouvellement sur le même pays remplacé, purge des embargos expirés pure', () => {
    const premier = appliquerEffets({
      etat: creerEtat(),
      effets: [{ type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 2 }],
      rng: createRng(1),
    }).etat
    const renouvele = appliquerEffets({
      etat: premier,
      effets: [{ type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 }],
      rng: createRng(1),
    }).etat
    expect(renouvele.embargos).toEqual([{ pays: 'CN', moisFin: 15 }])

    const expire: EtatEvenements = { ...renouvele, meta: { ...renouvele.meta, mois: 15 } }
    const purge = purgerEffetsExpires(expire)
    expect(purge.embargos).toBeUndefined()
    expect(expire.embargos).toHaveLength(1) // purge pure : l'entrée est intacte
  })

  it('facteurChocChange vaut 1 et embargoActif est faux sur un état P2-P4 sans acte V', () => {
    const etat: EtatEvenements = creerEtat()
    expect(facteurChocChange(etat, 'US')).toBe(1)
    expect(facteurChocChange(etat, 'CN')).toBe(1)
    expect(embargoActif(etat, 'US')).toBe(false)
    expect(purgerEffetsExpires(etat).chocsChange).toBeUndefined()
    expect(purgerEffetsExpires(etat).embargos).toBeUndefined()
  })
})
