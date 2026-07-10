// Intégration P4 — critère de sortie « ACTE III JOUABLE » : une partie EMPIRE montée à
// l'acte III (60 ETP en pools, climat social 55, un investisseur à 20 % du capital) jouée
// 24 mois UNIQUEMENT via le store (useGameStore.getState()), délégation active et politiques
// MARCHE. Vérifie sur la même trajectoire : (a) obligations de seuil ≥ 50 dans les
// décaissements (formation à taux plein), (b) participation calculée à la bascule d'année
// (résultat positif forcé via l'état si l'exercice naturel est déficitaire — la mécanique
// testée est la RSP, pas l'équilibrage), (c) NAO ouverte puis résolue par une proposition au
// milieu des bornes sans exception, (d) réconciliation de trésorerie exacte chaque mois,
// (e) aucun NaN dans l'état ni les rapports, (f) déterminisme (2 runs identiques, R6).

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeAll } from 'vitest'
import { clear } from 'idb-keyval'
import { acteCourant, effectifTotal } from '../../src/engine/sim/acte'
import { calculParticipation } from '../../src/engine/social/participation'
import { GROWTH_2026 } from '../../src/data/growth2026'
import type {
  DecisionsMensuelles,
  EtatPartie,
  RapportMensuel,
} from '../../src/engine/sim/state'
import type { Politiques } from '../../src/engine/org/policies'
import { useGameStore } from '../../src/store/gameStore'

const DUREE_RUN_MOIS = 24
/** Matelas de trésorerie de test : on mesure la MÉCANIQUE de l'acte III (seuils, NAO,
 *  participation, réconciliation), pas l'équilibrage économique (P9). */
const TRESO_ACTE_3 = 30_000_000

const CONFIG_EMPIRE = {
  seed: 7777,
  archetypeId: 'atelier-laser',
  nomEntreprise: 'Atelier Photon',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
} as const

const POLITIQUES_MARCHE: Politiques = {
  pricing: 'MARCHE',
  recrutementCibleETP: 66,
  marketingPctCA: 0.05,
  distributionDividendes: 'AUCUNE',
}

/** Compteurs d'exercice clos garantissant une RSP > 0 (B > 5 % C, S > 0, VA > 0) — utilisés
 *  UNIQUEMENT si l'exercice naturel ne produit pas de participation (mission : forcer un
 *  résultat positif via l'état, jamais via le moteur). */
const EXERCICE_BENEFICIAIRE = {
  resultatCumuleAnnee: 600_000,
  capitauxPropres: 1_000_000,
  masseSalarialeAnnee: 1_800_000,
  caFactureAnnee: 4_000_000,
  coutsVariablesAnnee: 1_000_000,
}

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

/** État de départ « monté à l'acte III » : pools de 60 ETP, climat social 55, investisseur 20 %. */
function monterEnActe3(base: EtatPartie): EtatPartie {
  const etat = structuredClone(base)
  etat.treso = TRESO_ACTE_3
  etat.salaries = []
  etat.climatSocial = 55
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 36, brutMoyenMensuel: 2_500 },
    { service: 'COMMERCIAL', etp: 14, brutMoyenMensuel: 2_800 },
    { service: 'ADMIN', etp: 10, brutMoyenMensuel: 2_300 },
  ]
  etat.capTable = {
    parts: [
      { id: 'fondateur', nom: 'Atelier Photon', role: 'FONDATEUR', pct: 0.8 },
      { id: 'inv-serie-a', nom: 'Fonds BFC Industrie', role: 'INVESTISSEUR', pct: 0.2 },
    ],
  }
  return etat
}

