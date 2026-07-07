// Heuristiques mensuelles des concurrents typés (actes I-II) — chaque type exerce une
// pression différente sur le joueur (voir MARCHE_DESIGN.concurrents pour les intentions).
// Fonction pure (R5) : aucune mutation d'entrée, stochasticité via le RNG seedé.

import type { Rng } from '../rng'
import type { Concurrent } from '../sim/state'
import { attractivite } from './pricing'
import { MARCHE_DESIGN } from '../../data/archetypes'

/**
 * Adapte les concurrents pour le mois suivant, en trois temps :
 *
 * 1. Parts théoriques AVANT adaptation : (1 − partJoueur) réparti au prorata des
 *    attractivités courantes (sensibilités neutres — R9 : répartition agrégée au
 *    niveau du marché en actes I-II). Sert de détecteur « ma part baisse » pour
 *    l'AGRESSIF_PRIX (comparaison à sa partMarche stockée).
 * 2. Adaptation stratégique par type :
 *    - AGRESSIF_PRIX : si sa part recule, baisse son prix de 1-3 % (tirage seedé),
 *      plancher 0.75 × prixReference ;
 *    - PREMIUM : prix intouché, réputation +0.02/mois (plafond 5) ;
 *    - SUIVEUR : converge de 10 % vers le prix moyen du marché (joueur inclus) ;
 *    - PLATEFORME : érosion continue de 0-1 %/mois (plancher 0.5 × prixReference) ;
 *    - FONDS_PREDATEUR : inactif (mécanique des actes IV-V).
 * 3. Parts APRÈS adaptation : (1 − partJoueur) redistribué au prorata des nouvelles
 *    attractivités ⇒ partJoueur + Σ partMarche(concurrents) = 1.
 *
 * L'ordre de consommation du RNG suit l'ordre du tableau `concurrents` (déterminisme).
 */
export function adapterConcurrents(input: {
  concurrents: Concurrent[]
  partJoueur: number
  prixJoueur: number
  prixReference: number
  rng: Rng
}): Concurrent[] {
  const design = MARCHE_DESIGN.concurrents
  const segmentNeutre = MARCHE_DESIGN.sensibilitesNeutres
  const resteMarche = Math.max(0, 1 - input.partJoueur)

  const attraction = (c: { prix: number; reputation: number; marketingMensuel: number }): number =>
    attractivite({
      prix: c.prix,
      prixReference: input.prixReference,
      reputation: c.reputation,
      marketingMensuel: c.marketingMensuel,
      segment: segmentNeutre,
    })

  // 1) Parts théoriques avant adaptation
  const attractionsAvant = input.concurrents.map(attraction)
  const sommeAvant = attractionsAvant.reduce((a, b) => a + b, 0)
  const partsAvant = attractionsAvant.map((a) => (sommeAvant > 0 ? (resteMarche * a) / sommeAvant : 0))

  const prixDuMarche = [input.prixJoueur, ...input.concurrents.map((c) => c.prix)]
  const prixMoyenMarche = prixDuMarche.reduce((a, b) => a + b, 0) / prixDuMarche.length

  // 2) Adaptation stratégique (nouveaux objets — jamais de mutation)
  const adaptes: Concurrent[] = input.concurrents.map((concurrent, i) => {
    switch (concurrent.type) {
      case 'AGRESSIF_PRIX': {
        const partEnBaisse = partsAvant[i]! < concurrent.partMarche
        if (!partEnBaisse) return { ...concurrent }
        const { baisseMin, baisseMax, plancherPrixRelatif } = design.AGRESSIF_PRIX
        const baisse = input.rng.range(baisseMin, baisseMax)
        const prix = Math.max(concurrent.prix * (1 - baisse), plancherPrixRelatif * input.prixReference)
        return { ...concurrent, prix }
      }
      case 'PREMIUM': {
        const { gainReputationMensuel, plafondReputation } = design.PREMIUM
        const reputation = Math.min(plafondReputation, concurrent.reputation + gainReputationMensuel)
        return { ...concurrent, reputation }
      }
      case 'SUIVEUR': {
        const prix =
          concurrent.prix + design.SUIVEUR.vitesseConvergence * (prixMoyenMarche - concurrent.prix)
        return { ...concurrent, prix }
      }
      case 'PLATEFORME': {
        const { baisseMin, baisseMax, plancherPrixRelatif } = design.PLATEFORME
        const baisse = input.rng.range(baisseMin, baisseMax)
        const prix = Math.max(concurrent.prix * (1 - baisse), plancherPrixRelatif * input.prixReference)
        return { ...concurrent, prix }
      }
      case 'FONDS_PREDATEUR':
        return { ...concurrent }
    }
  })

  // 3) Parts finales au prorata des nouvelles attractivités
  const attractionsApres = adaptes.map(attraction)
  const sommeApres = attractionsApres.reduce((a, b) => a + b, 0)

  return adaptes.map((concurrent, i) => ({
    ...concurrent,
    partMarche: sommeApres > 0 ? (resteMarche * attractionsApres[i]!) / sommeApres : 0,
  }))
}
