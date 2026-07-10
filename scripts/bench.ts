/// <reference path="./node-min.d.ts" />
// P6 — Bench de performance R9 : 60 clôtures mensuelles d'un empire ACTE V mesurées une à
// une, médiane exigée < 200 ms/tour (porte CI, definition of done). L'état de départ charge
// tout ce que l'acte V coûte : groupe coté (IPO réelle), 8 filiales étrangères (conversion
// de change seedée, retenues à la source, prix de transfert, consolidation mensuelle),
// 1 200 ETP en pools (R9), guichet réel signé chaque tour, événements tirés au pool complet.
//
// CLI : npm run bench — sortie médiane / p95 / max, exit code 1 si la médiane dépasse le seuil.
// Le montage (injections + tours de mise en place) suit les conventions des tests
// d'intégration acte V (matelas de trésorerie, historique CAC pour l'éligibilité IPO).

import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { COUNTRIES_2026 } from '../src/data/countries2026'
import { creerPartie } from '../src/engine/sim/init'
import { resoudreTour } from '../src/engine/sim/turnResolver'
import { acteCourant } from '../src/engine/sim/acte'
import type { DecisionsMensuelles, EtatPartie, RapportMensuel } from '../src/engine/sim/state'

// ————————————————————————— Paramètres de DESIGN du bench (aucune valeur légale) —————————————————————————

export const BENCH_DESIGN = {
  /** Porte R9 : médiane des tours mesurés < 200 ms (definition of done, bench en CI). */
  seuilMedianeMs: 200,
  toursMesures: 60,
  seed: 20260710,
  /** Matelas : le bench mesure le COÛT d'un tour, pas la survie — l'empire ne doit pas mourir. */
  tresoDepart: 2_000_000_000,
  /** 1 200 ETP : au-delà du jalon d'entrée en acte V par l'effectif (sim/acte.ts). */
  pools: [
    { service: 'PRODUCTION' as const, etp: 700, brutMoyenMensuel: 3_100 },
    { service: 'COMMERCIAL' as const, etp: 320, brutMoyenMensuel: 3_600 },
    { service: 'ADMIN' as const, etp: 180, brutMoyenMensuel: 3_000 },
  ],
  capitalFilialeEtrangere: 10_000_000,
  /** CA N−1 de référence avant l'IPO + montant levé, calibrés pour un EBITDA consolidé
   * approché ≈ 22 M€ (50 M€ × marge SaaS − masse salariale des 1 200 ETP + 8 filiales) : le
   * flottant (≈ 28 %) tombe dans [minimum Euronext, dilution IPO max] — le moteur borne
   * désormais le placement à la profondeur de marché (montantLeveMaxIPO), une IPO à
   * valorisation nulle n'est plus plaçable. */
  caN1PreIPO: 50_000_000,
  montantIPO: 60_000_000,
  managementFeesMensuels: 150_000,
  dividendeMensuel: 100_000,
} as const

const LIBELLE_HONORAIRES_CAC = 'Honoraires du commissaire aux comptes'

// ————————————————————————— Montage de l'empire acte V —————————————————————————

/** Rapport minimal portant un paiement d'honoraires CAC (un exercice certifié par année). */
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

/** Empire de départ : holding, pools R9, trésorerie de bench, 3 exercices certifiés. */
function partieDepart(): EtatPartie {
  const etat = creerPartie({
    seed: BENCH_DESIGN.seed,
    archetypeId: 'saas-b2b',
    nomEntreprise: 'Empire Bench SAS',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    apportInitial: 100_000,
  })
  etat.treso = BENCH_DESIGN.tresoDepart
  etat.groupe = { holdingCreee: true, filiales: [] }
  etat.poolsETP = BENCH_DESIGN.pools.map((p) => ({ ...p }))
  etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
  etat.entreprise.reputation = 4.5
  return etat
}

