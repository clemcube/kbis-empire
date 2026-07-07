// Attractivité d'une offre sur un segment — cœur de f(demande).
// Fonction pure et déterministe (aucun RNG ici : le bruit vit dans demand.ts).

import type { SegmentMarche } from '../sim/state'

/**
 * Sous-ensemble de SegmentMarche réellement consommé : les trois élasticités.
 * Tout SegmentMarche est accepté tel quel ; competitors.ts passe des sensibilités
 * neutres sans devoir fabriquer un faux segment complet.
 */
export type SensibilitesSegment = Pick<
  SegmentMarche,
  'sensibilitePrix' | 'sensibiliteReputation' | 'sensibiliteMarketing'
>

/**
 * Attractivité d'une offre (joueur ou concurrent) sur un segment — modèle
 * multiplicatif à trois termes, chacun élevé à l'élasticité du segment :
 *
 *   (prixReference / max(prix, 1)) ^ sensibilitePrix
 *     — vendre sous le prix de référence attire, vendre au-dessus repousse ;
 *       max(prix, 1) évite la division par zéro (prix bradé ≈ prix à 1 €) ;
 *
 * × (0.5 + reputation / 5) ^ sensibiliteReputation
 *     — réputation 0-5 → terme dans [0.5, 1.5] : une réputation nulle divise
 *       l'attrait par 2 au plus, une réputation parfaite l'augmente de 50 % ;
 *
 * × (1 + marketingMensuel / (marketingMensuel + prixReference × 10)) ^ sensibiliteMarketing
 *     — rendements décroissants : le terme sature à 2 ; dépenser 10 × le prix de
 *       référence par mois donne la moitié de l'effet maximal. Chaque euro de
 *       marketing supplémentaire rapporte moins : décision d'arbitrage mensuelle.
 *
 * Propriété d'étalonnage : prix = prixReference, réputation 2.5, marketing 0
 * ⇒ attractivité = 1 quelles que soient les élasticités.
 * Résultat strictement > 0 (réputation bornée à [0, 5], marketing plancher 0).
 */
export function attractivite(input: {
  prix: number
  prixReference: number
  reputation: number
  marketingMensuel: number
  segment: SensibilitesSegment
}): number {
  const { segment } = input
  const prix = Math.max(input.prix, 1)
  const reputation = Math.min(5, Math.max(0, input.reputation))
  const marketing = Math.max(0, input.marketingMensuel)

  const termePrix = (input.prixReference / prix) ** segment.sensibilitePrix
  const termeReputation = (0.5 + reputation / 5) ** segment.sensibiliteReputation
  const saturationMarketing = marketing / (marketing + input.prixReference * 10)
  const termeMarketing = (1 + saturationMarketing) ** segment.sensibiliteMarketing

  return Math.max(termePrix * termeReputation * termeMarketing, Number.MIN_VALUE)
}
