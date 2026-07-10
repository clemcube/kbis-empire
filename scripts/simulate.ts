/// <reference path="./node-min.d.ts" />
// Auto-play headless des actes I-II (balance-bot) — ≥ 100 parties simulées avant toute release.
//
// POLITIQUE HEURISTIQUE JOUABLE (politiqueHeuristique) : elle ne lit que l'EtatPartie, comme un
// joueur devant son cockpit — aucune information cachée, aucun accès au RNG :
//   - prix          : prixVente ajusté selon la part de marché du mois précédent
//                     (part < 5 % → −2 %, part > 15 % → +1 %), borné à ±15 % du prixReference ;
//   - marketing     : 4 % du CA facturé mensuel moyen (fenêtre 12 mois), plancher 100 € ;
//   - embauche      : 1 CDI (brut par défaut de l'archétype) si carnet > 1,5 × capacité estimée
//                     ET tréso > 4 × (loyer + coûts fixes) ET masse salariale projetée SOUTENABLE :
//                     la marge NETTE qu'un salarié peut dégager à pleine capacité
//                     (capaciteUnitesParSalarie × prixVente × margeBrute, MOINS les prélèvements
//                     micro proportionnels au CA si le régime est IR_MICRO — en micro, le CA du
//                     salarié est cotisé au premier euro sans déduire son coût) doit couvrir
//                     1,1 × son coût employeur projeté (coutEmployeur/calcMicroSocial, fonctions
//                     moteur pures — le même calcul de coin de table qu'un joueur devant l'écran
//                     d'embauche). Correctif P9 : sans ce garde-fou, les archétypes dont
//                     l'embauche est structurellement déficitaire (marketplace, saas, greentech,
//                     studio ; conseil et agro en micro) mouraient PLUS en DECOUVERTE (demande
//                     dopée ⇒ carnet plein ⇒ embauches à perte en chaîne) qu'en CAUCHEMAR —
//                     jamais le mois d'un licenciement ;
//   - licenciement  : dernier embauché si la marge nette facturée des 3 derniers mois
//                     (CA × margeBrute − prélèvements micro le cas échéant) est inférieure au
//                     coût employeur CHARGÉ de l'équipe sur la même période — l'équipe ne se
//                     paie plus, même en oubliant le loyer ;
//   - rémunération  : 0 tant que l'ARE court (cumul intégral), sinon 60 % du flux net mensuel
//                     moyen (fenêtre 6 mois) s'il est positif ;
//   - relances      : toujours ;
//   - événements    : premier choix ne créant PAS d'irrégularité (effets CA_DISSIMULE /
//                     COTISATIONS_ELUDEES / TVA_ELUDEE exclus), sinon index 0.
//
// CLI : npm run simulate -- --n 20 --mois 60 --difficulte REALISTE --archetype all --seed 1000
// (parties seedées seed + i). Sorties : tableau console par archétype + fichiers
// docs/balance/simulate-<difficulte>-<n>.md et .json (agrégés ensuite par balance-report).

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { ARCHETYPES } from '../src/data/archetypes'
import { EVENTS_ACTES_1_2 } from '../src/data/events'
import { calcMicroSocial } from '../src/engine/fiscal/microSocial'
import { coutEmployeur } from '../src/engine/fiscal/salaryCost'
import { acteCourant } from '../src/engine/sim/acte'
import { creerPartie } from '../src/engine/sim/init'
import { resoudreTour } from '../src/engine/sim/turnResolver'
import { calculerScoreV1 } from '../src/engine/sim/score'
import { multiplicateurActif } from '../src/engine/events/eventEngine'
import type { EffetEvenement } from '../src/engine/events/eventEngine'
import type {
  CauseGameOver,
  DecisionsMensuelles,
  Difficulte,
  EtatPartie,
} from '../src/engine/sim/state'

// ————————————————————————————— Paramètres de DESIGN de la politique —————————————————————————————

