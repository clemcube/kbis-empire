// P4 — Énergie du dirigeant (acte III) : centralise le coût managérial mensuel et le
// facteur de capacité issus de P2. Fonctions PURES (R5), aucun aléa, aucun paramètre légal —
// uniquement des constantes de DESIGN commentées.
//
// Intention de design : sans délégation, chaque salarié pèse sur le dirigeant (0.5 pt/mois,
// identique à P2) — à 50+ salariés c'est intenable, l'acte III FORCE l'organigramme.
// Avec délégation, la charge tombe à 0.15 pt/ETP… mais chaque décision manuelle qui
// contredit une politique coûte 3 pts : le micro-management brûle le dirigeant.

// Aligné sur P2 (ENERGIE_COUT_PAR_SALARIE du turnResolver) : source unique à l'acte III.
const COUT_PAR_SALARIE_SANS_DELEGATION = 0.5
/** Avec organigramme : le dirigeant supervise des directeurs, pas des individus (R9). */
const COUT_PAR_ETP_AVEC_DELEGATION = 0.15
/** Chaque override manuel d'une politique déléguée coûte 3 pts — le prix du micro-management. */
const COUT_PAR_OVERRIDE = 3

/**
 * Coût d'énergie mensuel du dirigeant.
 * Sans délégation : 0.5 pt par salarié (formule P2 inchangée) — les overrides n'existent
 * pas puisqu'il n'y a pas de politique à contredire.
 * Avec délégation : 0.15 pt par ETP + 3 pts par décision manuelle qui OVERRIDE une politique.
 */
export function coutEnergieMensuel(input: {
  effectifOuETP: number
  delegationActive: boolean
  nbDecisionsManuellesOverride: number
}): number {
  const effectif = Math.max(0, input.effectifOuETP)
  if (!input.delegationActive) return COUT_PAR_SALARIE_SANS_DELEGATION * effectif
  const overrides = Math.max(0, Math.floor(input.nbDecisionsManuellesOverride))
  return COUT_PAR_ETP_AVEC_DELEGATION * effectif + COUT_PAR_OVERRIDE * overrides
}

/**
 * Facteur de capacité du fondateur selon son énergie (0-100) : 0.5 + energie/200,
 * soit de ×0.5 (épuisé) à ×1 (plein régime). Reprend la formule P2 du turnResolver,
 * centralisée ici pour l'acte III. L'énergie est bornée en entrée par sécurité.
 */
export function facteurCapacite(energie: number): number {
  const e = Math.min(100, Math.max(0, energie))
  return 0.5 + e / 200
}
