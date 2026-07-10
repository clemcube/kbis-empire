// Intégration P5bis — critère de sortie R-P « GUICHET RÉEL » (docs/GUICHET-REEL.md §7.6,
// docs/PEDAGOGIE.md) : parties pilotées UNIQUEMENT via le store (useGameStore.getState()),
// comme le joueur. La leçon n° 1 — DÉCLARER n'est pas PAYER — vérifiée de bout en bout :
// (a) le joueur honnête signe tout chaque mois → zéro pénalité, cotisations exactes, relevé
//     100 % à l'heure ;
// (b) le même run où le joueur ignore 3 mois → pénalité forfaitaire exacte, relance M+1,
//     taxation d'office M+2 sur la base R613-10, légalité entamée, la spirale existante
//     (échéancier réel) prend le relais ;
// (c) DECOUVERTE : tout est auto-signé, zéro pénalité possible, note EC pédagogique présente ;
// (d) déterminisme R6 : deux runs même seed et mêmes signatures (buffer signerDeclaration) ⇒
//     états octet à octet ;
// (e) réconciliation de trésorerie EXACTE et chaînée sous signatures partielles ;
// (f) compat : sauvegarde sans champ guichet migrée en douceur, zéro pénalité rétroactive.
// Trajectoire validée en headless (R6) : seed 20260710, food-truck, MICRO, EMPIRE.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { clear } from 'idb-keyval'
import { calcMicroSocial, penaliteDeclarationManquante } from '../../src/engine/fiscal/microSocial'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { GUICHET_DESIGN } from '../../src/data/guichetDesign'
import type { DeclarationDue, EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { useGameStore } from '../../src/store/gameStore'
import { expectClose } from '../helpers'

const CONFIG_MICRO = {
  seed: 20260710,
  archetypeId: 'food-truck',
  nomEntreprise: 'Au Guichet Gourmand',
  statut: 'MICRO',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
  periodiciteUrssaf: 'MENSUELLE',
} as const

/** Libellés des sanctions DÉCLARATIVES du guichet — leur absence = « zéro pénalité ». */
const MARQUEURS_SANCTION_GUICHET = [
  'Pénalité — déclaration',
  'Pénalité — DSN',
  'Majoration de retard déclaratif',
  'Majoration après mise en demeure',
  "Taxation d'office",
] as const

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

function pliUrssaf(etat: EtatPartie): DeclarationDue | undefined {
  return etat.guichet?.declarations.find((d) => d.type === 'URSSAF_MICRO')
}

function sanctionsGuichet(rapport: RapportMensuel, etat: EtatPartie): string[] {
  const lignes = [
    ...rapport.decaissements.map((l) => l.libelle),
    ...etat.compteurs.penalitesEnAttente.map((l) => l.libelle),
  ]
  return lignes.filter((libelle) =>
    MARQUEURS_SANCTION_GUICHET.some((marqueur) => libelle.startsWith(marqueur)),
  )
}

function verifierReconciliation(rapport: RapportMensuel): void {
  const encaisse = rapport.encaissements.reduce((somme, l) => somme + l.montant, 0)
  const decaisse = rapport.decaissements.reduce((somme, l) => somme + l.montant, 0)
  expectClose(rapport.totalEncaissements, encaisse, 1e-6)
  expectClose(rapport.totalDecaissements, decaisse, 1e-6)
  expectClose(rapport.tresoFin, rapport.tresoDebut + encaisse - decaisse, 1e-6)
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
})

