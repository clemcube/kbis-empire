// P4 — Découpage en actes : où en est la partie sur le chemin « micro → empire ».
// Fonctions PURES (R5), zéro aléa, zéro mutation. Les seuils 10/50 sont des JALONS D'ACTE
// (constantes de design de la spec — PAS des valeurs légales) : ils sont volontairement
// alignés sur TIRAGE_EVENEMENTS (src/data/events.ts) et, par intention de design, sur le
// seuil social des 50 — mais l'acte est une notion de JEU, pas de droit (R1).

import type { EtatPartie } from './state'

/** Jalon d'acte, spec — effectif total à partir duquel la partie entre en acte II. */
const EFFECTIF_ACTE_2 = 10
/** Jalon d'acte, spec — effectif total à partir duquel la partie entre en acte III. */
const EFFECTIF_ACTE_3 = 50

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
 * Acte courant de la partie :
 * - acte 3 dès EFFECTIF_ACTE_3 salariés/ETP OU dès qu'un INVESTISSEUR figure au capital
 *   (une levée de fonds fait changer d'échelle, quel que soit l'effectif) ;
 * - acte 2 dès EFFECTIF_ACTE_2 salariés OU dès un premier dépassement du plafond micro ;
 * - acte 1 sinon.
 */
export function acteCourant(etat: EtatPartie): 1 | 2 | 3 {
  const effectif = effectifTotal(etat)
  const investisseurAuCapital =
    etat.capTable?.parts.some((part) => part.role === 'INVESTISSEUR') ?? false
  if (effectif >= EFFECTIF_ACTE_3 || investisseurAuCapital) return 3
  if (effectif >= EFFECTIF_ACTE_2 || (etat.compteurs.anneesDepassementPlafondMicro ?? 0) >= 1) {
    return 2
  }
  return 1
}
