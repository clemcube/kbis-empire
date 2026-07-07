// Demande mensuelle par segment : taille × saison × macro × effets, répartie entre le
// joueur et les concurrents au prorata des attractivités (formule commune : pricing.ts).
// Fonction pure (R5) : le bruit passe par le RNG seedé, aucune mutation d'entrée.

import type { Rng } from '../rng'
import type { SegmentMarche, Concurrent } from '../sim/state'
import { attractivite } from './pricing'
import { MARCHE_DESIGN } from '../../data/archetypes'

export interface ResultatDemande {
  /** Unités demandées au joueur ce mois (non arrondi — l'arrondi est une affaire d'affichage). */
  demandeJoueurUnites: number
  /** Part de marché globale du joueur, bornée [0, 1]. */
  partMarche: number
  parSegment: { segmentId: string; unites: number }[]
}

/**
 * Calcule la demande adressée au joueur, segment par segment :
 *
 *   tailleEffective = tailleUnitesMois × facteurSaison × macro × multiplicateursDemande
 *   partSegment     = attractivité(joueur) / (attractivité(joueur) + Σ attractivité(concurrents))
 *   unités          = tailleEffective × partSegment × bruit,  bruit = 0.95 + 0.1 × rng.next()
 *
 * `multiplicateursDemande` est le produit des EffetActif de type DEMANDE_MULT en cours
 * (calculé par l'appelant). Un tirage de bruit par segment, dans l'ordre du tableau
 * `segments` — le même seed produit exactement la même demande.
 * Chaque concurrent est évalué avec la même formule d'attractivité que le joueur
 * (son prix / sa réputation / son marketing, face au même prix de référence).
 */
export function calculerDemande(input: {
  segments: SegmentMarche[]
  concurrents: Concurrent[]
  offreJoueur: { prix: number; prixReference: number; reputation: number; marketingMensuel: number }
  facteurSaison: number
  macro: number
  multiplicateursDemande: number
  rng: Rng
}): ResultatDemande {
  const { bruitDemande } = MARCHE_DESIGN
  let totalJoueur = 0
  let totalMarche = 0

  const parSegment = input.segments.map((segment) => {
    const tailleEffective =
      segment.tailleUnitesMois * input.facteurSaison * input.macro * input.multiplicateursDemande

    const attractionJoueur = attractivite({ ...input.offreJoueur, segment })
    const attractionConcurrents = input.concurrents.reduce(
      (somme, concurrent) =>
        somme +
        attractivite({
          prix: concurrent.prix,
          prixReference: input.offreJoueur.prixReference,
          reputation: concurrent.reputation,
          marketingMensuel: concurrent.marketingMensuel,
          segment,
        }),
      0,
    )

    const partSegment = attractionJoueur / (attractionJoueur + attractionConcurrents)
    const bruit = bruitDemande.min + bruitDemande.amplitude * input.rng.next()
    const unites = tailleEffective * partSegment * bruit

    totalJoueur += unites
    totalMarche += tailleEffective
    return { segmentId: segment.id, unites }
  })

  // Le bruit (jusqu'à ×1.05) peut pousser un quasi-monopole au-delà de 100 % : borné à 1.
  const partMarche = totalMarche > 0 ? Math.min(1, totalJoueur / totalMarche) : 0

  return { demandeJoueurUnites: totalJoueur, partMarche, parSegment }
}