describe('GUICHET RÉEL (a) — le joueur honnête : 12 mois de signatures via le store', () => {
  it('zéro pénalité, cotisations micro exactes décaissées au jour limite légal, relevé 100 % à l’heure', async () => {
    useGameStore.getState().nouvellePartie(CONFIG_MICRO)
    const prixConstant = etatCourant().entreprise.prixVente
    let plisSignes = 0

    for (let tour = 1; tour <= 12; tour++) {
      const avant = etatCourant()
      const pli = pliUrssaf(avant)
      if (tour <= 3) {
        // Première déclaration à 90 jours (R613-8) : rien à signer les 3 premiers tours.
        expect(pli).toBeUndefined()
      } else {
        expect(pli).toBeDefined()
        expect(pli!.statut).toBe('A_TRAITER')
        expect(pli!.jourLimite).toBe(LEGAL_FR_2026.micro.declarationCA.jourLimiteMensuelle)
        // Cotisations exactes (R2) : le pré-rempli du moteur = calcMicroSocial sur le CA de la
        // période — ACRE de l'année 1 micro respectée (taux figés à la génération du pli).
        const attendu = calcMicroSocial({
          categorie: avant.entreprise.categorieMicro!,
          ca: pli!.montantPreRempli,
          acre: true,
          versementLiberatoire: false,
        }).totalPrelevements
        expectClose(pli!.montantDuPreRempli, attendu, 1e-6)
      }

      await useGameStore
        .getState()
        .finDuMois({ relancerClients: true, prixVente: prixConstant, signerToutParapheur: true })

      const rapport = useGameStore.getState().dernierRapport!
      expect(rapport.guichet).toBeDefined()
      expect(rapport.guichet!.manquantes).toEqual([])
      expect(rapport.guichet!.taxeesOffice).toEqual([])
      expect(sanctionsGuichet(rapport, etatCourant())).toEqual([])
      if (pli !== undefined) {
        plisSignes += 1
        // La signature a armé l'échéance URSSAF au jour limite — décaissée ce tour, à l'euro.
        const ligne = rapport.decaissements.find((l) => l.libelle.startsWith('URSSAF — micro-social'))
        expect(ligne).toBeDefined()
        expectClose(ligne!.montant, pli!.montantDuPreRempli, 1e-6)
      }
    }

    const guichet = etatCourant().guichet!
    expect(guichet.manquantes12Mois).toBe(0)
    expect(guichet.moisConsecutifsSansManquement).toBe(12)
    // Relevé 100 % à l'heure : première déclaration (3 mois) + 8 mensuelles signées, zéro
    // tardive, zéro taxation ; le seul pli non compté « à l'heure » est celui du tour 13,
    // encore dans sa fenêtre de signature.
    expect(plisSignes).toBe(9)
    const releve = guichet.releve.URSSAF_MICRO!
    const enAttente = guichet.declarations.filter((d) => d.type === 'URSSAF_MICRO').length
    expect(releve.tardives).toBe(0)
    expect(releve.taxeesOffice).toBe(0)
    expect(releve.aLHeure).toBe(plisSignes)
    expect(releve.dues).toBe(plisSignes + enAttente)
    // Le jeu honnête ne coûte rien en légalité — seed sans événement de contrôle sur 12 mois.
    expect(etatCourant().scoreLegalite).toBe(100)
  })
})