export const POLITIQUE_DESIGN = {
  /** Part de marché sous laquelle le prix baisse (−2 %/mois) : on rachète du volume. */
  partFaible: 0.05,
  /** Part de marché au-delà de laquelle le prix monte (+1 %/mois) : on encaisse la position. */
  partForte: 0.15,
  baissePrix: 0.02,
  haussePrix: 0.01,
  /** Borne absolue du prix : ±15 % autour du prix de référence de l'archétype. */
  bornePrix: 0.15,
  /** Budget marketing : 4 % du CA facturé mensuel moyen, plancher 100 €. */
  tauxMarketing: 0.04,
  marketingMin: 100,
  fenetreCaMoyenMois: 12,
  /** Embauche si le carnet dépasse 1,5 mois de capacité ET 4 mois de coûts de structure en caisse. */
  ratioCarnetEmbauche: 1.5,
  ratioTresoEmbauche: 4,
  /**
   * Soutenabilité (correctif P9, anomalie marketplace-services) : n'embaucher que si la marge
   * brute d'un salarié à pleine capacité couvre au moins 1,1 × son coût employeur projeté.
   * La bande de 10 % au-dessus du licenciement (déclenché à 1,0) évite l'oscillation.
   */
  margeSecuriteEmbauche: 1.1,
  /** Licenciement si la marge brute facturée de la fenêtre < coût employeur chargé de la même fenêtre. */
  fenetreLicenciementMois: 3,
  /** Rémunération du fondateur hors ARE : 60 % du flux net mensuel moyen positif. */
  tauxRemunerationFondateur: 0.6,
  fenetreFluxNetMois: 6,
} as const

// Scénario simulé (design) : créateur sortant du salariat avec des droits ARE typiques —
// c'est le parcours de référence des actes I-II (maintien intégral tant que la rému reste à 0).
export const SCENARIO_SIMULATION = {
  areAllocationJournaliere: 40,
  areMoisDroits: 24,
} as const

/** Effets d'événements créant une irrégularité : la politique ne les choisit JAMAIS. */
const EFFETS_IRREGULIERS: ReadonlySet<EffetEvenement['type']> = new Set([
  'CA_DISSIMULE',
  'COTISATIONS_ELUDEES',
  'TVA_ELUDEE',
])

/** Jalons de survie rapportés (bornés à l'horizon simulé). */
const JALONS_SURVIE = [12, 24, 36, 48, 60] as const

/** Une mort avant ce mois est signalée comme « précoce » (candidate mort injuste). */
const SEUIL_MORT_PRECOCE_MOIS = 12

// APPROX — l'historique complet n'est pas nécessaire à la politique (fenêtres ≤ 12 mois) :
// le tronquer entre deux tours évite un coût quadratique de structuredClone sur 60 mois × n parties.
const HISTORIQUE_CONSERVE_MOIS = 12

// ————————————————————————————— Politique heuristique —————————————————————————————

function moyenne(valeurs: number[]): number {
  return valeurs.length === 0 ? 0 : valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length
}

/** Index du premier choix de l'événement dont AUCUN effet ne crée d'irrégularité, sinon 0. */
function choixSansIrregularite(evenementId: string): number {
  const def = EVENTS_ACTES_1_2.find((d) => d.id === evenementId)
  if (def === undefined) return 0
  const index = def.choix.findIndex((choix) =>
    choix.effets.every((effet) => !EFFETS_IRREGULIERS.has(effet.type)),
  )
  return index >= 0 ? index : 0
}

