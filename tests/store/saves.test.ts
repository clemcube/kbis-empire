// Tests des sauvegardes locales (IndexedDB simulé par fake-indexeddb) et de l'export/import JSON.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { clear, get } from 'idb-keyval'
import type { EtatPartie } from '../../src/engine/sim/state'
import {
  SLOTS,
  serialiser,
  deserialiser,
  sauvegarder,
  charger,
  supprimer,
  listerSlots,
  exporterJSON,
  importerJSON,
} from '../../src/store/saves'

/** EtatPartie minimal mais complet — chaque collection contient au moins un élément
 *  pour que le roundtrip exerce toutes les branches de sérialisation. */
function creerEtatTest(nom = 'Atelier Bertin Test', mois = 7): EtatPartie {
  return {
    version: 1,
    meta: {
      seed: 42,
      mois,
      moisCalendaire: ((mois - 1) % 12) + 1,
      annee: 2026,
      difficulte: 'REALISTE',
      modeRun: 'SPRINT',
    },
    entreprise: {
      nom,
      archetypeId: 'menuisier',
      statut: 'MICRO',
      categorieMicro: 'SERVICES_BIC',
      regimeImposition: 'IR_MICRO',
      regimeTVA: 'FRANCHISE',
      vflActive: false,
      moisCreation: 1,
      acreMoisRestants: 5,
      capitalSocial: 0,
      tauxTVAVentes: 'NORMAL',
      prixVente: 120,
      prixReference: 110,
      margeBrute: 0.6,
      budgetMarketing: 200,
      reputation: 3.2,
      loyerMensuel: 450,
      coutsFixesMensuels: 180,
      assurancesAnnuelles: 600,
      stocksValeur: 1500,
      baseCFECommunale: 3000,
      decouvertAutorise: 1000,
      capaciteUnitesFondateur: 40,
    },
    fondateur: {
      remunerationMensuelle: 1500,
      partsFiscales: 1,
      energie: 80,
      areAllocationJournaliere: 0,
      areMoisRestants: 0,
      patrimoineNetPreleve: 9000,
    },
    treso: 5230.5,
    factures: [
      {
        id: 'f1',
        montantHT: 1000,
        tauxTVA: 0.2,
        moisEmission: 6,
        moisEcheance: 8,
        payee: false,
        retardJours: 0,
        etapeRelance: 'AUCUNE',
        segmentId: 'seg1',
      },
    ],
    salaries: [
      {
        id: 's1',
        poste: 'Aide-menuisier',
        brutMensuel: 1900,
        contrat: 'CDI',
        anneeContratApprenti: null,
        moisEmbauche: 4,
        productiviteUnitesMois: 25,
      },
    ],
    prets: [
      {
        id: 'p1',
        type: 'HONNEUR',
        principalRestant: 8000,
        tauxAnnuel: 0,
        mensualite: 222.22,
        moisRestants: 36,
      },
    ],
    segments: [
      {
        id: 'seg1',
        nom: 'Particuliers locaux',
        tailleUnitesMois: 300,
        sensibilitePrix: 1.2,
        sensibiliteReputation: 0.8,
        sensibiliteMarketing: 0.5,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.05,
      },
    ],
    concurrents: [
      {
        id: 'c1',
        nom: 'Menuiserie Rivale',
        type: 'SUIVEUR',
        prix: 115,
        reputation: 3,
        marketingMensuel: 300,
        partMarche: 0.4,
      },
    ],
    saisonnalite: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    macroCycle: 1,
    carnetCommandesUnites: 12,
    compteurs: {
      caEncaisseMoisPrecedent: 4200,
      caFactureAnnee: 31000,
      caEncaisseAnnee: 28000,
      caN1: 36000,
      tvaCollecteeMoisPrecedent: 0,
      tvaDeductibleMoisPrecedent: 0,
      tvaNetteDueN1: 0,
      isN1: 0,
      resultatCumuleAnnee: 6400,
      brutsVersesMoisPrecedent: 1900,
      dateFranchissementMajoreTVA: null,
      penalitesEnAttente: [{ libelle: 'Majoration URSSAF', montant: 60 }],
    },
    irregularites: { cotisationsEludees: 0, tvaEludee: 0, caDissimule: 0 },
    effetsActifs: [
      { evenementId: 'ev-canicule', type: 'DEMANDE_MULT', facteur: 0.9, moisFin: 9 },
    ],
    evenementsVus: ['ev-canicule'],
    evenementsEnAttente: [{ evenementId: 'ev-controle', moisTirage: 10 }],
    scoreLegalite: 100,
    cessation: { active: false, moisDebut: null },
    gameOver: null,
    historique: [
      {
        mois: 6,
        moisCalendaire: 6,
        annee: 2026,
        caFacture: 4800,
        ventesUnites: 40,
        encaissements: [{ libelle: 'Ventes comptant', montant: 4200 }],
        decaissements: [{ libelle: 'Loyer', montant: 450 }],
        totalEncaissements: 4200,
        totalDecaissements: 2100,
        tresoDebut: 3130.5,
        tresoFin: 5230.5,
        partMarche: 0.12,
        carnetCommandesUnites: 10,
        bfr: 900,
        evenements: [{ id: 'ev-canicule', titre: 'Canicule' }],
        echeancesImpayees: [],
        alertes: [],
        leSaviezVous: null,
      },
    ],
  }
}