describe('GUICHET RÉEL (b) — le même run où le joueur ignore son parapheur 3 mois (tours 4-6)', () => {
  it('pénalité forfaitaire exacte, relance M+1, taxation d’office M+2 sur la base R613-10, légalité entamée, la spirale existante prend le relais', async () => {
    useGameStore.getState().nouvellePartie(CONFIG_MICRO)
    const prixConstant = etatCourant().entreprise.prixVente
    const { micro, tva, salaries } = LEGAL_FR_2026
    const legaliteInitiale = etatCourant().scoreLegalite

    const cloturer = async (signer: boolean): Promise<void> => {
      await useGameStore.getState().finDuMois({
        relancerClients: true,
        prixVente: prixConstant,
        ...(signer ? { signerToutParapheur: true } : {}),
      })
    }

    for (let tour = 1; tour <= 3; tour++) await cloturer(true)

    // ————— Tour M (4) : le premier pli (première déclaration, 3 mois de CA) est ignoré —————
    const pliIgnore = pliUrssaf(etatCourant())!
    expect(pliIgnore.statut).toBe('A_TRAITER')
    expect(pliIgnore.moisCouverts).toBe(3)
    await cloturer(false)
    // Barreau 1 : MANQUANTE — pénalité forfaitaire R613-9 exacte, légalité −3, RIEN ne se décaisse.
    const rapportM = useGameStore.getState().dernierRapport!
    expect(rapportM.guichet!.manquantes).toHaveLength(1)
    expect(rapportM.decaissements.some((l) => l.libelle.startsWith('URSSAF — micro-social'))).toBe(false)
    const penalite = etatCourant().compteurs.penalitesEnAttente.find((l) =>
      l.libelle.startsWith('Pénalité — déclaration URSSAF non souscrite'),
    )
    expect(penalite).toBeDefined()
    expectClose(penalite!.montant, penaliteDeclarationManquante(), 1e-9)
    expectClose(
      penalite!.montant,
      micro.penaliteDeclarationManquantePctPMSS * salaries.pass.mensuel,
      1e-9,
    )
    expect(etatCourant().scoreLegalite).toBe(
      legaliteInitiale - GUICHET_DESIGN.legaliteParDeclarationManquante,
    )

    // ————— Tour M+1 (5) : la relance — le pli reste signable, tamponné MANQUANTE —————
    const relance = etatCourant().guichet!.declarations.find((d) => d.id === pliIgnore.id)!
    expect(relance.statut).toBe('MANQUANTE')
    await cloturer(false)
    // La pénalité forfaitaire notifiée en M est décaissée (le 25, boule de neige existante).
    expect(
      useGameStore
        .getState()
        .dernierRapport!.decaissements.some((l) =>
          l.libelle.startsWith('Pénalité — déclaration URSSAF non souscrite'),
        ),
    ).toBe(true)

    // ————— Tour M+2 (6) : mise en demeure, puis TAXATION D'OFFICE à la clôture —————
    expect(etatCourant().guichet!.declarations.find((d) => d.id === pliIgnore.id)!.statut).toBe(
      'MISE_EN_DEMEURE',
    )
    await cloturer(false)
    const rapportM2 = useGameStore.getState().dernierRapport!
    expect(rapportM2.guichet!.taxeesOffice).toHaveLength(1)
    // Base R613-10 : fraction mensuelle (1/12) des seuils MAJORÉS 293 B (VENTES), × 3 mois
    // couverts, majorée de 5 % par déclaration micro manquante de l'année (2 à cet instant).
    const baseOffice =
      tva.franchise.VENTES.majore *
      micro.taxationOffice.fraction.MENSUELLE *
      3 *
      (1 + micro.taxationOffice.majorationParDeclarationManquante.MENSUELLE * 2)
    const cotisationsOffice = calcMicroSocial({
      categorie: 'VENTES',
      ca: baseOffice,
      acre: true,
      versementLiberatoire: false,
    }).totalPrelevements
    const taxation = etatCourant().guichet!.echeancesEnAttente!.find((l) =>
      l.libelle.startsWith("Taxation d'office URSSAF"),
    )
    expect(taxation).toBeDefined()
    expect(taxation!.type).toBe('URSSAF') // type fiscal d'origine : nourrit l'assignation
    expectClose(taxation!.montant, cotisationsOffice, 1e-6)
    // Légalité entamée : 3 manquantes (−3 chacune) + 1 taxation d'office (−8).
    expect(etatCourant().scoreLegalite).toBe(
      legaliteInitiale -
        3 * GUICHET_DESIGN.legaliteParDeclarationManquante -
        GUICHET_DESIGN.legaliteTaxationOffice,
    )
    expect(etatCourant().guichet!.manquantes12Mois).toBe(3)

    // ————— Tour M+3 (7) : la spirale EXISTANTE prend le relais — le principal taxé entre dans
    // l'échéancier réel (payé ici, la trésorerie suit) et les retardataires se régularisent
    // avec majoration de retard déclaratif. —————
    await cloturer(true)
    const rapportM3 = useGameStore.getState().dernierRapport!
    const taxationPayee = rapportM3.decaissements.find((l) =>
      l.libelle.startsWith("Taxation d'office URSSAF"),
    )
    expect(taxationPayee).toBeDefined()
    expectClose(taxationPayee!.montant, cotisationsOffice, 1e-6)
    expect(
      rapportM3.decaissements.some((l) => l.libelle.startsWith('Majoration de retard déclaratif')),
    ).toBe(true)
    expect(etatCourant().guichet!.echeancesEnAttente).toBeUndefined()

    // Fin d'année : le relevé porte la mémoire — 1 taxée d'office, 2 tardives, le reste à l'heure.
    for (let tour = 8; tour <= 12; tour++) await cloturer(true)
    const releve = etatCourant().guichet!.releve.URSSAF_MICRO!
    expect(releve.taxeesOffice).toBe(1)
    expect(releve.tardives).toBe(2)
    expect(etatCourant().gameOver).toBeNull() // ignorer 3 mois coûte cher, mais se rattrape
  })
})