export function politiqueHeuristique(etat: EtatPartie): DecisionsMensuelles {
  const p = POLITIQUE_DESIGN
  const archetype = ARCHETYPES[etat.entreprise.archetypeId]
  const historique = etat.historique
  const dernier = historique[historique.length - 1]

  // Prix : suit la part de marché du mois précédent, borné à ±15 % du prix de référence.
  let prixVente = etat.entreprise.prixVente
  if (dernier !== undefined) {
    if (dernier.partMarche < p.partFaible) prixVente *= 1 - p.baissePrix
    else if (dernier.partMarche > p.partForte) prixVente *= 1 + p.haussePrix
  }
  const reference = etat.entreprise.prixReference
  prixVente = Math.min(
    reference * (1 + p.bornePrix),
    Math.max(reference * (1 - p.bornePrix), prixVente),
  )

  // Marketing : 4 % du CA facturé mensuel moyen observé, plancher 100 €.
  const caMoyen = moyenne(historique.slice(-p.fenetreCaMoyenMois).map((r) => r.caFacture))
  const budgetMarketing = Math.max(p.marketingMin, p.tauxMarketing * caMoyen)

  // APPROX — capacité estimée avec la même formule que le moteur (énergie + effets CAPACITE_MULT
  // + salariés) : toute évolution de turnResolver doit être répercutée ici.
  const capacite =
    etat.entreprise.capaciteUnitesFondateur *
      (0.5 + etat.fondateur.energie / 200) *
      multiplicateurActif(etat, 'CAPACITE_MULT') +
    etat.salaries.reduce((somme, s) => somme + s.productiviteUnitesMois, 0)

  // Marge nette d'un CA facturé : marge brute moins, en régime micro, les prélèvements
  // proportionnels au CA (calcMicroSocial — en micro le CA est cotisé au premier euro,
  // sans déduire le coût d'un éventuel salarié).
  const margeNette = (ca: number): number => {
    const brute = ca * (archetype?.margeBrute ?? 1)
    if (etat.entreprise.regimeImposition !== 'IR_MICRO' || archetype === undefined) return brute
    return brute - calcMicroSocial({ categorie: archetype.categorieMicro, ca }).totalPrelevements
  }

  // Licenciement : la marge nette facturée des 3 derniers mois ne couvre plus le coût
  // employeur chargé de l'équipe sur la même période — l'équipe ne se paie plus, même en
  // oubliant loyer et coûts fixes.
  const fenetreCA = historique.slice(-p.fenetreLicenciementMois)
  const effectif = etat.salaries.length
  const masseSalarialeChargee = etat.salaries.reduce(
    (somme, s) => somme + coutEmployeur({ brutMensuel: s.brutMensuel, effectif }).coutTotal,
    0,
  )
  const licenciementRequis =
    etat.salaries.length > 0 &&
    fenetreCA.length >= p.fenetreLicenciementMois &&
    margeNette(fenetreCA.reduce((somme, r) => somme + r.caFacture, 0)) <
      p.fenetreLicenciementMois * masseSalarialeChargee
  const dernierEmbauche = licenciementRequis
    ? [...etat.salaries].sort((a, b) => b.moisEmbauche - a.moisEmbauche)[0]
    : undefined

  // Embauche (jamais le mois d'un licenciement) : carnet ET trésorerie au vert ET masse
  // salariale projetée soutenable — la marge nette d'un salarié à pleine capacité doit couvrir
  // 1,1 × son coût employeur (correctif P9 : les embauches structurellement déficitaires
  // faisaient mourir marketplace/saas/greentech/studio d'autant plus que la demande était dopée).
  const coutsStructure = etat.entreprise.loyerMensuel + etat.entreprise.coutsFixesMensuels
  const embaucheSoutenable =
    archetype !== undefined &&
    margeNette(archetype.capaciteUnitesParSalarie * prixVente) >=
      p.margeSecuriteEmbauche *
        coutEmployeur({ brutMensuel: archetype.brutMensuelEmbaucheDefaut, effectif: effectif + 1 })
          .coutTotal
  const embaucheRequise =
    !licenciementRequis &&
    embaucheSoutenable &&
    archetype !== undefined &&
    etat.carnetCommandesUnites > p.ratioCarnetEmbauche * capacite &&
    etat.treso > p.ratioTresoEmbauche * coutsStructure

  // Rémunération : 0 tant que l'ARE court (le maintien intégral vaut mieux qu'un salaire abattu),
  // sinon 60 % du flux net mensuel moyen s'il est positif.
  const fluxNetMoyen = moyenne(
    historique.slice(-p.fenetreFluxNetMois).map((r) => r.totalEncaissements - r.totalDecaissements),
  )
  const remunerationFondateur =
    etat.fondateur.areMoisRestants > 0 || fluxNetMoyen <= 0
      ? 0
      : Math.round(p.tauxRemunerationFondateur * fluxNetMoyen)

  const reponsesEvenements: Record<string, number> = {}
  for (const attente of etat.evenementsEnAttente) {
    reponsesEvenements[attente.evenementId] = choixSansIrregularite(attente.evenementId)
  }

  return {
    prixVente,
    budgetMarketing,
    remunerationFondateur,
    relancerClients: true,
    // Guichet réel (P5bis, §7.3.9 BLOQUANT) : le bot signe TOUTES ses déclarations au
    // pré-rempli (hors plis pièges) — sinon toute simulation REALISTE+ meurt par radiation.
    signerToutParapheur: true,
    ...(embaucheRequise && archetype !== undefined
      ? {
          embauches: [
            {
              poste: 'Renfort production',
              brutMensuel: archetype.brutMensuelEmbaucheDefaut,
              contrat: 'CDI' as const,
            },
          ],
        }
      : {}),
    ...(dernierEmbauche !== undefined ? { licenciements: [dernierEmbauche.id] } : {}),
    ...(Object.keys(reponsesEvenements).length > 0 ? { reponsesEvenements } : {}),
  }
}

