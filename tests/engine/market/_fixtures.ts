// Fixtures des tests marché — constructeurs d'objets valides avec surcharges partielles.
import type { SegmentMarche, Concurrent } from '../../../src/engine/sim/state'

export function unSegment(sur: Partial<SegmentMarche> = {}): SegmentMarche {
  return {
    id: 'seg-artisans',
    nom: 'Artisans locaux',
    tailleUnitesMois: 1000,
    sensibilitePrix: 1.2,
    sensibiliteReputation: 0.8,
    sensibiliteMarketing: 0.6,
    b2b: true,
    delaiPaiementJours: 30,
    probaRetardPaiement: 0.2,
    ...sur,
  }
}

export function unConcurrent(sur: Partial<Concurrent> = {}): Concurrent {
  return {
    id: 'conc-1',
    nom: 'Rival SARL',
    type: 'SUIVEUR',
    prix: 100,
    reputation: 2.5,
    marketingMensuel: 0,
    partMarche: 0.5,
    ...sur,
  }
}

export function uneOffreJoueur(sur: Partial<OffreJoueur> = {}): OffreJoueur {
  return { prix: 100, prixReference: 100, reputation: 2.5, marketingMensuel: 0, ...sur }
}

export interface OffreJoueur {
  prix: number
  prixReference: number
  reputation: number
  marketingMensuel: number
}

export function procheRelatif(a: number, b: number, tol = 1e-9): boolean {
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
}