/** Tours de mise en place (non mesurés) : 8 filiales étrangères puis l'introduction en bourse. */
function monterEmpire(etat: EtatPartie): EtatPartie {
  const paysEtrangers = Object.keys(COUNTRIES_2026).filter((code) => code !== 'FR')
  let courant = etat
  for (const pays of paysEtrangers) {
    courant = resoudreTour(courant, {
      signerToutParapheur: true,
      creerFilialeEtrangere: {
        pays: pays as keyof typeof COUNTRIES_2026,
        capital: BENCH_DESIGN.capitalFilialeEtrangere,
      },
    }).etat
  }
  courant.compteurs.caN1 = BENCH_DESIGN.caN1PreIPO
  courant = resoudreTour(courant, {
    signerToutParapheur: true,
    entrerEnBourse: { montantLeve: BENCH_DESIGN.montantIPO },
  }).etat

  if (courant.gameOver !== null) {
    throw new Error(`Bench invalide : game over pendant le montage (${courant.gameOver}).`)
  }
  if ((courant.groupe?.filiales.length ?? 0) !== paysEtrangers.length) {
    throw new Error(
      `Bench invalide : ${courant.groupe?.filiales.length ?? 0}/${paysEtrangers.length} filiales étrangères constituées.`,
    )
  }
  if (courant.bourse === undefined) {
    throw new Error("Bench invalide : l'introduction en bourse a échoué.")
  }
  if (acteCourant(courant) !== 5) {
    throw new Error(`Bench invalide : acte ${acteCourant(courant)} au lieu de l'acte V.`)
  }
  return courant
}

/** Décisions d'un tour mesuré : guichet signé, relances, flux intragroupe tournants
 * (fees + dividende vers une filiale différente chaque mois — retenues à la source,
 * assiette prix de transfert et conversions de change travaillent à chaque tour). */
function decisionsDuTour(etat: EtatPartie, tour: number): DecisionsMensuelles {
  const filiales = etat.groupe?.filiales ?? []
  const cible = filiales[tour % Math.max(1, filiales.length)]
  const decisions: DecisionsMensuelles = {
    signerToutParapheur: true,
    relancerClients: true,
  }
  if (cible !== undefined) {
    decisions.verserManagementFees = {
      filialeId: cible.id,
      montant: BENCH_DESIGN.managementFeesMensuels,
    }
    decisions.remonterDividende = { filialeId: cible.id, montant: BENCH_DESIGN.dividendeMensuel }
  }
  return decisions
}

// ————————————————————————— Mesure —————————————————————————

function percentile(valeurs: number[], p: number): number {
  const tri = [...valeurs].sort((a, b) => a - b)
  const position = (tri.length - 1) * p
  const bas = Math.floor(position)
  const vBas = tri[bas] ?? 0
  const vHaut = tri[Math.ceil(position)] ?? vBas
  return vBas + (vHaut - vBas) * (position - bas)
}

export interface ResultatBench {
  medianeMs: number
  p95Ms: number
  maxMs: number
  tours: number
  seuilMs: number
  conforme: boolean
}

export function lancerBench(): ResultatBench {
  let etat = monterEmpire(partieDepart())
  const durees: number[] = []
  for (let tour = 0; tour < BENCH_DESIGN.toursMesures; tour++) {
    const decisions = decisionsDuTour(etat, tour)
    const debut = performance.now()
    const resultat = resoudreTour(etat, decisions)
    durees.push(performance.now() - debut)
    etat = resultat.etat
    if (etat.gameOver !== null) {
      throw new Error(`Bench invalide : game over au tour mesuré ${tour + 1} (${etat.gameOver}).`)
    }
  }
  const medianeMs = percentile(durees, 0.5)
  return {
    medianeMs,
    p95Ms: percentile(durees, 0.95),
    maxMs: Math.max(...durees),
    tours: durees.length,
    seuilMs: BENCH_DESIGN.seuilMedianeMs,
    conforme: medianeMs < BENCH_DESIGN.seuilMedianeMs,
  }
}

function main(): void {
  const r = lancerBench()
  const ms = (v: number): string => `${v.toFixed(2)} ms`
  console.log(
    `\nBench R9 — acte V : ${r.tours} tours mesurés (seed ${BENCH_DESIGN.seed}, ` +
      `${Object.keys(COUNTRIES_2026).length - 1} filiales étrangères, cotée, ` +
      `${BENCH_DESIGN.pools.reduce((s, p) => s + p.etp, 0)} ETP en pools)`,
  )
  console.log(`  médiane : ${ms(r.medianeMs)}/tour   p95 : ${ms(r.p95Ms)}   max : ${ms(r.maxMs)}`)
  if (r.conforme) {
    console.log(`  porte   : médiane < ${r.seuilMs} ms/tour — OK\n`)
  } else {
    console.error(
      `  porte   : médiane < ${r.seuilMs} ms/tour — ÉCHEC (${ms(r.medianeMs)}) : ` +
        `le turnResolver dépasse le budget R9 de l'acte V.\n`,
    )
    process.exitCode = 1
  }
}

// Exécution CLI uniquement (pas à l'import par les tests).
const scriptLance = process.argv[1]
if (scriptLance !== undefined && import.meta.url === pathToFileURL(scriptLance).href) {
  main()
}
