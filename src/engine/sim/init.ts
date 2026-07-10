// P2 — Création d'une partie (actes I-II) : construit un EtatPartie complet et JSON-pur (R6)
// depuis un archétype de src/data/archetypes.ts. Moteur pur (R5) : aucune mutation, toute
// stochasticité passe par le RNG seedé (fork 'init') — même seed ⇒ même partie.
// Règle R1 : les valeurs LÉGALES (score de légalité initial, durée ACRE, capital minimal,
// fourchette CFE) viennent de LEGAL_FR_2026 ; les constantes locales sont du DESIGN pur.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { ARCHETYPES, DIFFICULTES } from '../../data/archetypes'
import { createRng } from '../rng'
import { baseCommunaleDepuisSeed } from '../fiscal/cfe'
import { creerPret } from '../finance/loans'
import { guichetInitial } from './guichet'
import type { StatutJuridique } from '../types'
import type {
  Concurrent,
  Difficulte,
  EtatPartie,
  ModeRun,
  PeriodiciteUrssaf,
  Pret,
  RegimeImposition,
} from './state'

// Constantes de DESIGN (pas des paramètres légaux) :
/** La partie démarre toujours en janvier 2026 (année de référence de la table légale). */
const ANNEE_DEBUT = 2026
const ENERGIE_INITIALE = 80
/** Réputation de départ = point neutre de l'attractivité (voir pricing.ts : rep 2.5 ⇒ terme 1). */
const REPUTATION_INITIALE = 2.5
/** Part de marché initiale du joueur, tirée uniformément (jeune pousse face aux installés). */
const PART_JOUEUR_MIN = 0.02
const PART_JOUEUR_MAX = 0.05
const MOIS_PAR_TRIMESTRE = 3

export interface CreerPartieInput {
  seed: number
  archetypeId: string
  nomEntreprise: string
  statut: StatutJuridique
  difficulte: Difficulte
  modeRun: ModeRun
  apportInitial?: number
  areAllocationJournaliere?: number
  areMoisDroits?: number
  pretInitial?: { type: 'BANCAIRE' | 'HONNEUR'; montant: number; dureeMois: number }
  /** P5bis — périodicité de la déclaration de CA URSSAF choisie au wizard (MICRO uniquement) :
   * mensuelle = 12 petits prélèvements qui lissent, trimestrielle = 4 gros à provisionner.
   * Défaut MENSUELLE — le choix s'applique dans TOUTES les difficultés. */
  periodiciteUrssaf?: PeriodiciteUrssaf
}

function regimeImpositionInitial(statut: StatutJuridique): RegimeImposition {
  if (statut === 'MICRO') return 'IR_MICRO'
  if (statut === 'EI_REEL') return 'IR_REEL'
  return 'IS'
}

export function creerPartie(input: CreerPartieInput): EtatPartie {
  const archetype = ARCHETYPES[input.archetypeId]
  if (archetype === undefined) {
    throw new Error(`creerPartie : archétype inconnu « ${input.archetypeId} »`)
  }
  const difficulte = DIFFICULTES[input.difficulte]
  const rng = createRng(input.seed).fork('init')

  // Ordre de consommation du RNG figé (déterminisme R6) : base CFE puis part joueur.
  const baseCFECommunale = baseCommunaleDepuisSeed(rng.next())
  const partJoueur = rng.range(PART_JOUEUR_MIN, PART_JOUEUR_MAX)
  const partParConcurrent =
    archetype.concurrents.length > 0 ? (1 - partJoueur) / archetype.concurrents.length : 0
  const concurrents: Concurrent[] = archetype.concurrents.map((c) => ({
    ...c,
    partMarche: partParConcurrent,
  }))

  const prets: Pret[] = []
  let treso = (input.apportInitial ?? archetype.apportInitialDefaut) + difficulte.tresoDepartBonus
  if (input.pretInitial !== undefined) {
    const pret = creerPret({ id: 'pret-initial', ...input.pretInitial })
    prets.push(pret)
    treso += pret.principalRestant // montant réellement débloqué (borné pour le prêt d'honneur)
  }

  // ACRE : 4 trimestres en micro ; 12 mois pour les créateurs au réel/en société (l'exonération
  // dégressive selon revenu est appliquée par cashflow.ts via acreFacteurExoneration).
  const acreMoisRestants =
    input.statut === 'MICRO'
      ? LEGAL_FR_2026.micro.acreDureeTrimestres * MOIS_PAR_TRIMESTRE
      : LEGAL_FR_2026.tns.acreSocietes.dureeMois

  const capitalSocial = LEGAL_FR_2026.statuts[input.statut].capitalMin

  return {
    version: 1,
    meta: {
      seed: input.seed,
      mois: 1,
      moisCalendaire: 1,
      annee: ANNEE_DEBUT,
      difficulte: input.difficulte,
      modeRun: input.modeRun,
    },
    entreprise: {
      nom: input.nomEntreprise,
      archetypeId: archetype.id,
      statut: input.statut,
      // Conservée quel que soit le statut : elle décrit la nature de l'activité (catégorie de
      // franchise TVA, plafonds micro) — le régime micro-social est gaté par regimeImposition.
      categorieMicro: archetype.categorieMicro,
      regimeImposition: regimeImpositionInitial(input.statut),
      regimeTVA: 'FRANCHISE',
      vflActive: false,
      moisCreation: 1,
      acreMoisRestants,
      capitalSocial,
      tauxTVAVentes: archetype.tauxTVAVentes,
      prixVente: archetype.prixReference,
      prixReference: archetype.prixReference,
      margeBrute: archetype.margeBrute,
      budgetMarketing: 0,
      reputation: REPUTATION_INITIALE,
      loyerMensuel: archetype.loyerMensuel,
      coutsFixesMensuels: archetype.coutsFixesMensuels,
      assurancesAnnuelles: archetype.assurancesAnnuelles,
      stocksValeur: 0,
      baseCFECommunale,
      decouvertAutorise: archetype.decouvertAutorise,
      capaciteUnitesFondateur: archetype.capaciteUnitesFondateur,
    },
    fondateur: {
      remunerationMensuelle: 0,
      partsFiscales: 1,
      energie: ENERGIE_INITIALE,
      areAllocationJournaliere: input.areAllocationJournaliere ?? 0,
      areMoisRestants: input.areMoisDroits ?? 0,
      patrimoineNetPreleve: 0,
    },
    treso,
    factures: [],
    salaries: [],
    prets,
    segments: archetype.segments.map((s) => ({ ...s })),
    concurrents,
    saisonnalite: [...archetype.saisonnalite],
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
      tvaNetteCumuleeAnnee: 0,
      anneesDepassementPlafondMicro: 0,
      moisImpayesFiscauxConsecutifs: 0,
      // P4 — capitaux propres approchés initialisés au capital social (C de la participation).
      capitauxPropres: capitalSocial,
      masseSalarialeAnnee: 0,
      coutsVariablesAnnee: 0,
    },
    irregularites: { cotisationsEludees: 0, tvaEludee: 0, caDissimule: 0 },
    effetsActifs: [],
    evenementsVus: [],
    evenementsEnAttente: [],
    scoreLegalite: LEGAL_FR_2026.controles.scoreLegaliteInitial,
    cessation: { active: false, moisDebut: null },
    gameOver: null,
    historique: [],
    // P5bis — Guichet réel : parapheur déclaratif vierge (le premier pli micro n'arrive
    // qu'après le délai légal des 90 jours ; les autres obligations suivent leur calendrier).
    guichet: guichetInitial(input.periodiciteUrssaf ?? 'MENSUELLE'),
  }
}