// ————————————————————————————— Runner de simulation —————————————————————————————

export interface OptionsSimulation {
  n: number
  mois: number
  difficulte: Difficulte
  /** Id d'archétype ou 'all'. */
  archetype: string
  /** Seed de base : la partie i joue avec seed + i. */
  seed: number
}

export interface ResultatPartie {
  seed: number
  archetypeId: string
  /** Mois de jeu où le game over est tombé, null si la partie a tenu tout l'horizon. */
  moisMort: number | null
  gameOver: CauseGameOver | null
  tresoFinale: number
  /** CA facturé des 12 derniers mois joués. */
  caAnnuelFinal: number
  /** Acte le plus avancé atteint pendant la run (1-5, via acteCourant à chaque tour). */
  acteMax: number
  score: number
  titre: string
}

export interface StatsArchetype {
  archetypeId: string
  nom: string
  n: number
  /** survieJalons['12'] = fraction des parties encore vivantes après le mois 12. */
  survieJalons: Record<string, number>
  /** courbeSurvie[m-1] = fraction vivante après le mois m (1 → horizon). */
  courbeSurvie: number[]
  treso: { mediane: number; p10: number; p90: number }
  caAnnuelMedian: number
  score: { mediane: number; p10: number; p90: number }
  /** Comptage par cause ('VIVANTE' pour les parties arrivées au bout). */
  causes: Record<string, number>
  /** Fraction des runs ayant atteint au moins l'acte II / l'acte III. */
  atteinteActes: { acte2: number; acte3: number }
  /** Seeds des morts les plus précoces (à rejouer à la main). */
  seedsAberrantes: number[]
  /** Morts avant le mois SEUIL_MORT_PRECOCE_MOIS : candidates « morts injustes ». */
  mortsPrecoces: number
  parties: ResultatPartie[]
}

export interface SortieSimulation {
  meta: {
    difficulte: Difficulte
    n: number
    mois: number
    seedBase: number
    archetype: string
    jalons: number[]
    scenario: typeof SCENARIO_SIMULATION
  }
  archetypes: Record<string, StatsArchetype>
  /** Médiane, tous archétypes, de la survie à l'horizon (porte d'équilibrage). */
  survieMedianeHorizon: number
}

export function simulerPartie(input: {
  archetypeId: string
  seed: number
  difficulte: Difficulte
  mois: number
}): ResultatPartie {
  const archetype = ARCHETYPES[input.archetypeId]
  if (archetype === undefined) {
    throw new Error(`simulerPartie : archétype inconnu « ${input.archetypeId} »`)
  }
  let etat = creerPartie({
    seed: input.seed,
    archetypeId: input.archetypeId,
    nomEntreprise: `Sim ${archetype.nom}`,
    statut: archetype.statutDepartRecommande,
    difficulte: input.difficulte,
    modeRun: 'EMPIRE',
    areAllocationJournaliere: SCENARIO_SIMULATION.areAllocationJournaliere,
    areMoisDroits: SCENARIO_SIMULATION.areMoisDroits,
  })
  let moisMort: number | null = null
  let acteMax = 1
  for (let m = 1; m <= input.mois; m++) {
    etat = resoudreTour(etat, politiqueHeuristique(etat)).etat
    acteMax = Math.max(acteMax, acteCourant(etat))
    if (etat.gameOver !== null) {
      moisMort = m
      break
    }
    if (etat.historique.length > HISTORIQUE_CONSERVE_MOIS) {
      etat = { ...etat, historique: etat.historique.slice(-HISTORIQUE_CONSERVE_MOIS) }
    }
  }
  const caAnnuelFinal = etat.historique.slice(-12).reduce((somme, r) => somme + r.caFacture, 0)
  const { score, titre } = calculerScoreV1(etat)
  return {
    seed: input.seed,
    archetypeId: input.archetypeId,
    moisMort,
    gameOver: etat.gameOver,
    tresoFinale: etat.treso,
    caAnnuelFinal,
    acteMax,
    score,
    titre,
  }
}

