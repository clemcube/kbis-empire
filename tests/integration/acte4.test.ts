// Intégration P5 — critère de sortie « ACTE IV JOUABLE » : une partie EMPIRE montée à
// l'acte III (60 ETP en pools) puis hissée en acte IV par la décision creerHolding, jouée
// 10 clôtures UNIQUEMENT via le store (useGameStore.getState()). Trajectoire vérifiée :
// holding (apport-cession 150-0 B ter) → cible signalée (flag d'événement CIBLE_MA_SURGIT
// posé via l'état) → due diligence → offre au prix demandé financée par LBO → management
// fees + dividende remonté → consolidation présente à chaque rapport → bris de covenant
// (dette senior portée à un niveau insoutenable VIA L'ÉTAT — convention de test) → waiver
// négocié, la partie continue → deux bris consécutifs sans waiver → PERTE_CONTROLE_FONDS
// et écran FIN avec la bonne cause. Sur la même trajectoire : réconciliation de trésorerie
// EXACTE et chaînée sur les 10 tours (aucun patch de trésorerie en cours de run), zéro
// NaN/Infinity dans l'état et les rapports, déterminisme octet à octet (R6 via le store).

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeAll } from 'vitest'
import { clear } from 'idb-keyval'
import { acteCourant } from '../../src/engine/sim/acte'
import type { EtatEvenements } from '../../src/engine/events/eventEngine'
import type {
  CauseGameOver,
  DecisionsMensuelles,
  EtatPartie,
  RapportMensuel,
} from '../../src/engine/sim/state'
import { useGameStore, type Ecran } from '../../src/store/gameStore'

const DUREE_RUN_TOURS = 10
/** Matelas de trésorerie de test : on mesure la MÉCANIQUE de l'acte IV (holding, M&A, LBO,
 *  covenant, consolidation), pas l'équilibrage économique (P9). */
const TRESO_ACTE_4 = 30_000_000
/** Dette senior patchée VIA L'ÉTAT avant T7 : ratio dette nette / EBITDA écrasé quel que
 *  soit l'EBITDA consolidé — le bris de covenant est certain (convention de test). */
const DETTE_LBO_INSOUTENABLE = 500_000_000
/** Budget de due diligence à 1,5 % du prix : fiabilité maximale de l'audit (design moteur). */
const DD_BUDGET_PCT_PRIX = 0.015
/** Fourchette de design du coût du waiver (brisDeCovenant) : 0,5-1 % de la dette restante. */
const WAIVER_COUT_PCT = [0.005, 0.01] as const

const CONFIG_GROUPE = {
  seed: 4242,
  archetypeId: 'saas-b2b',
  nomEntreprise: 'Empire SAS',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
} as const

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

/** État de départ « monté à l'acte III » : 60 ETP en pools — creerHolding exige acte ≥ 3. */
function monterEnActe3(base: EtatPartie): EtatPartie {
  const etat = structuredClone(base)
  etat.treso = TRESO_ACTE_4
  etat.salaries = []
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 36, brutMoyenMensuel: 2_500 },
    { service: 'COMMERCIAL', etp: 14, brutMoyenMensuel: 2_800 },
    { service: 'ADMIN', etp: 10, brutMoyenMensuel: 2_300 },
  ]
  return etat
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

/** Photo prise après chaque clôture — indexée comme les rapports (suivi[i] = fin du tour i+1). */
interface PhotoTour {
  gameOver: CauseGameOver | null
  ecran: Ecran
  brisConsecutifs: number | null
  waiversUtilises: number | null
  detteRestante: number | null
}

interface JournalRun {
  rapports: RapportMensuel[]
  suivi: PhotoTour[]
  final: EtatPartie
  cible: { id: string; nom: string; prixDemande: number } | null
  filialeId: string | null
}

/** Pilote DÉTERMINISTE : chaque décision et chaque patch d'état est une fonction pure de
 *  l'état courant — deux exécutions produisent exactement la même trajectoire (R6). */
