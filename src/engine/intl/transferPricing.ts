// Annexe A15 — Prix de transfert (art. 57 CGI, principe de pleine concurrence OCDE) :
// bornes de marge par type de flux intragroupe international, écart hors bornes → assiette
// de redressement potentielle, obligation documentaire. Moteur pur (R5/R6) : aucune valeur
// en dur (R1) — bornes et seuil documentaire viennent de INTL_2026.prixTransfert.
// Le tirage du contrôle fiscal relève du lot d'intégration.

import { INTL_2026 } from '../../data/countries2026'

const PRIX_TRANSFERT = INTL_2026.prixTransfert

export type TypeFluxIntragroupe = keyof typeof PRIX_TRANSFERT.bornesPleineConcurrence

/** Bornes de pleine concurrence d'un type de flux, en fraction du CA de l'assiette. */
export function bornesPleineConcurrence(typeFlux: TypeFluxIntragroupe): { min: number; max: number } {
  const [min, max] = PRIX_TRANSFERT.bornesPleineConcurrence[typeFlux]
  return { min, max }
}

export interface EcartPleineConcurrenceInput {
  typeFlux: TypeFluxIntragroupe
  /** Montant annuel facturé entre entités liées pour ce flux. */
  montantFactureAnnuel: number
  /** CA annuel servant d'assiette à la marge (les bornes de données sont en % du CA). */
  caAnnuelAssiette: number
}

export interface EcartPleineConcurrenceResultat {
  margePratiquee: number
  bornes: { min: number; max: number }
  conforme: boolean
  /**
   * Assiette de redressement potentielle : fraction du flux hors de l'intervalle de pleine
   * concurrence, ramenée à la borne la plus proche (toujours ≥ 0).
   */
  assietteRedressement: number
}

/**
 * Écart au principe de pleine concurrence : la marge pratiquée (facturé / CA d'assiette) doit
 * rester dans les bornes de la donnée. Au-dessus de la borne haute : l'excès de charge est
 * réintégrable ; en dessous de la borne basse : le manque à facturer est réintégrable.
 * // APPROX — l'assiette de redressement est symétrique (distance à la borne la plus proche
 * × CA) sans tenir compte du sens du flux ni de la juridiction qui redresse ; comparaisons
 * larges (aux bornes exactement : conforme). Voir LIMITES.md.
 * DESIGN — CA d'assiette ⩽ 0 : rien facturé → conforme ; quelque chose facturé → marge +∞,
 * tout le flux est l'assiette de redressement.
 */
export function ecartPleineConcurrence(
  input: EcartPleineConcurrenceInput,
): EcartPleineConcurrenceResultat {
  const bornes = bornesPleineConcurrence(input.typeFlux)
  const facture = Math.max(0, input.montantFactureAnnuel)
  if (input.caAnnuelAssiette <= 0) {
    if (facture === 0) {
      return { margePratiquee: 0, bornes, conforme: true, assietteRedressement: 0 }
    }
    return {
      margePratiquee: Number.POSITIVE_INFINITY,
      bornes,
      conforme: false,
      assietteRedressement: facture,
    }
  }
  const margePratiquee = facture / input.caAnnuelAssiette
  if (margePratiquee > bornes.max) {
    return {
      margePratiquee,
      bornes,
      conforme: false,
      assietteRedressement: (margePratiquee - bornes.max) * input.caAnnuelAssiette,
    }
  }
  if (margePratiquee < bornes.min) {
    return {
      margePratiquee,
      bornes,
      conforme: false,
      assietteRedressement: (bornes.min - margePratiquee) * input.caAnnuelAssiette,
    }
  }
  return { margePratiquee, bornes, conforme: true, assietteRedressement: 0 }
}

/**
 * Obligation documentaire prix de transfert (fichier principal + fichier local) : CA
 * consolidé au seuil de la donnée (comparaison large ≥).
 * // APPROX — le critère alternatif d'actif brut et l'appréciation au niveau de toute entité
 * du groupe ne sont pas modélisés. Voir LIMITES.md.
 */
export function documentationPrixTransfertRequise(caConsolideAnnuel: number): boolean {
  return caConsolideAnnuel >= PRIX_TRANSFERT.seuilDocumentationCA
}