function percentile(valeurs: number[], p: number): number {
  if (valeurs.length === 0) return 0
  const tri = [...valeurs].sort((a, b) => a - b)
  const position = (tri.length - 1) * p
  const bas = Math.floor(position)
  const vBas = tri[bas] ?? 0
  const vHaut = tri[Math.ceil(position)] ?? vBas
  return vBas + (vHaut - vBas) * (position - bas)
}

export function calculerStatsArchetype(
  archetypeId: string,
  parties: ResultatPartie[],
  mois: number,
): StatsArchetype {
  const courbeSurvie: number[] = []
  for (let m = 1; m <= mois; m++) {
    const vivantes = parties.filter((p) => p.moisMort === null || p.moisMort > m).length
    courbeSurvie.push(parties.length > 0 ? vivantes / parties.length : 0)
  }
  const survieJalons: Record<string, number> = {}
  for (const jalon of JALONS_SURVIE) {
    if (jalon <= mois) survieJalons[String(jalon)] = courbeSurvie[jalon - 1] ?? 0
  }
  const causes: Record<string, number> = {}
  for (const partie of parties) {
    const cle = partie.gameOver ?? 'VIVANTE'
    causes[cle] = (causes[cle] ?? 0) + 1
  }
  const mortes = parties
    .filter((p) => p.moisMort !== null)
    .sort((a, b) => (a.moisMort ?? 0) - (b.moisMort ?? 0))
  const tresos = parties.map((p) => p.tresoFinale)
  const scores = parties.map((p) => p.score)
  return {
    archetypeId,
    nom: ARCHETYPES[archetypeId]?.nom ?? archetypeId,
    n: parties.length,
    survieJalons,
    courbeSurvie,
    treso: {
      mediane: percentile(tresos, 0.5),
      p10: percentile(tresos, 0.1),
      p90: percentile(tresos, 0.9),
    },
    caAnnuelMedian: percentile(parties.map((p) => p.caAnnuelFinal), 0.5),
    score: {
      mediane: percentile(scores, 0.5),
      p10: percentile(scores, 0.1),
      p90: percentile(scores, 0.9),
    },
    causes,
    atteinteActes: {
      acte2:
        parties.length > 0
          ? parties.filter((p) => p.acteMax >= 2).length / parties.length
          : 0,
      acte3:
        parties.length > 0
          ? parties.filter((p) => p.acteMax >= 3).length / parties.length
          : 0,
    },
    seedsAberrantes: mortes.slice(0, 5).map((p) => p.seed),
    mortsPrecoces: mortes.filter((p) => (p.moisMort ?? 0) <= SEUIL_MORT_PRECOCE_MOIS).length,
    parties,
  }
}

export function simulerParties(options: OptionsSimulation): SortieSimulation {
  if (!Number.isInteger(options.n) || options.n <= 0) {
    throw new Error(`simulerParties : --n doit être un entier > 0 (reçu ${options.n})`)
  }
  if (!Number.isInteger(options.mois) || options.mois <= 0) {
    throw new Error(`simulerParties : --mois doit être un entier > 0 (reçu ${options.mois})`)
  }
  const archetypeIds =
    options.archetype === 'all' ? Object.keys(ARCHETYPES) : [options.archetype]
  for (const id of archetypeIds) {
    if (ARCHETYPES[id] === undefined) {
      throw new Error(
        `simulerParties : archétype inconnu « ${id} » (attendu : all ou ${Object.keys(ARCHETYPES).join(', ')})`,
      )
    }
  }

  const archetypes: Record<string, StatsArchetype> = {}
  for (const archetypeId of archetypeIds) {
    const parties: ResultatPartie[] = []
    for (let i = 0; i < options.n; i++) {
      parties.push(
        simulerPartie({
          archetypeId,
          seed: options.seed + i,
          difficulte: options.difficulte,
          mois: options.mois,
        }),
      )
    }
    archetypes[archetypeId] = calculerStatsArchetype(archetypeId, parties, options.mois)
  }

  const surviesHorizon = Object.values(archetypes).map(
    (s) => s.courbeSurvie[s.courbeSurvie.length - 1] ?? 0,
  )
  return {
    meta: {
      difficulte: options.difficulte,
      n: options.n,
      mois: options.mois,
      seedBase: options.seed,
      archetype: options.archetype,
      jalons: JALONS_SURVIE.filter((j) => j <= options.mois),
      scenario: SCENARIO_SIMULATION,
    },
    archetypes,
    survieMedianeHorizon: percentile(surviesHorizon, 0.5),
  }
}