async function jouerRun(): Promise<JournalRun> {
  // P8 — méta-progression remise à zéro : deux runs « identiques » doivent partir du même
  // profil (même seed + même méta ⇒ même run, achievements du rapport compris — R6).
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
  useGameStore.getState().nouvellePartie(CONFIG_GROUPE)
  useGameStore.setState({ etat: monterEnActe3(etatCourant()) })

  const journal: JournalRun = {
    rapports: [],
    suivi: [],
    final: etatCourant(),
    cible: null,
    filialeId: null,
  }

  const tour = async (decisions: DecisionsMensuelles): Promise<void> => {
    await useGameStore.getState().finDuMois(decisions)
    const rapport = useGameStore.getState().dernierRapport
    if (rapport === null) throw new Error('Clôture sans rapport mensuel : test interrompu.')
    journal.rapports.push(rapport)
    const apres = etatCourant()
    journal.suivi.push({
      gameOver: apres.gameOver,
      ecran: useGameStore.getState().ecran,
      brisConsecutifs: apres.lboEnCours?.brisConsecutifs ?? null,
      waiversUtilises: apres.lboEnCours?.waiversUtilises ?? null,
      detteRestante: apres.lboEnCours?.detteRestante ?? null,
    })
  }

  const patcher = (mutation: (etat: EtatPartie) => void): void => {
    const patch = structuredClone(etatCourant())
    mutation(patch)
    useGameStore.setState({ etat: patch })
  }

  await tour({ creerHolding: true }) // T1 — apport-cession : le groupe naît, acte IV

  // Le banquier d'affaires signale une cible : flag de l'effet CIBLE_MA_SURGIT posé via
  // l'état (même convention que l'événement `banquier-affaires-cible`), consommé à T2.
  patcher((etat) => {
    ;(etat as EtatEvenements).cibleMASignalee = true
  })
  await tour({}) // T2 — dossier de cible généré à la clôture

  const cible = etatCourant().ciblesMA?.[0]
  if (cible === undefined) throw new Error('Aucune cible au pipeline après le signal : test interrompu.')
  journal.cible = { id: cible.id, nom: cible.nom, prixDemande: cible.prixDemande }

  await tour({
    lancerDueDiligence: { cibleId: cible.id, budget: cible.prixDemande * DD_BUDGET_PCT_PRIX },
  }) // T3 — due diligence à fiabilité maximale
  await tour({
    faireOffre: { cibleId: cible.id, montant: cible.prixDemande },
    monterLBO: { cibleId: cible.id, levier: 4 },
  }) // T4 — closing financé par LBO

  const filiale = etatCourant().groupe?.filiales[0]
  if (filiale === undefined) throw new Error('Aucune filiale au closing : test interrompu.')
  journal.filialeId = filiale.id

  await tour({ verserManagementFees: { filialeId: filiale.id, montant: 5_000 } }) // T5
  await tour({ remonterDividende: { filialeId: filiale.id, montant: 10_000 } }) // T6

  // Bris de covenant forcé VIA L'ÉTAT : la dette senior est portée à un niveau insoutenable
  // (la trésorerie n'est PAS touchée — la réconciliation reste chaînée de bout en bout).
  patcher((etat) => {
    if (etat.lboEnCours === undefined) throw new Error('LBO absent avant le bris forcé.')
    etat.lboEnCours.detteRestante = DETTE_LBO_INSOUTENABLE
  })
  await tour({}) // T7 — premier bris : alerte, compteur à 1, la partie continue
  await tour({ demanderWaiver: true }) // T8 — waiver négocié : compteur soldé, la partie continue
  await tour({}) // T9 — nouveau bris (1er de la série fatale)
  await tour({}) // T10 — 2e bris consécutif sans waiver : PERTE_CONTROLE_FONDS, écran FIN

  journal.final = etatCourant()
  return journal
}

let journal: JournalRun

beforeAll(async () => {
  await clear()
  journal = await jouerRun()
}, 120_000)

