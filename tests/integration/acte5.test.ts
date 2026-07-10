// Intégration P6 — critère de sortie « ACTE V JOUABLE » : une partie EMPIRE montée à
// l'acte IV (holding + filiale française de convention) puis hissée en acte V par la décision
// creerFilialeEtrangere, jouée 18 clôtures UNIQUEMENT via le store (useGameStore.getState()).
// Trajectoire vérifiée : holding → filiale US (dotation + implantation décaissées, acte V
// constaté) → dividende étranger (retenue à la source exacte, crédit conventionnel exact) →
// bascule d'année 2026→2027 (crédit imputé sur l'IS, groupe SOUS le seuil Pilier 2 : absence
// vérifiée) → filiale PL + IPO refusée (ticket minimal) puis réalisée (produit brut, frais,
// flottant conforme, cotée) → profit warning COMMUNIQUER → OPA hostile (rachat d'actions puis
// chevalier blanc : l'offre est repoussée, la partie SURVIT) → bascule 2027→2028 assujettie
// Pilier 2 (top-up 600 000 € — golden T20 en situation — décaissé au tour suivant). Sur la
// même trajectoire : réconciliation de trésorerie EXACTE et chaînée sur les 18 tours (aucun
// patch de trésorerie de la mère en cours de run), zéro NaN/Infinity, déterminisme octet à
// octet (R6 via le store). En marge : OPA hostile SANS défense → PERTE_CONTROLE_OPA et écran
// FIN à la bonne cause ; sauvegarde P5bis (aucun champ acte V) migrée proprement par
// importerJSON puis rejouée sans champ fantôme.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeAll } from 'vitest'
import { clear } from 'idb-keyval'
import { acteCourant, filialeEtrangerePresente } from '../../src/engine/sim/acte'
import { calcIS } from '../../src/engine/fiscal/is'
import { NOM_PART_FLOTTANT } from '../../src/engine/finance/ipo'
import type { EtatEvenements } from '../../src/engine/events/eventEngine'
import type {
  CauseGameOver,
  DecisionsMensuelles,
  EtatPartie,
  FilialeEtat,
  RapportMensuel,
} from '../../src/engine/sim/state'
import { COUNTRIES_2026, INTL_2026 } from '../../src/data/countries2026'
import { GROWTH_2026 } from '../../src/data/growth2026'
import { serialiser } from '../../src/store/saves'
import { useGameStore, type Ecran } from '../../src/store/gameStore'
import { expectClose } from '../helpers'

const DUREE_RUN_TOURS = 18
/** Matelas de trésorerie de test : on mesure la MÉCANIQUE de l'acte V (international, IPO,
 *  Pilier 2, OPA), pas l'équilibrage économique (P9). */
const TRESO_ACTE_5 = 200_000_000
/** Dotations en capital des filiales greenfield (US au T2, PL au T6). */
const CAPITAL_FILIALE = 10_000_000
/** Dividende remonté de la filiale US au T3 — la retenue et le crédit se vérifient à l'euro. */
const DIVIDENDE_US = 100_000
/** Produit brut d'introduction demandé au T7 — calibré pour passer SANS clamp de profondeur
 *  de marché (l'EBITDA consolidé de la trajectoire porte ≈ 107 M€ de pré-money) ET laisser un
 *  flottant assez large (≈ 39 %) pour que le rachat d'actions du T10 ne rende pas le seuil de
 *  contrôle inatteignable — l'OPA doit survivre jusqu'au chevalier blanc du T11. */
const MONTANT_IPO = 70_000_000
/** Convention de test (VIA L'ÉTAT, avant la bascule) : l'exercice 2026 de la mère est réputé
 *  bénéficiaire — l'imputation du crédit conventionnel se vérifie sur un IS exact. */
const RESULTAT_FORCE_2026 = 1_000_000
/** Convention de test (VIA L'ÉTAT, avant la bascule 2027→2028) : l'exercice polonais est
 *  réputé avoir dégagé 10 M€ au taux réduit local — rejoue le golden T20 en situation. */
const PROFIT_PL_2027 = 10_000_000
/** Budget de la défense « rachat d'actions » au T10 (clampé par le moteur : tréso, gisement). */
const BUDGET_RACHAT = 5_000_000
/** Réputation minimale de design pour trouver un chevalier blanc (turnResolver, dupliquée
 *  ici comme ATTENDU de test) — patchée avant le T11, les événements pouvant l'éroder. */