// ————————————————————————————— CLI, console et fichiers —————————————————————————————

export function parseArgs(argv: string[]): OptionsSimulation {
  const options: OptionsSimulation = {
    n: 20,
    mois: 60,
    difficulte: 'REALISTE',
    archetype: 'all',
    seed: 1000,
  }
  for (let i = 0; i < argv.length; i++) {
    const brut = argv[i]
    if (brut === undefined || !brut.startsWith('--')) continue
    const egal = brut.indexOf('=')
    const cle = egal >= 0 ? brut.slice(2, egal) : brut.slice(2)
    const valeur = egal >= 0 ? brut.slice(egal + 1) : argv[++i]
    if (valeur === undefined) continue
    switch (cle) {
      case 'n':
        options.n = Number(valeur)
        break
      case 'mois':
        options.mois = Number(valeur)
        break
      case 'difficulte': {
        const d = valeur.toUpperCase()
        if (d !== 'DECOUVERTE' && d !== 'REALISTE' && d !== 'CAUCHEMAR') {
          throw new Error(`--difficulte : DECOUVERTE, REALISTE ou CAUCHEMAR (reçu « ${valeur} »)`)
        }
        options.difficulte = d
        break
      }
      case 'archetype':
        options.archetype = valeur
        break
      case 'seed':
        options.seed = Number(valeur)
        break
      default:
        break
    }
  }
  return options
}

function euros(valeur: number): string {
  return `${Math.round(valeur).toLocaleString('fr-FR')} €`
}

function pourcent(valeur: number): string {
  return `${Math.round(valeur * 100)} %`
}

function resumeCauses(causes: Record<string, number>): string {
  const libelles: Record<string, string> = {
    LIQUIDATION_JUDICIAIRE: 'LJ',
    RADIATION: 'radiation',
    ABANDON: 'abandon',
  }
  const morts = Object.entries(causes)
    .filter(([cle]) => cle !== 'VIVANTE')
    .map(([cle, nb]) => `${libelles[cle] ?? cle}×${nb}`)
  return morts.length > 0 ? morts.join(', ') : 'aucune'
}

function lignesTableau(sortie: SortieSimulation): string[][] {
  const jalons = sortie.meta.jalons
  const entete = [
    'Archétype',
    ...jalons.map((j) => `S@${j}`),
    'Tréso méd.',
    'CA annuel méd.',
    'Score méd.',
    'Game over',
  ]
  const lignes = Object.values(sortie.archetypes).map((s) => [
    s.nom,
    ...jalons.map((j) => pourcent(s.survieJalons[String(j)] ?? 0)),
    euros(s.treso.mediane),
    euros(s.caAnnuelMedian),
    euros(s.score.mediane),
    resumeCauses(s.causes),
  ])
  return [entete, ...lignes]
}

function afficherConsole(sortie: SortieSimulation): void {
  const { difficulte, n, mois, seedBase } = sortie.meta
  console.log(
    `\nSimulation ${difficulte} — ${n} parties/archétype × ${mois} mois (seeds ${seedBase}-${seedBase + n - 1})\n`,
  )
  const table = lignesTableau(sortie)
  const largeurs = (table[0] ?? []).map((_, col) =>
    Math.max(...table.map((ligne) => (ligne[col] ?? '').length)),
  )
  for (const [index, ligne] of table.entries()) {
    console.log(ligne.map((cellule, col) => cellule.padEnd(largeurs[col] ?? 0)).join('  '))
    if (index === 0) console.log(largeurs.map((l) => '—'.repeat(l)).join('  '))
  }
  console.log(
    `\nSurvie médiane tous archétypes à ${mois} mois : ${pourcent(sortie.survieMedianeHorizon)}`,
  )
  const precoces = Object.values(sortie.archetypes).reduce((s, a) => s + a.mortsPrecoces, 0)
  if (precoces > 0) {
    console.log(
      `Morts précoces (≤ ${SEUIL_MORT_PRECOCE_MOIS} mois) : ${precoces} — seeds à rejouer dans le .md`,
    )
  }
}