describe('ACTE IV JOUABLE — 10 clôtures EMPIRE via le store uniquement (saas-b2b, seed 4242)', () => {
  it('creerHolding fait naître le groupe : PV en report, immatriculation décaissée, acte IV', () => {
    expect(journal.rapports).toHaveLength(DUREE_RUN_TOURS)
    expect(journal.final.groupe).toBeDefined()
    expect(journal.final.groupe!.holdingCreee).toBe(true)
    expect(journal.final.groupe!.plusValueEnReport).toBeGreaterThanOrEqual(0)
    expect(acteCourant(journal.final)).toBe(4)
    const t1 = journal.rapports[0]!
    expect(ligne(t1.decaissements, 'Immatriculation de la holding')).toBeDefined()
    expect(t1.alertes.some((a) => a.includes('150-0 B ter'))).toBe(true)
  })

  it('le flag CIBLE_MA_SURGIT force le dossier de cible, consommé à la clôture', () => {
    expect(journal.cible).not.toBeNull()
    expect(journal.cible!.prixDemande).toBeGreaterThan(0)
    const t2 = journal.rapports[1]!
    expect(t2.alertes.some((a) => a.includes('Dossier de cible'))).toBe(true)
    expect((journal.final as EtatEvenements).cibleMASignalee).toBeUndefined()
  })

  it('due diligence décaissée (T3) puis closing LBO (T4) : dette tirée, acquisition payée, filiale au groupe', () => {
    const dd = ligne(journal.rapports[2]!.decaissements, 'Due diligence')
    expect(dd).toBeDefined()
    expect(dd!.montant).toBeCloseTo(journal.cible!.prixDemande * DD_BUDGET_PCT_PRIX, 6)
    const t4 = journal.rapports[3]!
    expect(ligne(t4.encaissements, 'Dette senior LBO')).toBeDefined()
    expect(ligne(t4.decaissements, 'Acquisition')).toBeDefined()
    expect(journal.final.groupe!.filiales).toHaveLength(1)
    expect(journal.final.groupe!.filiales[0]!.id).toBe(journal.filialeId)
    expect(journal.final.lboEnCours).toBeDefined()
  })

  it('management fees (T5) et dividende remonté (T6) : flux réels encaissés par la mère', () => {
    const fees = ligne(journal.rapports[4]!.encaissements, 'Management fees')
    expect(fees).toBeDefined()
    expect(fees!.montant).toBeGreaterThan(0)
    const dividende = ligne(journal.rapports[5]!.encaissements, 'Dividende remonté')
    expect(dividende).toBeDefined()
    expect(dividende!.montant).toBeGreaterThan(0)
    expect(journal.rapports[5]!.alertes.some((a) => a.includes('réintégrés au résultat imposable'))).toBe(true)
  })

  it('la consolidation accompagne chaque rapport du groupe, filiale au périmètre dès le closing', () => {
    journal.rapports.forEach((rapport, i) => {
      expect(rapport.consolidation, `consolidation absente au tour ${i + 1}`).toBeDefined()
      expect(rapport.consolidation!.caConsolide).toBeGreaterThanOrEqual(rapport.caFacture - 1e-6)
      // Dès le closing (T4), le CA de la filiale entre au périmètre : conso > CA de la mère.
      if (i >= 3) expect(rapport.consolidation!.caConsolide).toBeGreaterThan(rapport.caFacture)
    })
    // Détention 100 % : aucun intérêt minoritaire sur toute la trajectoire.
    for (const rapport of journal.rapports) {
      expect(rapport.consolidation!.interetsMinoritaires).toBe(0)
    }
  })

  it('bris de covenant (T7) : alerte, compteur à 1, la partie continue', () => {
    expect(journal.rapports[6]!.alertes.some((a) => a.includes('BRIS DE COVENANT'))).toBe(true)
    expect(journal.suivi[6]!.brisConsecutifs).toBe(1)
    expect(journal.suivi[6]!.gameOver).toBeNull()
    expect(journal.suivi[6]!.ecran).toBe('COCKPIT')
  })

  it('waiver négocié (T8) : coût décaissé dans la fourchette 0,5-1 % de la dette, compteur soldé, la partie continue', () => {
    const waiver = ligne(journal.rapports[7]!.decaissements, 'Waiver de covenant')
    expect(waiver).toBeDefined()
    const [coutMin, coutMax] = WAIVER_COUT_PCT
    const dette = journal.suivi[7]!.detteRestante!
    expect(waiver!.montant).toBeGreaterThanOrEqual(dette * coutMin - 1)
    expect(waiver!.montant).toBeLessThanOrEqual(dette * coutMax + 1)
    expect(journal.suivi[7]!.brisConsecutifs).toBe(0)
    expect(journal.suivi[7]!.waiversUtilises).toBe(1)
    expect(journal.suivi[7]!.gameOver).toBeNull()
    expect(journal.suivi[7]!.ecran).toBe('COCKPIT')
  })

  it('deux bris consécutifs sans waiver (T9-T10) : PERTE_CONTROLE_FONDS et écran FIN avec la bonne cause', () => {
    expect(journal.rapports[8]!.alertes.some((a) => a.includes('BRIS DE COVENANT'))).toBe(true)
    expect(journal.suivi[8]!.brisConsecutifs).toBe(1)
    expect(journal.suivi[8]!.gameOver).toBeNull()
    expect(journal.suivi[9]!.gameOver).toBe('PERTE_CONTROLE_FONDS')
    expect(journal.final.gameOver).toBe('PERTE_CONTROLE_FONDS')
    expect(journal.suivi[9]!.ecran).toBe('FIN')
    expect(useGameStore.getState().ecran).toBe('FIN')
    expect(
      journal.rapports[9]!.alertes.some((a) => a.includes('bris de covenant consécutif sans waiver')),
    ).toBe(true)
  })

  it('réconciliation de trésorerie EXACTE et chaînée sur les 10 tours (aucun patch de trésorerie)', () => {
    let tresoAttendue = TRESO_ACTE_4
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

  it('aucun NaN ni Infinity : état final et 10 rapports mensuels intégralement finis', () => {
    const nonFinis: string[] = []
    collecterNonFinis(journal.final, 'etat', nonFinis)
    journal.rapports.forEach((rapport, i) => collecterNonFinis(rapport, `rapport[${i}]`, nonFinis))
    expect(nonFinis).toEqual([])
  })

  it('déterminisme (R6) : un second run identique produit exactement le même empire, octet à octet', async () => {
    const second = await jouerRun()
    expect(JSON.stringify(second.final)).toBe(JSON.stringify(journal.final))
    expect(second.rapports).toEqual(journal.rapports)
    expect(second.suivi).toEqual(journal.suivi)
    expect(second.cible).toEqual(journal.cible)
    expect(second.filialeId).toBe(journal.filialeId)
  }, 120_000)
})