describe('GUICHET RÉEL (c) — DECOUVERTE : l’expert-comptable virtuel', () => {
  it('tout est auto-signé au montant exact, zéro pénalité possible, note EC pédagogique chaque mois actif', async () => {
    useGameStore
      .getState()
      .nouvellePartie({ ...CONFIG_MICRO, difficulte: 'DECOUVERTE' })
    let moisAvecNote = 0

    for (let tour = 1; tour <= 12; tour++) {
      // Le joueur DECOUVERTE ne touche à rien : aucune signature, aucun signerToutParapheur.
      await useGameStore.getState().finDuMois({})
      const rapport = useGameStore.getState().dernierRapport!
      expect(rapport.guichet).toBeDefined()
      expect(rapport.guichet!.manquantes).toEqual([])
      expect(rapport.guichet!.taxeesOffice).toEqual([])
      expect(sanctionsGuichet(rapport, etatCourant())).toEqual([])
      if (rapport.guichet!.signees.length > 0) {
        moisAvecNote += 1
        // La note explique ce qui a été fait et pourquoi (R-P : apprendre en lisant).
        expect(rapport.guichet!.noteEC).toContain('Votre expert-comptable')
        expect(rapport.guichet!.noteEC).toContain("En cas d'oubli")
      } else {
        expect(rapport.guichet!.noteEC).toBeNull()
      }
    }

    expect(moisAvecNote).toBeGreaterThanOrEqual(9) // micro mensuelle : plis dès le tour 4
    const guichet = etatCourant().guichet!
    expect(guichet.manquantes12Mois).toBe(0)
    for (const releve of Object.values(guichet.releve)) {
      expect(releve.tardives).toBe(0)
      expect(releve.taxeesOffice).toBe(0)
    }
  })
})

describe('GUICHET RÉEL (d) — déterminisme R6 à travers le store', () => {
  it('deux runs même seed et mêmes signatures (buffer signerDeclaration) ⇒ états octet à octet', async () => {
    async function jouer(): Promise<EtatPartie> {
      useGameStore.setState(useGameStore.getInitialState(), true)
      useGameStore.getState().nouvellePartie(CONFIG_MICRO)
      const prixConstant = etatCourant().entreprise.prixVente
      for (let tour = 1; tour <= 15; tour++) {
        // Politique scriptée : un tour sur trois, le parapheur est oublié ; sinon chaque pli
        // signable est signé au pré-rempli VIA LE BUFFER du store (le chemin du vrai clic).
        if (tour % 3 !== 0) {
          for (const decl of etatCourant().guichet?.declarations ?? []) {
            const signable =
              decl.type !== 'PIEGE' &&
              (decl.statut === 'A_TRAITER' ||
                decl.statut === 'MANQUANTE' ||
                decl.statut === 'MISE_EN_DEMEURE')
            if (signable) useGameStore.getState().signerDeclaration(decl.id, decl.montantPreRempli)
          }
        }
        await useGameStore.getState().finDuMois({ relancerClients: true, prixVente: prixConstant })
        expect(useGameStore.getState().signaturesEnAttente).toEqual({}) // buffer vidé à la clôture
      }
      return etatCourant()
    }

    const premiere = await jouer()
    const seconde = await jouer()
    expect(seconde).toEqual(premiere)
    expect(seconde.historique).toHaveLength(15)
  })
})

