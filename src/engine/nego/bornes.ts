// P7 — Bornes moteur des négociations (R2 : le moteur calcule l'ESPACE, l'IA joue DEDANS).
// Chaque persona IA (src/ai/personas) reçoit ces bornes en contexte et sa sortie est clampée
// dans actions.ts puis RE-clampée par le turnResolver au moment d'appliquer la décision —
// l'IA et l'UI ne sont jamais crues sur parole. Fonctions PURES (R5), zéro RNG, zéro mutation.
// Les paramètres légaux (fourchette de taux bancaire, apport minimal, plafond LME des délais
// de paiement, pénalités de retard) viennent de LEGAL_FR_2026 (R1) ; les coefficients de
// négociation sont du DESIGN, commentés un à un.
// Les types retournés sont STRUCTURELLEMENT identiques aux contrats des personas
// (src/ai/personas/{banquier,fournisseur,clientGrandCompte,journaliste}.ts) — la dépendance
// reste à sens unique : src/ai importe le moteur, jamais l'inverse.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { RATIO_MAX_PRET_SUR_CA } from '../finance/loans'
import type { EtatPartie } from '../sim/state'

const MOIS_PAR_AN = 12

// ————————————————————————— Paramètres de DESIGN de la négociation —————————————————————————

/** Fenêtre de durée d'un prêt bancaire professionnel négociable (design — pas une règle). */
const PRET_DUREE_MOIS_MIN = 12
const PRET_DUREE_MOIS_MAX = 84
/** Remise fournisseur : plancher accordé à tout client, plafond aux gros volumes (design). */
const REMISE_FOURNISSEUR_BASE = 0.02
const REMISE_FOURNISSEUR_MAX = 0.1
/** Volume d'achats mensuel (€) auquel la remise atteint le MILIEU de sa course (design). */
const VOLUME_REFERENCE_FOURNISSEUR = 50_000
/** Remise maximale qu'un grand compte peut exiger d'un petit fournisseur (design). */
const REMISE_GRAND_COMPTE_MAX = 0.15
/** Une réputation au plafond divise par deux l'exigence de remise du grand compte (design). */
const ATTENUATION_REMISE_PAR_REPUTATION = 0.5
/** Part du segment B2B qu'un contrat cadre grand compte peut représenter (design). */
const PART_SEGMENT_GRAND_COMPTE_MAX = 0.2
/** Étoiles de réputation en jeu sur UNE interview de crise (design) — l'échelle 0-5 est
 * celle de l'état (EtatEntreprise.reputation). */
const DELTA_REPUTATION_INTERVIEW_MAX = 0.5
const REPUTATION_MAX = 5

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

// ————————————————————————— Prêt bancaire (persona banquier) —————————————————————————

/** Structurellement identique à BornesPret (src/ai/personas/banquier.ts). */
export interface BornesPret {
  montantMax: number
  tauxAnnuelMin: number
  tauxAnnuelMax: number
  dureeMoisMin: number
  dureeMoisMax: number
}

/**
 * Bornes d'une négociation de prêt bancaire — MÊME mécanique d'octroi que evaluerDemandePret
 * (finance/loans) : le montant maximal est le plus contraignant du ratio prudentiel
 * (RATIO_MAX_PRET_SUR_CA × CA annualisé, design) et de la contrainte d'apport légale
 * (apport ≥ apportMinPct × montant ⇒ montant ≤ apport / apportMinPct) ; un prêt bancaire déjà
 * en cours ferme le guichet. La fourchette de taux est la fourchette légale
 * LEGAL_FR_2026.aidesCreateur.pretBancaire, dont le PLANCHER remonte quand le score de
 * légalité baisse (design : un dossier douteux n'obtient jamais le meilleur taux) —
 * à score 100 toute la fourchette est ouverte, à score 0 seul le taux plafond reste.
 */
