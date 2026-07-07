// P4 — NAO et climat social (acte III). L'obligation de négocier vient de GROWTH_2026
// (seuils.s50.naoSiDelegueSyndical) côté appelant — ce module porte la MÉCANIQUE de
// négociation : bornes moteur (le persona IA de P7 jouera dedans), résolution d'une
// proposition, évolution du climat social.
// Fonctions PURES (R5), stochasticité via le RNG seedé (R6). Les coefficients sont du
// DESIGN de négociation (pas des valeurs légales), commentés un à un.
//
// Intention de design : la NAO annuelle est un vrai dilemme — payer la paix sociale
// (masse salariale durablement plus chère) ou risquer la grève (capacité perdue,
// climat durablement abîmé). Le climat social est la mémoire longue de ces choix.

import type { Rng } from '../rng'

export interface BornesNAO {
  /** Augmentation générale minimale « décente » (taux annuel, ex. 0.02 = 2 %). */
  augmentationMin: number
  /** Augmentation au-delà de laquelle les syndicats signent des deux mains. */
  augmentationMax: number
  /** Prime exceptionnelle maximale attendue par salarié (€). */
  primeMax: number
}

export interface ResultatNAO {
  accepte: boolean
  /** Jours de grève du mois (0 si pas de conflit) — perte de capacité câblée par l'intégrateur. */
  greveJours: number
  nouveauClimat: number
}

export type EvenementClimat =
  | 'AUGMENTATION'
  | 'LICENCIEMENT'
  | 'PARTICIPATION_VERSEE'
  | 'IMPAYE_SALAIRES'
  | 'GREVE'

// ————————————————————————— Paramètres de DESIGN de la négociation —————————————————————————

/** Plancher : les salariés exigent au moins 60 % de l'inflation (défense du pouvoir d'achat). */
const PART_INFLATION_MIN = 0.6
/** Plafond : inflation entière + 30 % de la croissance du CA (partage des fruits). */
const PART_CROISSANCE_MAX = 0.3
/** Climat dégradé (< 40) : les revendications montent d'un point de pourcentage. */
const SEUIL_CLIMAT_TENDU = 40
const SUPPLEMENT_CLIMAT_TENDU = 0.01
/** Bornes absolues des taux d'augmentation NAO : [0, 8 %] (design — au-delà, hors-jeu). */
const AUGMENTATION_PLANCHER = 0
const AUGMENTATION_PLAFOND = 0.08
/** Prime de référence 800 €, modulée ±50 % par la croissance du CA (pas de croissance = prime rognée). */
const PRIME_BASE = 800
const MODULATION_PRIME_CROISSANCE = 0.5
/** Résolution : probabilité d'accepter dans la fourchette basse — pente sur la position,
 * influence du climat (±0.2 à climat 0/100) et de la prime (+0.15 max), bornée [0.05, 0.95]. */
const PROBA_BASE = 0.15
const PROBA_PENTE_POSITION = 1.4
const PROBA_DIVISEUR_CLIMAT = 250
const PROBA_BONUS_PRIME = 0.15
/** Gains/pertes de climat (design) : accord franc +5..+10, accord arraché +2..+6,
 * refus sans grève −3..−8, grève −10..−20 sur 3..10 jours. */
const CLIMAT_ACCORD_FRANC: [number, number] = [5, 10]
const CLIMAT_ACCORD_ARRACHE: [number, number] = [2, 6]
const CLIMAT_REFUS: [number, number] = [3, 8]
const CLIMAT_GREVE: [number, number] = [10, 20]
const GREVE_JOURS: [number, number] = [3, 10]

/** Impact des événements sociaux sur le climat, par point d'intensité (design). */
const IMPACT_CLIMAT: Record<EvenementClimat, number> = {
  AUGMENTATION: 6,
  PARTICIPATION_VERSEE: 8,
  LICENCIEMENT: -8,
  IMPAYE_SALAIRES: -15,
  GREVE: -6,
}

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

/**
 * Bornes moteur de la NAO : la fourchette dans laquelle la négociation se joue.
 * min ≈ max(0, inflation × 0.6) ; max ≈ inflation + max(0, croissance) × 0.3, +1 pt si
 * climat < 40. Les deux taux sont bornés [0, 0.08] — le clamp étant monotone, min ≤ max
 * reste garanti. primeMax = 800 € modulée par la croissance (bornée ±50 %).
 */