function rspNaturelle(etat: EtatPartie): number {
  return calculParticipation({
    beneficeNetFiscal: Math.max(0, etat.compteurs.resultatCumuleAnnee),
    capitauxPropres: etat.compteurs.capitauxPropres ?? etat.entreprise.capitalSocial,
    salaires: etat.compteurs.masseSalarialeAnnee ?? 0,
    valeurAjoutee: etat.compteurs.caFactureAnnee - (etat.compteurs.coutsVariablesAnnee ?? 0),
  }).rsp
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

function collecterNonFinis(valeur: unknown, chemin: string, sortie: string[]): void {
  if (typeof valeur === 'number') {
    if (!Number.isFinite(valeur)) sortie.push(`${chemin} = ${String(valeur)}`)
    return
  }
  if (Array.isArray(valeur)) {
    valeur.forEach((v, i) => collecterNonFinis(v, `${chemin}[${i}]`, sortie))
    return
  }
  if (valeur !== null && typeof valeur === 'object') {
    for (const [cle, v] of Object.entries(valeur)) collecterNonFinis(v, `${chemin}.${cle}`, sortie)
  }
}

interface JournalRun {
  rapports: RapportMensuel[]
  final: EtatPartie
  naoOuverteObservee: boolean
  naoResolues: { annee: number; moisDeJeu: number }[]
  participationApresBascule: number | null
  exerciceForce: boolean
}

/** Pilote DÉTERMINISTE : chaque décision est une fonction pure de l'état courant — deux
 *  exécutions du même driver produisent exactement la même trajectoire (R6). */
async function jouerRun(): Promise<JournalRun> {
  // P8 — méta-progression remise à zéro : deux runs « identiques » doivent partir du même
  // profil (même seed + même méta ⇒ même run, achievements du rapport compris — R6).
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
  useGameStore.getState().nouvellePartie(CONFIG_EMPIRE)
  useGameStore.setState({ etat: monterEnActe3(etatCourant()) })

  const journal: JournalRun = {
    rapports: [],
    final: etatCourant(),
    naoOuverteObservee: false,
    naoResolues: [],
    participationApresBascule: null,
    exerciceForce: false,
  }

  for (let tour = 1; tour <= DUREE_RUN_MOIS; tour++) {
    let avant = etatCourant()

    // Bascule d'année à venir (tour de janvier) : si l'exercice naturel ne produit aucune
    // RSP, on force un exercice clos bénéficiaire VIA L'ÉTAT (compteurs), déterministe.
    const bascule = avant.meta.moisCalendaire === 1 && avant.meta.mois > 1
    if (bascule && rspNaturelle(avant) <= 0) {
      journal.exerciceForce = true
      const patch = structuredClone(avant)
      patch.compteurs = { ...patch.compteurs, ...EXERCICE_BENEFICIAIRE }
      useGameStore.setState({ etat: patch })
      avant = etatCourant()
    }

    const decisions: DecisionsMensuelles = {
      politiques: POLITIQUES_MARCHE,
      delegationActive: true,
      // Guichet réel (P5bis) : le dirigeant honnête signe son parapheur chaque mois.
      signerToutParapheur: true,
    }
    const nao = avant.naoEnCours
    if (nao !== undefined) {
      journal.naoOuverteObservee = true
      decisions.propositionNAO = {
        augmentation: (nao.bornes.augmentationMin + nao.bornes.augmentationMax) / 2,
        prime: Math.round(nao.bornes.primeMax / 2),
      }
    }

    await useGameStore.getState().finDuMois(decisions)

    const apres = etatCourant()
    const rapport = useGameStore.getState().dernierRapport
    if (rapport === null) throw new Error(`Tour ${tour} : aucun rapport mensuel produit.`)
    journal.rapports.push(rapport)

    if (nao !== undefined && apres.naoEnCours === undefined) {
      journal.naoResolues.push({ annee: avant.meta.annee, moisDeJeu: avant.meta.mois })
    }
    if (bascule) journal.participationApresBascule = apres.participationDueN1 ?? 0
  }

  journal.final = etatCourant()
  return journal
}

let journal: JournalRun

beforeAll(async () => {
  await clear()
  journal = await jouerRun()
}, 120_000)

describe('ACTE III JOUABLE — 24 mois EMPIRE via le store uniquement (atelier-laser, seed 7777)', () => {
  it('la partie tient 24 clôtures sans exception ni game over, en acte III de bout en bout', () => {
    expect(journal.rapports).toHaveLength(DUREE_RUN_MOIS)
    expect(journal.final.gameOver).toBeNull()
    expect(useGameStore.getState().ecran).toBe('COCKPIT') // EMPIRE : pas de fin à 24 mois
    expect(journal.final.meta.mois).toBe(DUREE_RUN_MOIS + 1)
    expect(acteCourant(journal.final)).toBe(3)
    expect(effectifTotal(journal.final)).toBeGreaterThanOrEqual(50)
    expect(journal.final.delegationActive).toBe(true)
    expect(journal.final.politiques?.pricing).toBe('MARCHE')
  })

  it('(a) obligations de seuil ≥ 50 : les cotisations DSN (charges + formation à taux plein) sont décaissées chaque mois dès la 2e paie (Guichet réel)', () => {
    // P5bis — la contribution formation voyage dans le pli DSN de la paie du mois précédent :
    // le premier décaissement tombe au tour 2 (la DSN de la paie de janvier s'exige en février).
    for (const rapport of journal.rapports.slice(1)) {
      const dsn = ligne(rapport.decaissements, 'URSSAF — cotisations DSN')
      expect(dsn, `cotisations DSN absentes au mois ${rapport.mois}`).toBeDefined()
      expect(dsn!.montant).toBeGreaterThan(0)
    }
    // Le pli DSN vivant de l'état final inclut bien la formation à taux plein : son montant
    // dépasse la masse × taux (les charges sociales des pools s'y ajoutent).
    const pliDSN = journal.final.guichet?.declarations.find((d) => d.type === 'DSN')
    expect(pliDSN).toBeDefined()
    const masseFinale = (journal.final.poolsETP ?? []).reduce(
      (somme, pool) => somme + pool.etp * pool.brutMoyenMensuel,
      0,
    )
    expect(pliDSN!.montantPreRempli).toBeGreaterThan(
      masseFinale * GROWTH_2026.seuils.s11.contributionFormation,
    )
  })

  it('(b) participation : RSP calculée à la bascule d’année (résultat positif), versée en avril avec le forfait social', () => {
    expect(journal.participationApresBascule).not.toBeNull()
    expect(journal.participationApresBascule!).toBeGreaterThan(0)
    const janvier = journal.rapports[12]!
    expect(janvier.moisCalendaire).toBe(1)
    expect(janvier.alertes.some((a) => a.includes('Réserve spéciale de participation'))).toBe(true)
    const avril = journal.rapports[15]!
    expect(avril.moisCalendaire).toBe(4)
    const versement = ligne(avril.decaissements, 'Participation aux résultats')
    const forfait = ligne(avril.decaissements, 'Forfait social sur la participation')
    expect(versement).toBeDefined()
    expect(versement!.montant).toBeCloseTo(journal.participationApresBascule!, 6)
    expect(forfait).toBeDefined()
    expect(forfait!.montant).toBeGreaterThan(0)
  })

  it('(c) NAO : ouverte (climat 55 < 60 ⇒ délégué syndical), résolue au milieu des bornes par accord, sans exception', () => {
    expect(journal.naoOuverteObservee).toBe(true)
    // Une NAO par année civile jouée : 2026 (climat 55) puis 2027 (obligation annuelle).
    expect(journal.naoResolues.map((r) => r.annee)).toEqual([2026, 2027])
    expect(journal.final.delegueSyndical).toBe(true)
    expect(journal.final.naoAnneeFaite).toBe(2027) // l'état final pointe sur janvier 2028, tour jamais joué
    // Milieu de fourchette ⇒ accord franc (résolution déterministe, nao.ts) : jamais de grève NAO.
    const moisResolus = new Set(journal.naoResolues.map((r) => r.moisDeJeu))
    for (const rapport of journal.rapports) {
      if (!moisResolus.has(rapport.mois)) continue
      expect(rapport.alertes.some((a) => a.includes('NAO : accord signé'))).toBe(true)
    }
    expect(
      journal.final.effetsActifs.some((effet) => effet.evenementId === 'nao-greve'),
    ).toBe(false)
  })

  it('(d) réconciliation de trésorerie EXACTE chaque mois : treso(t+1) = treso(t) + encaissements − décaissements', () => {
    let tresoAttendue = TRESO_ACTE_3
    for (const rapport of journal.rapports) {
      expect(rapport.tresoDebut).toBe(tresoAttendue)
      const sommeEncaissements = rapport.encaissements.reduce((s, l) => s + l.montant, 0)
      const sommeDecaissements = rapport.decaissements.reduce((s, l) => s + l.montant, 0)
      expect(Math.abs(rapport.totalEncaissements - sommeEncaissements)).toBeLessThanOrEqual(1e-6)
      expect(Math.abs(rapport.totalDecaissements - sommeDecaissements)).toBeLessThanOrEqual(1e-6)
      expect(
        Math.abs(
          rapport.tresoFin -
            (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
        ),
      ).toBeLessThanOrEqual(1e-6)
      tresoAttendue = rapport.tresoFin
    }
    expect(journal.final.treso).toBe(tresoAttendue)
  })

  it('(e) aucun NaN ni Infinity : état final et 24 rapports mensuels intégralement finis', () => {
    const nonFinis: string[] = []
    collecterNonFinis(journal.final, 'etat', nonFinis)
    journal.rapports.forEach((rapport, i) => collecterNonFinis(rapport, `rapport[${i}]`, nonFinis))
    expect(nonFinis).toEqual([])
  })

  it('(f) déterminisme (R6) : un second run identique produit exactement le même empire', async () => {
    const second = await jouerRun()
    expect(JSON.stringify(second.final)).toBe(JSON.stringify(journal.final))
    expect(second.rapports).toEqual(journal.rapports)
    expect(second.naoResolues).toEqual(journal.naoResolues)
    expect(second.exerciceForce).toBe(journal.exerciceForce)
    expect(second.participationApresBascule).toBe(journal.participationApresBascule)
  }, 120_000)
})