export function bornesPret(input: {
  tresorerieDisponible: number
  caAnnualise: number
  scoreLegalite: number
  dejaPretBancaire: boolean
}): BornesPret {
  const { apportMinPct, tauxMin, tauxMax } = LEGAL_FR_2026.aidesCreateur.pretBancaire
  const apport = Math.max(0, input.tresorerieDisponible)
  const montantMax = input.dejaPretBancaire
    ? 0
    : Math.max(
        0,
        Math.min(RATIO_MAX_PRET_SUR_CA * Math.max(0, input.caAnnualise), apport / apportMinPct),
      )
  const solvabilite = clamp(input.scoreLegalite, 0, 100) / 100
  return {
    montantMax,
    tauxAnnuelMin: tauxMin + (1 - solvabilite) * (tauxMax - tauxMin),
    tauxAnnuelMax: tauxMax,
    dureeMoisMin: PRET_DUREE_MOIS_MIN,
    dureeMoisMax: PRET_DUREE_MOIS_MAX,
  }
}

/** Adaptateur d'état : mêmes conventions que le turnResolver (APPROX — CA annualisé estimé
 * par la banque : dernier mois encaissé × 12 ; apport = trésorerie positive). */
export function bornesPretDepuisEtat(etat: EtatPartie): BornesPret {
  return bornesPret({
    tresorerieDisponible: etat.treso,
    caAnnualise: etat.compteurs.caEncaisseMoisPrecedent * MOIS_PAR_AN,
    scoreLegalite: etat.scoreLegalite,
    dejaPretBancaire: etat.prets.some((p) => p.type === 'BANCAIRE' && p.moisRestants > 0),
  })
}

// ————————————————————————— Fournisseur —————————————————————————

/** Structurellement identique à BornesFournisseur (src/ai/personas/fournisseur.ts). */
export interface BornesFournisseur {
  remiseMaxPct: number
  delaiPaiementMinJours: number
  delaiPaiementMaxJours: number
}

/**
 * Bornes d'une négociation fournisseur : la remise maximale CROÎT avec le volume d'achats
 * mensuel (courbe saturante de design — plancher REMISE_FOURNISSEUR_BASE pour tout client,
 * asymptote REMISE_FOURNISSEUR_MAX aux très gros volumes, mi-course à
 * VOLUME_REFERENCE_FOURNISSEUR). Le délai de paiement se négocie du comptant au PLAFOND LÉGAL
 * inter-entreprises (LME) : LEGAL_FR_2026.encaissements.delaiMaxFactureJours (R1) — aucun
 * fournisseur du jeu n'accorde un délai hors la loi.
 */
export function bornesFournisseur(input: { volumeAchatsMensuel: number }): BornesFournisseur {
  const volume = Math.max(0, input.volumeAchatsMensuel)
  return {
    remiseMaxPct:
      REMISE_FOURNISSEUR_BASE +
      (REMISE_FOURNISSEUR_MAX - REMISE_FOURNISSEUR_BASE) *
        (volume / (volume + VOLUME_REFERENCE_FOURNISSEUR)),
    delaiPaiementMinJours: 0,
    delaiPaiementMaxJours: LEGAL_FR_2026.encaissements.delaiMaxFactureJours,
  }
}

/** Adaptateur d'état : volume d'achats ≈ coûts variables du dernier mois encaissé
 * (CA × (1 − marge brute)) — APPROX, même modèle de coûts que le turnResolver. */
export function bornesFournisseurDepuisEtat(etat: EtatPartie): BornesFournisseur {
  return bornesFournisseur({
    volumeAchatsMensuel:
      etat.compteurs.caEncaisseMoisPrecedent * (1 - etat.entreprise.margeBrute),
  })
}

// ————————————————————————— Client grand compte —————————————————————————

/** Sur-ensemble structurel de BornesClientGrandCompte (src/ai/personas/clientGrandCompte.ts) :
 * les champs supplémentaires (volume du contrat, droits à pénalités) informent l'UI et la
 * session — le clamp des personas n'utilise que remiseMaxPct / delaiPaiementMaxJours. */