const REPUTATION_CHEVALIER = 4.5
/** Libellé pivot des honoraires CAC (turnResolver) : les comptes certifiés présentables à
 *  l'AMF se DÉRIVENT de l'historique des paiements — dupliqué ici comme fixture. */
const LIBELLE_HONORAIRES_CAC = 'Honoraires du commissaire aux comptes'

const CONFIG_EMPIRE = {
  seed: 20260712,
  archetypeId: 'saas-b2b',
  nomEntreprise: 'Empire SAS',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
} as const

/** Décisions de base de chaque tour : le parapheur déclaratif est signé au pré-rempli (le jeu
 *  honnête du Guichet réel P5bis) — aucune escalade ne vient parasiter la trajectoire. */
const BASE: DecisionsMensuelles = { signerToutParapheur: true }

/** Champs d'état exclusifs à l'acte V (state.ts) — aucun ne doit exister hors acte V. */
const CHAMPS_ACTE_5 = [
  'coursDevises',
  'bourse',
  'opaEnCours',
  'topUpPilier2Du',
  'cbamTonnesAnnee',
  'cbamCoutRegleAnnee',
  'assiettePrixTransfert',
  'creditsImpotConventionnels',
] as const

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

function expectAucunChampActe5(etat: EtatPartie): void {
  for (const champ of CHAMPS_ACTE_5) {
    expect(etat[champ], `champ acte V « ${champ} » posé à tort`).toBeUndefined()
  }
}

/** Rapport mensuel minimal portant un paiement d'honoraires CAC — 3 exercices certifiés
 *  injectés à l'historique au départ (même convention que tests/engine/sim/acte5.test.ts). */