beforeEach(async () => {
  await clear()
})

describe('serialiser / deserialiser (export-import JSON)', () => {
  it('roundtrip : deserialiser(serialiser(etat)) restitue un état identique en profondeur', () => {
    const etat = creerEtatTest()
    const restitue = deserialiser(serialiser(etat))
    expect(restitue).toEqual(etat)
    expect(restitue).not.toBe(etat)
  })

  it("produit une enveloppe { formatVersion: 1, dateExport: null, etat } sans horodatage moteur", () => {
    const enveloppe = JSON.parse(serialiser(creerEtatTest())) as Record<string, unknown>
    expect(enveloppe['formatVersion']).toBe(1)
    expect(enveloppe['dateExport']).toBeNull()
    expect(enveloppe['etat']).toBeDefined()
  })

  it('rejette un JSON corrompu avec une erreur française explicite', () => {
    expect(() => deserialiser('{pas du json##')).toThrow(/JSON valide/)
  })

  it("rejette une enveloppe qui n'est pas un objet", () => {
    expect(() => deserialiser('42')).toThrow(/enveloppe/)
    expect(() => deserialiser('"texte"')).toThrow(/enveloppe/)
    expect(() => deserialiser('[1,2]')).toThrow(/enveloppe/)
  })

  it('rejette un formatVersion inconnu', () => {
    const enveloppe = JSON.parse(serialiser(creerEtatTest())) as { formatVersion: number }
    enveloppe.formatVersion = 2
    expect(() => deserialiser(JSON.stringify(enveloppe))).toThrow(/formatVersion 1/)
  })

  it("rejette une version d'état différente de 1", () => {
    const enveloppe = JSON.parse(serialiser(creerEtatTest())) as { etat: { version: number } }
    enveloppe.etat.version = 99
    expect(() => deserialiser(JSON.stringify(enveloppe))).toThrow(/version d'état 1/)
  })

  it("rejette un état auquel il manque des clés racines, en les nommant", () => {
    const enveloppe = JSON.parse(serialiser(creerEtatTest())) as {
      etat: Record<string, unknown>
    }
    delete enveloppe.etat['treso']
    delete enveloppe.etat['compteurs']
    expect(() => deserialiser(JSON.stringify(enveloppe))).toThrow(/treso/)
    expect(() => deserialiser(JSON.stringify(enveloppe))).toThrow(/compteurs/)
  })

  it('exporterJSON et importerJSON sont des alias de serialiser et deserialiser', () => {
    expect(exporterJSON).toBe(serialiser)
    expect(importerJSON).toBe(deserialiser)
  })
})

describe('sauvegarder / charger / supprimer (IndexedDB)', () => {
  it('sauvegarde puis charge un état identique en profondeur', async () => {
    const etat = creerEtatTest()
    await sauvegarder('slot1', etat)
    const charge = await charger('slot1')
    expect(charge).toEqual(etat)
  })

  it('charge null depuis un slot vide', async () => {
    expect(await charger('slot3')).toBeNull()
  })

  it("stocke sous une clé préfixée 'kbis:'", async () => {
    const etat = creerEtatTest()
    await sauvegarder('slot1', etat)
    expect(await get('kbis:slot1')).toEqual(etat)
  })

  it('les slots sont indépendants les uns des autres', async () => {
    const etatA = creerEtatTest('Entreprise A', 3)
    const etatB = creerEtatTest('Entreprise B', 15)
    await sauvegarder('slot1', etatA)
    await sauvegarder('autosave', etatB)
    expect(await charger('slot1')).toEqual(etatA)
    expect(await charger('autosave')).toEqual(etatB)
    expect(await charger('slot2')).toBeNull()
  })

  it("écrase le contenu d'un slot déjà occupé", async () => {
    await sauvegarder('slot2', creerEtatTest('Ancienne', 2))
    const nouveau = creerEtatTest('Nouvelle', 20)
    await sauvegarder('slot2', nouveau)
    expect(await charger('slot2')).toEqual(nouveau)
  })

  it("stocke une copie : muter l'état après sauvegarde ne change pas le slot", async () => {
    const etat = creerEtatTest()
    await sauvegarder('slot1', etat)
    etat.treso = -99999
    etat.entreprise.nom = 'Mutée'
    const charge = await charger('slot1')
    expect(charge?.treso).toBe(5230.5)
    expect(charge?.entreprise.nom).toBe('Atelier Bertin Test')
  })

  it('supprime un slot : charger renvoie ensuite null', async () => {
    await sauvegarder('slot1', creerEtatTest())
    await supprimer('slot1')
    expect(await charger('slot1')).toBeNull()
  })

  it("supprimer un slot déjà vide ne jette pas", async () => {
    await expect(supprimer('slot3')).resolves.toBeUndefined()
  })
})

describe('listerSlots', () => {
  it('liste les 4 slots vides avec present=false et métadonnées nulles', async () => {
    const liste = await listerSlots()
    expect(liste).toHaveLength(4)
    expect(liste.map((s) => s.slot)).toEqual([...SLOTS])
    for (const info of liste) {
      expect(info.present).toBe(false)
      expect(info.mois).toBeNull()
      expect(info.nomEntreprise).toBeNull()
    }
  })

  it('expose mois et nom d\'entreprise des slots occupés, sans toucher aux vides', async () => {
    await sauvegarder('slot2', creerEtatTest('SNMB Sim', 14))
    await sauvegarder('autosave', creerEtatTest('AICC Sim', 3))
    const liste = await listerSlots()
    expect(liste).toEqual([
      { slot: 'slot1', present: false, mois: null, nomEntreprise: null },
      { slot: 'slot2', present: true, mois: 14, nomEntreprise: 'SNMB Sim' },
      { slot: 'slot3', present: false, mois: null, nomEntreprise: null },
      { slot: 'autosave', present: true, mois: 3, nomEntreprise: 'AICC Sim' },
    ])
  })

  it('reflète une suppression : le slot repasse à present=false', async () => {
    await sauvegarder('slot1', creerEtatTest())
    await supprimer('slot1')
    const liste = await listerSlots()
    expect(liste[0]).toEqual({ slot: 'slot1', present: false, mois: null, nomEntreprise: null })
  })
})
