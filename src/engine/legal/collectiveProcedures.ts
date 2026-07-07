// P5 — Procédures collectives (acte IV) : options ouvertes selon la fenêtre temporelle de la
// cessation des paiements, redressement judiciaire (période d'observation, plan), reprise à la
// barre. Tous les paramètres légaux viennent de LEGAL_FR_2026.procedures (R1) ; les formules de
// résolution et la décote judiciaire sont du DESIGN commenté. Fonctions pures (R5),
// stochasticité uniquement via le RNG seedé (R6).
//
// APPROX — simplifications assumées (LIMITES.md) :
// - la conciliation est légalement ouverte jusqu'à 45 jours de cessation des paiements ; ici,
//   les procédures amiables (mandat ad hoc, conciliation) ne sont proposées qu'AVANT la
//   cessation — après, le jeu force la déclaration (RJ ou LJ), c'est le dilemme voulu ;
// - la sanction du dirigeant (déclaration tardive > 45 j) est un flag séparé
//   (`sanctionDirigeantEncourue`), sa traduction en malus relève de l'intégrateur ;
// - la restriction de la reprise à la barre à l'acte IV+ (procedures.repriseALaBarreActeMin)
//   est à câbler côté intégrateur, ce module ne connaît pas l'acte courant.

import type { Rng } from '../rng'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export type EtapeProcedure =
  | 'MANDAT_AD_HOC'
  | 'CONCILIATION'
  | 'SAUVEGARDE'
  | 'REDRESSEMENT_JUDICIAIRE'
  | 'LIQUIDATION_JUDICIAIRE'

export type IssueRedressement = 'PLAN_CONTINUATION' | 'CESSION' | 'LIQUIDATION'

// design — décote judiciaire sur la valeur des actifs repris à la barre : 30-60 %, seedée.
const DECOTE_BARRE_MIN = 0.3
const DECOTE_BARRE_MAX = 0.6

function euros(montant: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(montant)
}

/**
 * Procédures ouvertes selon la situation :
 * - AVANT la cessation des paiements : amiable (mandat ad hoc, conciliation) et sauvegarde ;
 * - APRÈS la cessation : déclaration obligatoire → redressement ou liquidation judiciaires,
 *   quelle que soit l'ancienneté (le dépassement des 45 jours ne ferme pas la porte du
 *   tribunal, il expose le dirigeant — voir sanctionDirigeantEncourue).
 */
export function optionsDisponibles(input: {
  enCessationPaiements: boolean
  joursDepuisCessation: number
}): EtapeProcedure[] {
  if (!input.enCessationPaiements) {
    return ['MANDAT_AD_HOC', 'CONCILIATION', 'SAUVEGARDE']
  }
  return ['REDRESSEMENT_JUDICIAIRE', 'LIQUIDATION_JUDICIAIRE']
}

/**
 * Flag « déclaration tardive » : en cessation des paiements depuis STRICTEMENT plus de
 * LEGAL_FR_2026.procedures.declarationCessationJoursMax jours (45) sans avoir déclaré,
 * le dirigeant s'expose à des sanctions personnelles (faute de gestion).
 */
export function sanctionDirigeantEncourue(input: {
  enCessationPaiements: boolean
  joursDepuisCessation: number
}): boolean {
  return (
    input.enCessationPaiements &&
    input.joursDepuisCessation > LEGAL_FR_2026.procedures.declarationCessationJoursMax
  )
}

/**
 * Ouverture d'un redressement judiciaire : le tribunal fixe la période d'observation dans la
 * fourchette légale (LEGAL_FR_2026.procedures.observationRJMois, tirage seedé uniforme) ;
 * le plan de continuation éventuel est plafonné à procedures.planRJAnneesMax années.
 */
export function ouvrirRedressement(input: { rng: Rng }): {
  periodeObservationMois: number
  planMaxAnnees: number
} {
  const [observationMin, observationMax] = LEGAL_FR_2026.procedures.observationRJMois
  return {
    periodeObservationMois: input.rng.int(observationMin, observationMax),
    planMaxAnnees: LEGAL_FR_2026.procedures.planRJAnneesMax,
  }
}

/**
 * Issue du redressement à la fin de la période d'observation.
 * design — modèle de soutenabilité :
 * - l'excédent dégagé pendant l'observation désendette d'abord l'entreprise :
 *   dette à juger = max(0, dette − max(0, EBITDA mensuel) × mois d'observation) (APPROX) ;
 * - EBITDA mensuel ≤ 0 → LIQUIDATION (rien à continuer, rien à céder en état de marche) ;
 * - dette à juger / (EBITDA mensuel × 12) ≤ plan max années (10) → PLAN_CONTINUATION sur
 *   ⌈ratio⌉ années (minimum 1), sans abandon de créances ;
 * - sinon → CESSION : le cessionnaire ne reprend que ce que l'activité peut rembourser sur la
 *   durée maximale d'un plan, le solde est abandonné
 *   (abandonCreancesPct = 1 − EBITDA annuel × plan max / dette à juger, borné [0, 1]).
 */
export function resoudreRedressement(input: {
  ebitdaMoyenMensuel: number
  detteTotale: number
  periodeObservationMois: number
}): { issue: IssueRedressement; dureeplanAnnees?: number; abandonCreancesPct?: number } {
  const planMaxAnnees = LEGAL_FR_2026.procedures.planRJAnneesMax
  const detteAJuger = Math.max(
    0,
    input.detteTotale - Math.max(0, input.ebitdaMoyenMensuel) * input.periodeObservationMois,
  )

  if (input.ebitdaMoyenMensuel <= 0) return { issue: 'LIQUIDATION' }

  const ebitdaAnnuel = input.ebitdaMoyenMensuel * 12
  const ratio = detteAJuger / ebitdaAnnuel
  if (ratio <= planMaxAnnees) {
    return {
      issue: 'PLAN_CONTINUATION',
      dureeplanAnnees: Math.min(planMaxAnnees, Math.max(1, Math.ceil(ratio))),
      abandonCreancesPct: 0,
    }
  }
  return {
    issue: 'CESSION',
    abandonCreancesPct: Math.min(
      1,
      Math.max(0, 1 - (ebitdaAnnuel * planMaxAnnees) / detteAJuger),
    ),
  }
}

/**
 * Reprise à la barre d'une cible en liquidation/cession : les actifs partent décotés
 * (design : 30-60 %, tirage seedé ; une cible à EBITDA ≤ 0 attire moins de candidats, la
 * décote est poussée au moins au milieu de la fourchette), MAIS le passif social attaché aux
 * contrats de travail suit les actifs — le dilemme de l'acte IV. Le prix est arrondi à l'euro.
 */
export function repriseALaBarre(input: {
  cible: { ebitdaAnnuel: number; actifs: number; passifSocialRepris: number }
  rng: Rng
}): { prixCession: number; conditions: string[] } {
  const decoteTiree = input.rng.range(DECOTE_BARRE_MIN, DECOTE_BARRE_MAX)
  const decote =
    input.cible.ebitdaAnnuel <= 0
      ? Math.max(decoteTiree, (DECOTE_BARRE_MIN + DECOTE_BARRE_MAX) / 2)
      : decoteTiree
  const prixCession = Math.round(Math.max(0, input.cible.actifs) * (1 - decote))
  return {
    prixCession,
    conditions: [
      `Décote judiciaire de ${Math.round(decote * 100)} % sur la valeur des actifs repris`,
      `Reprise intégrale du passif social attaché aux contrats de travail : ${euros(input.cible.passifSocialRepris)}`,
      'Maintien des contrats de travail en cours — les salariés suivent les actifs repris',
    ],
  }
}