export function bornesNAO(input: {
  inflationAnnuelle: number
  croissanceCAAnnuelle: number
  climatSocial: number
}): BornesNAO {
  const { inflationAnnuelle, croissanceCAAnnuelle, climatSocial } = input
  const min = Math.max(0, inflationAnnuelle * PART_INFLATION_MIN)
  const max =
    inflationAnnuelle +
    Math.max(0, croissanceCAAnnuelle) * PART_CROISSANCE_MAX +
    (climatSocial < SEUIL_CLIMAT_TENDU ? SUPPLEMENT_CLIMAT_TENDU : 0)
  const augmentationMin = clamp(min, AUGMENTATION_PLANCHER, AUGMENTATION_PLAFOND)
  const augmentationMax = clamp(
    Math.max(min, max),
    AUGMENTATION_PLANCHER,
    AUGMENTATION_PLAFOND,
  )
  const primeMax = Math.round(
    PRIME_BASE *
      (1 + clamp(croissanceCAAnnuelle, -MODULATION_PRIME_CROISSANCE, MODULATION_PRIME_CROISSANCE)),
  )
  return { augmentationMin, augmentationMax, primeMax }
}

/**
 * Résout une proposition NAO face aux représentants du personnel :
 * - augmentation ≥ milieu de fourchette → accord franc, climat +5..+10 ;
 * - augmentation < min → conflit : grève 3..10 jours, climat −10..−20 ;
 * - entre les deux → probabiliste seedé : position dans la fourchette, climat et prime
 *   pèsent sur la signature ; un refus « poli » tend le climat (−3..−8) sans grève.
 */
export function resoudreNAO(input: {
  proposition: { augmentation: number; prime: number }
  bornes: BornesNAO
  climatSocial: number
  rng: Rng
}): ResultatNAO {
  const { proposition, bornes, climatSocial, rng } = input
  const climat = clamp(climatSocial, 0, 100)
  const milieu = (bornes.augmentationMin + bornes.augmentationMax) / 2

  if (proposition.augmentation >= milieu) {
    return {
      accepte: true,
      greveJours: 0,
      nouveauClimat: clamp(climat + rng.int(...CLIMAT_ACCORD_FRANC), 0, 100),
    }
  }

  if (proposition.augmentation < bornes.augmentationMin) {
    return {
      accepte: false,
      greveJours: rng.int(...GREVE_JOURS),
      nouveauClimat: clamp(climat - rng.int(...CLIMAT_GREVE), 0, 100),
    }
  }

  const largeur = bornes.augmentationMax - bornes.augmentationMin
  const position =
    largeur > 0 ? (proposition.augmentation - bornes.augmentationMin) / largeur : 0
  const partPrime =
    bornes.primeMax > 0 ? clamp(proposition.prime / bornes.primeMax, 0, 1) : 0
  const probaAcceptation = clamp(
    PROBA_BASE +
      PROBA_PENTE_POSITION * position +
      (climat - 50) / PROBA_DIVISEUR_CLIMAT +
      PROBA_BONUS_PRIME * partPrime,
    0.05,
    0.95,
  )
  if (rng.next() < probaAcceptation) {
    return {
      accepte: true,
      greveJours: 0,
      nouveauClimat: clamp(climat + rng.int(...CLIMAT_ACCORD_ARRACHE), 0, 100),
    }
  }
  return {
    accepte: false,
    greveJours: 0,
    nouveauClimat: clamp(climat - rng.int(...CLIMAT_REFUS), 0, 100),
  }
}

/**
 * Fait évoluer le climat social selon les événements du mois (intensité ≥ 0, défaut 1).
 * Impacts par type dans IMPACT_CLIMAT (design) ; résultat borné [0, 100].
 */
export function evolutionClimatSocial(input: {
  climat: number
  evenements: { type: EvenementClimat; intensite?: number }[]
}): number {
  let climat = clamp(input.climat, 0, 100)
  for (const evenement of input.evenements) {
    const intensite = Math.max(0, evenement.intensite ?? 1)
    climat = clamp(climat + IMPACT_CLIMAT[evenement.type] * intensite, 0, 100)
  }
  return climat
}