export interface BornesClientGrandCompte {
  remiseMaxPct: number
  delaiPaiementMaxJours: number
  /** Volume mensuel maximal (unités) qu'un contrat cadre peut représenter (design). */
  volumeUnitesMoisMax: number
  /** Droits LÉGAUX du fournisseur impayé (R1) — dus de plein droit, rappelés au contrat. */
  indemniteForfaitaireParFacture: number
  /** Taux annuel des pénalités de retard légales : taux BCE + majoration (R1). */
  tauxPenalitesRetardAnnuel: number
}

/**
 * Bornes d'un contrat cadre grand compte : la remise exigible DÉCROÎT avec la réputation du
 * fournisseur (design — un fournisseur réputé se fait moins essorer), le délai de paiement
 * imposé est plafonné au MAXIMUM LÉGAL LME (le grand compte qui exige plus est hors la loi —
 * c'est la leçon), le volume est une fraction de design du segment B2B visé, et les pénalités
 * de retard légales (indemnité forfaitaire, taux BCE majoré) sont rappelées telles quelles.
 */
export function bornesClientGC(input: {
  tailleSegmentB2BUnitesMois: number
  reputation: number
}): BornesClientGrandCompte {
  const { delaiMaxFactureJours, indemniteForfaitaireParFacture, tauxBCE, majorationPenalites } =
    LEGAL_FR_2026.encaissements
  const reputation = clamp(input.reputation, 0, REPUTATION_MAX)
  return {
    remiseMaxPct:
      REMISE_GRAND_COMPTE_MAX *
      (1 - ATTENUATION_REMISE_PAR_REPUTATION * (reputation / REPUTATION_MAX)),
    delaiPaiementMaxJours: delaiMaxFactureJours,
    volumeUnitesMoisMax:
      PART_SEGMENT_GRAND_COMPTE_MAX * Math.max(0, input.tailleSegmentB2BUnitesMois),
    indemniteForfaitaireParFacture,
    tauxPenalitesRetardAnnuel: tauxBCE + majorationPenalites,
  }
}

/** Adaptateur d'état : le contrat cadre vise les segments B2B du marché de la partie. */
export function bornesClientGCDepuisEtat(etat: EtatPartie): BornesClientGrandCompte {
  return bornesClientGC({
    tailleSegmentB2BUnitesMois: etat.segments
      .filter((s) => s.b2b)
      .reduce((somme, s) => somme + s.tailleUnitesMois, 0),
    reputation: etat.entreprise.reputation,
  })
}

// ————————————————————————— Interview de crise (persona journaliste) —————————————————————————

/** Structurellement identique à BornesReputation (src/ai/personas/journaliste.ts). */
export interface BornesInterview {
  deltaReputationMin: number
  deltaReputationMax: number
}

/**
 * Bornes d'impact d'UNE interview de crise sur la réputation : au plus
 * DELTA_REPUTATION_INTERVIEW_MAX étoile dans chaque sens (design), ET jamais au-delà de
 * l'échelle [0, REPUTATION_MAX] — les bornes dépendent donc de la réputation courante
 * (à 5 étoiles on ne peut que descendre, à 0 que remonter).
 */
export function bornesInterview(input: { reputation: number }): BornesInterview {
  const reputation = clamp(input.reputation, 0, REPUTATION_MAX)
  return {
    deltaReputationMin: -Math.min(DELTA_REPUTATION_INTERVIEW_MAX, reputation),
    deltaReputationMax: Math.min(DELTA_REPUTATION_INTERVIEW_MAX, REPUTATION_MAX - reputation),
  }
}

export function bornesInterviewDepuisEtat(etat: EtatPartie): BornesInterview {
  return bornesInterview({ reputation: etat.entreprise.reputation })
}
