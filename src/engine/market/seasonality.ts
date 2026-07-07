// Saisonnalité et macro-cycle — les deux composantes « temps » de la demande.
// Fonctions pures (R5) : aucune mutation, toute stochasticité passe par le RNG seedé.

import type { Rng } from '../rng'
import { MARCHE_DESIGN } from '../../data/archetypes'

/**
 * Multiplicateur saisonnier du mois calendaire (1 = janvier … 12 = décembre).
 * `saisonnalite` est le tableau de 12 multiplicateurs de l'état de partie (moyenne ≈ 1).
 */
export function facteurSaisonnier(saisonnalite: number[], moisCalendaire: number): number {
  if (!Number.isInteger(moisCalendaire) || moisCalendaire < 1 || moisCalendaire > 12) {
    throw new Error(`facteurSaisonnier : moisCalendaire hors de 1-12 (${moisCalendaire})`)
  }
  return saisonnalite[moisCalendaire - 1] ?? 1
}

/**
 * Fait avancer le macro-cycle d'un mois : marche aléatoire à pas fixe ±0.01,
 * bornée [0.85, 1.15] (paramètres de design dans MARCHE_DESIGN.macro).
 * Un macro déjà hors bornes est ramené dans l'intervalle.
 */
export function evoluerMacroCycle(macro: number, rng: Rng): number {
  const { pas, min, max } = MARCHE_DESIGN.macro
  const direction = rng.next() < 0.5 ? -1 : 1
  return Math.min(max, Math.max(min, macro + direction * pas))
}