export function genererMarkdown(sortie: SortieSimulation): string {
  const { difficulte, n, mois, seedBase, archetype } = sortie.meta
  const jalons = sortie.meta.jalons
  const lignes: string[] = [
    `# Simulation d'équilibrage — ${difficulte}`,
    '',
    `- Parties : **${n} par archétype** (archetype = ${archetype}), horizon **${mois} mois**, seeds ${seedBase} à ${seedBase + n - 1}.`,
    `- Scénario : créateur avec ARE (${SCENARIO_SIMULATION.areAllocationJournaliere} €/j, ${SCENARIO_SIMULATION.areMoisDroits} mois de droits), statut de départ recommandé par archétype.`,
    `- Politique : heuristique jouable documentée dans \`scripts/simulate.ts\` (POLITIQUE_DESIGN).`,
    `- **Survie médiane tous archétypes à ${mois} mois : ${pourcent(sortie.survieMedianeHorizon)}**`,
    '',
    '## Synthèse par archétype',
    '',
    `| Archétype | ${jalons.map((j) => `S@${j}`).join(' | ')} | Tréso méd. (p10 / p90) | CA annuel méd. | Score méd. (p10 / p90) | Acte ≥ II | Acte ≥ III | Game over |`,
    `|---|${jalons.map(() => '---').join('|')}|---|---|---|---|---|---|`,
  ]
  for (const s of Object.values(sortie.archetypes)) {
    lignes.push(
      `| ${s.nom} | ${jalons.map((j) => pourcent(s.survieJalons[String(j)] ?? 0)).join(' | ')} | ` +
        `${euros(s.treso.mediane)} (${euros(s.treso.p10)} / ${euros(s.treso.p90)}) | ` +
        `${euros(s.caAnnuelMedian)} | ` +
        `${euros(s.score.mediane)} (${euros(s.score.p10)} / ${euros(s.score.p90)}) | ` +
        `${pourcent(s.atteinteActes.acte2)} | ${pourcent(s.atteinteActes.acte3)} | ` +
        `${resumeCauses(s.causes)} |`,
    )
  }
  lignes.push('', '## Seeds aberrantes à rejouer', '')
  let aucune = true
  for (const s of Object.values(sortie.archetypes)) {
    if (s.seedsAberrantes.length === 0) continue
    aucune = false
    const details = s.parties
      .filter((p) => s.seedsAberrantes.includes(p.seed))
      .map((p) => `${p.seed} (mort mois ${p.moisMort}, ${p.gameOver})`)
      .join(', ')
    lignes.push(`- **${s.nom}** : ${details}`)
  }
  if (aucune) lignes.push('- Aucune partie perdue sur cet horizon.')
  lignes.push(
    '',
    '## Morts précoces (candidates « morts injustes »)',
    '',
    `Morts avant le mois ${SEUIL_MORT_PRECOCE_MOIS} inclus — à rejouer seed par seed pour vérifier qu'une décision évitable existait :`,
    '',
  )
  for (const s of Object.values(sortie.archetypes)) {
    lignes.push(`- ${s.nom} : ${s.mortsPrecoces}`)
  }
  lignes.push('')
  return lignes.join('\n')
}

function main(): void {
  const options = parseArgs(process.argv.slice(2))
  const sortie = simulerParties(options)
  afficherConsole(sortie)
  const dossier = join(process.cwd(), 'docs', 'balance')
  mkdirSync(dossier, { recursive: true })
  const base = `simulate-${options.difficulte.toLowerCase()}-${options.n}`
  writeFileSync(join(dossier, `${base}.json`), JSON.stringify(sortie, null, 2))
  writeFileSync(join(dossier, `${base}.md`), genererMarkdown(sortie))
  console.log(`\nÉcrit : docs/balance/${base}.md et docs/balance/${base}.json`)
}

// Exécution CLI uniquement (pas à l'import par les tests).
const scriptLance = process.argv[1]
if (scriptLance !== undefined && import.meta.url === pathToFileURL(scriptLance).href) {
  main()
}