function rapportCAC(mois: number): RapportMensuel {
  return {
    mois,
    moisCalendaire: 6,
    annee: 2020 + mois,
    caFacture: 0,
    ventesUnites: 0,
    encaissements: [],
    decaissements: [{ libelle: LIBELLE_HONORAIRES_CAC, montant: 20_000 }],
    totalEncaissements: 0,
    totalDecaissements: 20_000,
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

/** Filiale FRANÇAISE de convention injectée après la holding : la montée acte IV par le
 *  pipeline M&A complet est déjà couverte par tests/integration/acte4.test.ts — ici elle
 *  porte l'EBITDA consolidé qui rend la valorisation d'introduction crédible. */
function filialeFRConvention(acquiseAuMois: number): FilialeEtat {
  return {
    id: 'fil-fr-convention',
    nom: 'Empire Industries France',
    archetypeId: 'saas-b2b',
    detentionPct: 1,
    ebitdaMensuelMoyen: 1_000_000,
    ca: 3_000_000,
    treso: 5_000_000,
    detteFinanciere: 0,
    managementFeesMensuels: 0,
    acquiseAuMois,
  }
}

/** État de départ : 60 ETP en pools (acte III — creerHolding exige acte ≥ 3), calé sur
 *  septembre 2026 pour traverser DEUX bascules d'année en 18 tours, historique de comptes
 *  certifiés (fixtures CAC), réputation d'IPO. */
function monterEnActe3(base: EtatPartie): EtatPartie {
  const etat = structuredClone(base)
  etat.treso = TRESO_ACTE_5
  etat.meta = { ...etat.meta, mois: 9, moisCalendaire: 9, annee: 2026 }
  etat.salaries = []
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 36, brutMoyenMensuel: 2_500 },
    { service: 'COMMERCIAL', etp: 14, brutMoyenMensuel: 2_800 },
    { service: 'ADMIN', etp: 10, brutMoyenMensuel: 2_300 },
  ]
  etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
  etat.entreprise.reputation = REPUTATION_CHEVALIER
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

function sommePartsDe(etat: EtatPartie): number | null {
  if (etat.capTable === undefined) return null
  return etat.capTable.parts.reduce((somme, p) => somme + p.pct, 0)
}

/** Photo prise après chaque clôture — indexée comme les rapports (suivi[i] = fin du tour i+1). */
interface PhotoTour {
  gameOver: CauseGameOver | null
  ecran: Ecran
  acte: 1 | 2 | 3 | 4 | 5
  isN1: number
  credits: number | null
  topUp: number | null
  cotee: boolean
  flottantPct: number | null
  opa: { titresAcquisPct: number; primePct: number } | null
  profitWarningExige: boolean
  effetProfitWarning: boolean
  fondateurPct: number | null
  sommeParts: number | null
}

interface JournalRun {
  rapports: RapportMensuel[]
  suivi: PhotoTour[]
  final: EtatPartie
  idFilialeUS: string | null
}

/** Pilote DÉTERMINISTE : chaque décision et chaque patch d'état est une fonction pure de
 *  l'état courant — deux exécutions produisent exactement la même trajectoire (R6). Aucun
 *  patch ne touche la trésorerie de la MÈRE : la réconciliation reste chaînée de bout en bout. */
async function jouerRun(): Promise<JournalRun> {
  // P8 — méta-progression remise à zéro : deux runs « identiques » doivent partir du même
  // profil (même seed + même méta ⇒ même run, achievements du rapport compris — R6).
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
  useGameStore.getState().nouvellePartie(CONFIG_EMPIRE)
  useGameStore.setState({ etat: monterEnActe3(etatCourant()) })

  const journal: JournalRun = { rapports: [], suivi: [], final: etatCourant(), idFilialeUS: null }

  const tour = async (decisions: DecisionsMensuelles): Promise<void> => {
    await useGameStore.getState().finDuMois(decisions)
    const rapport = useGameStore.getState().dernierRapport
    if (rapport === null) throw new Error('Clôture sans rapport mensuel : test interrompu.')
    journal.rapports.push(rapport)
    const apres = etatCourant()
    const ext = apres as EtatEvenements
    journal.suivi.push({
      gameOver: apres.gameOver,
      ecran: useGameStore.getState().ecran,
      acte: acteCourant(apres),
      isN1: apres.compteurs.isN1,
      credits: apres.creditsImpotConventionnels ?? null,
      topUp: apres.topUpPilier2Du ?? null,
      cotee: apres.bourse !== undefined,
      flottantPct: apres.bourse?.flottantPct ?? null,
      opa:
        apres.opaEnCours !== undefined
          ? { titresAcquisPct: apres.opaEnCours.titresAcquisPct, primePct: apres.opaEnCours.primePct }
          : null,
      profitWarningExige: ext.profitWarningExige === true,
      effetProfitWarning: apres.effetsActifs.some(
        (e) => e.evenementId === 'profit-warning-communique',
      ),
      fondateurPct: apres.capTable?.parts.find((p) => p.role === 'FONDATEUR')?.pct ?? null,
      sommeParts: sommePartsDe(apres),
    })
  }

  const patcher = (mutation: (etat: EtatPartie) => void): void => {
    const patch = structuredClone(etatCourant())
    mutation(patch)
    useGameStore.setState({ etat: patch })
  }

  await tour({ ...BASE, creerHolding: true }) // T1 (sept. 2026) — le groupe naît, acte IV

  // Filiale FRANÇAISE de convention (le pipeline M&A complet vit dans acte4.test.ts).
  patcher((etat) => {
    etat.groupe!.filiales.push(filialeFRConvention(etat.meta.mois))
  })
  await tour({ ...BASE, creerFilialeEtrangere: { pays: 'US', capital: CAPITAL_FILIALE } }) // T2 — acte V

  const idUS = etatCourant().groupe!.filiales.find((f) => f.pays === 'US')?.id ?? null
  if (idUS === null) throw new Error('Filiale US absente après creerFilialeEtrangere : test interrompu.')
  journal.idFilialeUS = idUS

  await tour({ ...BASE, remonterDividende: { filialeId: idUS, montant: DIVIDENDE_US } }) // T3 — retenue + crédit
  await tour(BASE) // T4 (déc. 2026)

  // Convention de test : l'exercice 2026 de la mère est réputé bénéficiaire (l'exercice
  // naturel de la trajectoire est déficitaire) — l'IS de la bascule se vérifie à l'euro.
  patcher((etat) => {
    etat.compteurs.resultatCumuleAnnee = RESULTAT_FORCE_2026
  })
  await tour(BASE) // T5 (janv. 2027) — bascule : crédit imputé, PAS de Pilier 2 (sous le seuil)

  await tour({
    ...BASE,
    creerFilialeEtrangere: { pays: 'PL', capital: CAPITAL_FILIALE },
    entrerEnBourse: { montantLeve: GROWTH_2026.financement.ipo.montantMin - 1 },
  }) // T6 — filiale PL + IPO refusée (sous le ticket minimal)
  await tour({ ...BASE, entrerEnBourse: { montantLeve: MONTANT_IPO } }) // T7 — IPO réalisée, cotée

  // Le conseil exige un avertissement sur résultats (même convention que l'événement).
  patcher((etat) => {
    ;(etat as EtatEvenements).profitWarningExige = true
  })
  await tour({ ...BASE, reponseProfitWarning: 'COMMUNIQUER' }) // T8

  // Le concurrent lance son OPA hostile (même convention que l'événement — boss acte V).
  patcher((etat) => {
    ;(etat as EtatEvenements).opaHostileEnCours = true
  })
  await tour(BASE) // T9 — offre ouverte sur le flottant, aucune rafle le mois même
  await tour({ ...BASE, rachatActionsDefense: { montant: BUDGET_RACHAT } }) // T10 — défense 1 + première rafle

  // Les événements du run peuvent avoir érodé la réputation : on la repose au niveau exigé
  // par le chevalier blanc (fonction pure de l'état — déterminisme conservé).
  patcher((etat) => {
    etat.entreprise.reputation = REPUTATION_CHEVALIER
  })
  await tour({ ...BASE, chevalierBlanc: true }) // T11 — défense 2 : l'OPA est repoussée, la partie SURVIT

  for (let t = 12; t <= 16; t++) await tour(BASE) // T12-T16 — la vie continue (août-déc. 2027)

  // Conventions de test (VIA L'ÉTAT) : l'exercice polonais est réputé avoir dégagé 10 M€ au
  // taux réduit local et le groupe franchit le seuil Pilier 2 — golden T20 en situation.
  patcher((etat) => {
    const pl = etat.groupe!.filiales.find((f) => f.pays === 'PL')
    if (pl === undefined) throw new Error('Filiale PL absente avant la bascule Pilier 2.')
    pl.resultatFiscalAnnee = PROFIT_PL_2027
    pl.treso = 20_000_000
    etat.compteurs.caFactureAnnee = INTL_2026.pilier2.seuilCAConsolide
  })
  await tour(BASE) // T17 (janv. 2028) — bascule assujettie : top-up Pilier 2 constaté
  await tour(BASE) // T18 — top-up décaissé en échéance fiscale

  journal.final = etatCourant()
  return journal
}

let journal: JournalRun

beforeAll(async () => {
  await clear()
  journal = await jouerRun()
}, 120_000)

describe('ACTE V JOUABLE — 18 clôtures EMPIRE via le store uniquement (saas-b2b, seed 20260712)', () => {
  it('T1 : creerHolding fait naître le groupe (acte IV), immatriculation décaissée', () => {
    expect(journal.rapports).toHaveLength(DUREE_RUN_TOURS)
    expect(journal.final.groupe).toBeDefined()
    expect(journal.final.groupe!.holdingCreee).toBe(true)
    expect(ligne(journal.rapports[0]!.decaissements, 'Immatriculation de la holding')).toBeDefined()
    expect(journal.suivi[0]!.acte).toBe(4)
    expect(journal.suivi[0]!.cotee).toBe(false)
  })

  it('T2 : creerFilialeEtrangere US — dotation et implantation décaissées à l’euro, acte V constaté', () => {
    const t2 = journal.rapports[1]!
    const dotation = ligne(t2.decaissements, 'Dotation en capital — filiale États-Unis')
    const implantation = ligne(t2.decaissements, 'Implantation — États-Unis')
    expect(dotation?.montant).toBe(CAPITAL_FILIALE)
    expect(implantation?.montant).toBe(COUNTRIES_2026.US.coutImplantationFiliale)
    const filialeUS = journal.final.groupe!.filiales.find((f) => f.id === journal.idFilialeUS)
    expect(filialeUS?.pays).toBe('US')
    expect(journal.suivi[1]!.acte).toBe(5)
    expect(filialeEtrangerePresente(journal.final)).toBe(true)
  })

  it('T3 : dividende étranger — retenue à la source exacte, net encaissé, crédit conventionnel exact', () => {
    const taux = COUNTRIES_2026.US.retenueSourceDividendesVersFR
    const net = ligne(
      journal.rapports[2]!.encaissements,
      'Dividende remonté — Empire SAS États-Unis (net de retenue',
    )
    expect(net).toBeDefined()
    expectClose(net!.montant, DIVIDENDE_US * (1 - taux), 1e-6)
    // Détention < 24 mois → droit commun : impôt français (25 %) > retenue → crédit PLEIN.
    expectClose(journal.suivi[2]!.credits ?? 0, DIVIDENDE_US * taux, 1e-6)
    expect(
      journal.rapports[2]!.alertes.some((a) => a.includes('Retenue à la source — États-Unis')),
    ).toBe(true)
  })

  it('T5 (bascule 2026→2027) : crédit conventionnel imputé sur un IS exact — et PAS de Pilier 2 sous le seuil', () => {
    const t5 = journal.rapports[4]!
    expect(t5.moisCalendaire).toBe(1)
    expect(t5.alertes.some((a) => a.includes("Crédits d'impôt conventionnels imputés"))).toBe(true)
    const credit = DIVIDENDE_US * COUNTRIES_2026.US.retenueSourceDividendesVersFR
    const isAttendu = calcIS({ benefice: RESULTAT_FORCE_2026, pmeEligible: true }).impot - credit
    expectClose(journal.suivi[4]!.isN1, isAttendu, 1)
    expect(journal.suivi[4]!.credits).toBeNull()
    // Le groupe est très loin du seuil de CA consolidé : l'imposition minimale mondiale est ABSENTE.
    expect(journal.suivi[4]!.topUp).toBeNull()
    expect(t5.alertes.some((a) => a.toUpperCase().includes('PILIER 2'))).toBe(false)
  })

  it('T6 : IPO sous le ticket minimal refusée par le syndicat — rien ne bouge, la filiale PL naît', () => {
    const t6 = journal.rapports[5]!
    expect(t6.alertes.some((a) => a.includes('ticket minimal'))).toBe(true)
    expect(journal.suivi[5]!.cotee).toBe(false)
    expect(ligne(t6.encaissements, 'Introduction en bourse')).toBeUndefined()
    expect(ligne(t6.decaissements, 'Dotation en capital — filiale Pologne')?.montant).toBe(CAPITAL_FILIALE)
  })

  it('T7 : IPO réalisée — produit brut encaissé SANS clamp, frais au milieu de fourchette, flottant conforme, Σ des parts = 1', () => {
    const t7 = journal.rapports[6]!
    const brut = ligne(t7.encaissements, 'Introduction en bourse — produit brut')
    expect(brut?.montant).toBe(MONTANT_IPO)
    expect(t7.alertes.some((a) => a.includes('Placement réduit'))).toBe(false)
    const frais = ligne(t7.decaissements, "Frais d'introduction en bourse")
    const [cMin = 0, cMax = 0] = GROWTH_2026.financement.ipo.coutsPctMontant
    expectClose(frais!.montant, MONTANT_IPO * ((cMin + cMax) / 2), 1)
    expect(t7.alertes.some((a) => a.includes('COTÉ'))).toBe(true)
    expect(journal.suivi[6]!.cotee).toBe(true)
    expect(journal.suivi[6]!.flottantPct!).toBeGreaterThanOrEqual(
      GROWTH_2026.financement.ipo.flottantMinPctEuronext,
    )
    const flottant = journal.final.capTable!.parts.find((p) => p.nom === NOM_PART_FLOTTANT)
    expect(flottant).toBeDefined()
    expectClose(journal.suivi[6]!.sommeParts!, 1, 1e-9)
    expect(journal.suivi[6]!.acte).toBe(5)
  })

  it('T8 : profit warning COMMUNIQUER — flag consommé, demande refroidie (effet actif borné)', () => {
    expect(journal.suivi[7]!.profitWarningExige).toBe(false)
    expect(journal.suivi[7]!.effetProfitWarning).toBe(true)
    expect(journal.suivi[7]!.gameOver).toBeNull()
  })

  it('T9 : OPA hostile ouverte sur le flottant — prime dans les bornes, aucune rafle le mois même', () => {
    const opa = journal.suivi[8]!.opa
    expect(opa).not.toBeNull()
    const [pMin = 0, pMax = 0] = GROWTH_2026.opa.primeOffre
    expect(opa!.primePct).toBeGreaterThanOrEqual(pMin)
    expect(opa!.primePct).toBeLessThanOrEqual(pMax)
    expect(opa!.titresAcquisPct).toBe(0)
    expect(journal.rapports[8]!.alertes.some((a) => a.includes('OPA HOSTILE ouverte'))).toBe(true)
  })

  it('T10 : défense par rachat d’actions — décaissement borné, fondateur relué, l’initiateur rafle, Σ = 1', () => {
    const rachat = ligne(journal.rapports[9]!.decaissements, "Rachat d'actions — défense anti-OPA")
    expect(rachat).toBeDefined()
    expect(rachat!.montant).toBeGreaterThan(0)
    expect(rachat!.montant).toBeLessThanOrEqual(BUDGET_RACHAT + 1e-6)
    expect(journal.suivi[9]!.fondateurPct!).toBeGreaterThan(journal.suivi[8]!.fondateurPct!)
    expect(journal.suivi[9]!.opa!.titresAcquisPct).toBeGreaterThan(0)
    expect(journal.suivi[9]!.opa!.titresAcquisPct).toBeLessThan(GROWTH_2026.opa.seuilControle)
    expectClose(journal.suivi[9]!.sommeParts!, 1, 1e-9)
    expect(journal.suivi[9]!.gameOver).toBeNull()
  })

  it('T11 : chevalier blanc — l’OPA est repoussée, la partie SURVIT, Σ des parts = 1', () => {
    expect(journal.suivi[10]!.opa).toBeNull()
    expect(journal.rapports[10]!.alertes.some((a) => a.includes('repoussée'))).toBe(true)
    expect(journal.final.capTable!.parts.some((p) => p.nom === 'Chevalier blanc')).toBe(true)
    expectClose(journal.suivi[10]!.sommeParts!, 1, 1e-9)
    expect(journal.suivi[10]!.gameOver).toBeNull()
    expect(journal.suivi[10]!.ecran).toBe('COCKPIT')
  })

  it('T17 (bascule 2027→2028) : groupe assujetti — top-up Pilier 2 = (15 % − 9 %) × 10 M€ = 600 000 € (golden T20 en situation)', () => {
    const t17 = journal.rapports[16]!
    expect(t17.moisCalendaire).toBe(1)
    expect(t17.alertes.some((a) => a.includes('PILIER 2'))).toBe(true)
    expect(t17.alertes.some((a) => a.includes('Pologne'))).toBe(true)
    const tauxPL = COUNTRIES_2026.PL.is.reduit!
    const topUpAttendu = (INTL_2026.pilier2.teiMinimum - tauxPL) * PROFIT_PL_2027
    expectClose(journal.suivi[16]!.topUp ?? 0, topUpAttendu, 1)
  })

  it('T18 : top-up décaissé en échéance fiscale au tour suivant, champ soldé', () => {
    const tauxPL = COUNTRIES_2026.PL.is.reduit!
    const topUpAttendu = (INTL_2026.pilier2.teiMinimum - tauxPL) * PROFIT_PL_2027
    const echeance = ligne(journal.rapports[17]!.decaissements, 'Impôt complémentaire Pilier 2')
    expect(echeance).toBeDefined()
    expectClose(echeance!.montant, topUpAttendu, 1)
    expect(journal.suivi[17]!.topUp).toBeNull()
  })

  it('T18 : la partie vit toujours — acte V, cotée, aucun game over, Σ des parts = 1', () => {
    expect(journal.final.gameOver).toBeNull()
    expect(journal.suivi[17]!.ecran).toBe('COCKPIT')
    expect(journal.suivi[17]!.acte).toBe(5)
    expect(journal.final.bourse).toBeDefined()
    expectClose(sommePartsDe(journal.final)!, 1, 1e-9)
    for (const photo of journal.suivi) expect(photo.gameOver).toBeNull()
  })

  it('réconciliation de trésorerie EXACTE et chaînée sur les 18 tours (aucun patch de trésorerie de la mère)', () => {
    let tresoAttendue = TRESO_ACTE_5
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

  it('aucun NaN ni Infinity : état final et 18 rapports mensuels intégralement finis', () => {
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
    expect(second.idFilialeUS).toBe(journal.idFilialeUS)
  }, 120_000)
})

describe('OPA hostile SANS défense — game over à la bonne cause (via le store uniquement)', () => {
  it('l’initiateur franchit le seuil de contrôle : PERTE_CONTROLE_OPA et écran FIN', async () => {
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie(CONFIG_EMPIRE)
    // Société cotée de convention (flottant 60 % > seuil de contrôle 30 %) sous OPA — le
    // chemin IPO réel est couvert par le run principal.
    const patch = structuredClone(etatCourant())
    patch.treso = 30_000_000
    patch.bourse = { coteeDepuisMois: 1, moisCalendaireIntroduction: 1, flottantPct: 0.6 }
    patch.capTable = {
      parts: [
        { id: 'fondateur', nom: 'Empire SAS', role: 'FONDATEUR', pct: 0.4 },
        { id: 'flottant', nom: NOM_PART_FLOTTANT, role: 'INVESTISSEUR', pct: 0.6 },
      ],
    }
    ;(patch as EtatEvenements).opaHostileEnCours = true
    useGameStore.setState({ etat: patch })

    let dernierRapport: RapportMensuel | null = null
    for (let t = 0; t < 12 && etatCourant().gameOver === null; t++) {
      await useGameStore.getState().finDuMois(BASE)
      dernierRapport = useGameStore.getState().dernierRapport
    }
    const final = etatCourant()
    expect(final.gameOver).toBe('PERTE_CONTROLE_OPA')
    expect(final.gameOver).not.toBe('PERTE_CONTROLE_FONDS')
    expect(useGameStore.getState().ecran).toBe('FIN')
    expect(final.opaEnCours!.titresAcquisPct).toBeGreaterThanOrEqual(GROWTH_2026.opa.seuilControle)
    expect(dernierRapport!.alertes.some((a) => a.includes("l'OPA hostile réussit"))).toBe(true)
  }, 120_000)
})

describe('sauvegarde P5bis (aucun champ acte V) — migration propre par importerJSON', () => {
  it('chargement, poursuite sans champ fantôme, décisions acte V hors gué inertes, réconciliation exacte', async () => {
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie(CONFIG_EMPIRE)
    for (let t = 0; t < 3; t++) await useGameStore.getState().finDuMois(BASE)

    // Sauvegarde « P5bis » simulée : la partie n'a jamais touché l'acte V — AUCUN champ acte V.
    const legacy = structuredClone(etatCourant())
    expectAucunChampActe5(legacy)
    const json = serialiser(legacy)

    useGameStore.getState().importerJSON(json)
    expect(useGameStore.getState().ecran).toBe('COCKPIT')
    expect(JSON.stringify(etatCourant())).toBe(JSON.stringify(legacy))
    expect(useGameStore.getState().dernierRapport).toEqual(legacy.historique.at(-1) ?? null)

    // Un tour joué sur la partie migrée : aucun champ acte V posé, réconciliation exacte.
    await useGameStore.getState().finDuMois(BASE)
    const rapport = useGameStore.getState().dernierRapport!
    expect(rapport.tresoDebut).toBe(legacy.treso)
    expect(
      Math.abs(
        rapport.tresoFin - (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
      ),
    ).toBeLessThanOrEqual(1e-6)
    expectAucunChampActe5(etatCourant())
    expect(etatCourant().gameOver).toBeNull()

    // Décision acte V HORS GUÉ (pas de holding) : inerte — aucun flux, aucun champ posé.
    await useGameStore
      .getState()
      .finDuMois({ ...BASE, creerFilialeEtrangere: { pays: 'US', capital: 1_000_000 } })
    const apres = etatCourant()
    expect(apres.groupe).toBeUndefined()
    expect(
      ligne(useGameStore.getState().dernierRapport!.decaissements, 'Dotation en capital'),
    ).toBeUndefined()
    expectAucunChampActe5(apres)
  }, 120_000)
})