describe('GUICHET RÉEL (e) — réconciliation de trésorerie EXACTE et chaînée', () => {
  it('18 mois sous signatures partielles : tresoFin = tresoDebut + Σ encaissements − Σ décaissements, sans rupture de chaîne', async () => {
    useGameStore.getState().nouvellePartie(CONFIG_MICRO)
    const prixConstant = etatCourant().entreprise.prixVente

    for (let tour = 1; tour <= 18; tour++) {
      // Signatures partielles : les tours 4-6 et 13 passent à la trappe (escalade complète
      // au milieu du run) — aucune déclaration non signée ne produit de mouvement fantôme.
      const signer = !(tour >= 4 && tour <= 6) && tour !== 13
      await useGameStore.getState().finDuMois({
        relancerClients: true,
        prixVente: prixConstant,
        ...(signer ? { signerToutParapheur: true } : {}),
      })
    }

    const etat = etatCourant()
    const rapports = etat.historique
    expect(rapports).toHaveLength(18)
    for (const [index, rapport] of rapports.entries()) {
      verifierReconciliation(rapport)
      if (index > 0) expectClose(rapport.tresoDebut, rapports[index - 1]!.tresoFin, 1e-9)
    }
    expectClose(etat.treso, rapports.at(-1)!.tresoFin, 1e-9)
    // Le run a bien traversé une escalade (le test ne vérifie pas un fleuve tranquille).
    expect(rapports.some((r) => (r.guichet?.taxeesOffice.length ?? 0) > 0)).toBe(true)
  })
})

describe('GUICHET RÉEL (f) — compat : sauvegarde sans champ guichet', () => {
  it('migration douce au premier tour : plis du tour courant générés, ZÉRO pénalité rétroactive, réconciliation exacte', async () => {
    useGameStore.getState().nouvellePartie(CONFIG_MICRO)
    const prixConstant = etatCourant().entreprise.prixVente
    for (let tour = 1; tour <= 3; tour++) {
      await useGameStore
        .getState()
        .finDuMois({ relancerClients: true, prixVente: prixConstant, signerToutParapheur: true })
    }

    // Sauvegarde « P4 » simulée : le champ guichet n'existait pas encore.
    const legacy = structuredClone(etatCourant())
    delete legacy.guichet
    const caMoisPrecedent = legacy.compteurs.caEncaisseMoisPrecedent
    useGameStore.setState({ etat: legacy })

    await useGameStore
      .getState()
      .finDuMois({ relancerClients: true, prixVente: prixConstant, signerToutParapheur: true })

    const etat = etatCourant()
    const rapport = useGameStore.getState().dernierRapport!
    expect(etat.guichet).toBeDefined()
    expect(etat.guichet!.periodiciteUrssaf).toBe('MENSUELLE')
    // Le pli du tour courant couvre le mois précédent (le passé est réputé déclaré) et a été
    // signé au montant exact — zéro manquement rétroactif, zéro sanction.
    expect(
      rapport.guichet!.signees.some((s) => s.startsWith('Déclaration de chiffre d’affaires')),
    ).toBe(true)
    const cotisationsAttendues = calcMicroSocial({
      categorie: etat.entreprise.categorieMicro!,
      ca: caMoisPrecedent,
      acre: true,
      versementLiberatoire: false,
    }).totalPrelevements
    const ligne = rapport.decaissements.find((l) => l.libelle.startsWith('URSSAF — micro-social'))
    expect(ligne).toBeDefined()
    expectClose(ligne!.montant, cotisationsAttendues, 1e-6)
    expect(rapport.guichet!.manquantes).toEqual([])
    expect(rapport.guichet!.taxeesOffice).toEqual([])
    expect(sanctionsGuichet(rapport, etat)).toEqual([])
    const releve = etat.guichet!.releve.URSSAF_MICRO!
    expect(releve.tardives).toBe(0)
    expect(releve.taxeesOffice).toBe(0)
    verifierReconciliation(rapport)
  })
})
