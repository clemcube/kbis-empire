// P4/P5 — Découpage en actes : où en est la partie sur le chemin « micro → empire ».
// Fonctions PURES (R5), zéro aléa, zéro mutation. Les seuils 10/50 et le jalon de CA consolidé
// de l'acte IV sont des JALONS D'ACTE (constantes de design de la spec — PAS des valeurs
// légales) : ils sont volontairement alignés sur TIRAGE_EVENEMENTS (src/data/events.ts) et,
// par intention de design, sur le seuil social des 50 — mais l'acte est une notion de JEU,
// pas de droit (R1).

import type { EtatPartie } from './state'

/** Jalon d'acte, spec — effectif total à partir duquel la partie entre en acte II. */
const EFFECTIF_ACTE_2 = 10
/** Jalon d'acte, spec — effectif total à partir duquel la partie entre en acte III. */
const EFFECTIF_ACTE_3 = 50
/** Jalon d'acte, spec (design) — CA annuel consolidé au-delà duquel la partie entre en
 * acte IV même sans holding : à cette échelle, on pilote un groupe de fait. */
const CA_ANNUEL_CONSOLIDE_ACTE_4 = 50_000_000
/** Jalon d'acte, spec — effectif à partir duquel la partie entre en acte V (aligné sur le
 * seuil s1000 et le critère CSRD par intention de design, pas une valeur légale). */
const EFFECTIF_ACTE_5 = 1000
/** Convention du projet (pas une valeur légale) : pays domestique des filiales sans champ pays. */
const PAYS_DOMESTIQUE = 'FR'
const MOIS_PAR_AN = 12 // conversion calendaire, pas une valeur légale

/**
 * Effectif total de l'entreprise : salariés individuels (actes I-II) + Σ ETP des pools
 * agrégés (acte III, R9). Les directeurs ne comptent pas dans l'effectif des seuils —
 * approximation de design : l'organigramme reste hors des pools.
 */
export function effectifTotal(etat: EtatPartie): number {
  const etpPools = (etat.poolsETP ?? []).reduce((somme, pool) => somme + pool.etp, 0)
  return etat.salaries.length + etpPools
}

/**
 * CA annuel consolidé APPROCHÉ : CA annuel de référence de la mère (exercice clos, à défaut
 * le cumul de l'année en cours) + CA mensuel des filiales annualisé. Jalon d'acte uniquement —
 * la consolidation comptable exacte (éliminations intragroupe) vit dans finance/consolidation.
 */
export function caAnnuelConsolideApproche(etat: EtatPartie): number {
  const caMere = Math.max(etat.compteurs.caN1, etat.compteurs.caFactureAnnee)
  const caFiliales = (etat.groupe?.filiales ?? []).reduce(
    (somme, filiale) => somme + filiale.ca * MOIS_PAR_AN,
    0,
  )
  return caMere + caFiliales
}

/** P6 — la partie compte-t-elle au moins une filiale hors de France (champ pays posé ≠ FR) ? */
export function filialeEtrangerePresente(etat: EtatPartie): boolean {
  return (etat.groupe?.filiales ?? []).some(
    (filiale) => filiale.pays !== undefined && filiale.pays !== PAYS_DOMESTIQUE,
  )
}

/**
 * Acte courant de la partie :
 * - acte 5 (jalons design de la spec) dès EFFECTIF_ACTE_5 salariés/ETP OU une filiale hors
 *   de France OU la cotation en bourse — l'international et le marché changent d'échelle ;
 * - acte 4 dès qu'une HOLDING est créée (etat.groupe) OU que le CA annuel consolidé dépasse
 *   le jalon de design (50 M€) — on ne redescend jamais d'acte ;
 * - acte 3 dès EFFECTIF_ACTE_3 salariés/ETP OU dès qu'un INVESTISSEUR figure au capital
 *   (une levée de fonds fait changer d'échelle, quel que soit l'effectif) ;
 * - acte 2 dès EFFECTIF_ACTE_2 salariés OU dès un premier dépassement du plafond micro ;
 * - acte 1 sinon.
 */
export function acteCourant(etat: EtatPartie): 1 | 2 | 3 | 4 | 5 {
  const effectif = effectifTotal(etat)
  if (effectif >= EFFECTIF_ACTE_5 || filialeEtrangerePresente(etat) || etat.bourse !== undefined) {
    return 5
  }
  if (etat.groupe !== undefined && etat.groupe.holdingCreee) return 4
  if (caAnnuelConsolideApproche(etat) > CA_ANNUEL_CONSOLIDE_ACTE_4) return 4
  const investisseurAuCapital =
    etat.capTable?.parts.some((part) => part.role === 'INVESTISSEUR') ?? false
  if (effectif >= EFFECTIF_ACTE_3 || investisseurAuCapital) return 3
  if (effectif >= EFFECTIF_ACTE_2 || (etat.compteurs.anneesDepassementPlafondMicro ?? 0) >= 1) {
    return 2
  }
  return 1
}
