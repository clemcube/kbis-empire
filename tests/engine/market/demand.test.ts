// Tests demande : part de marché bornée, monotonie prix, linéarités, bruit borné,
// déterminisme à seed égal, non-mutation des entrées.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import { calculerDemande } from '../../../src/engine/market/demand'
import { unSegment, unConcurrent, uneOffreJoueur, procheRelatif } from './_fixtures'

const NUM_RUNS = { numRuns: 200 }

function entreesStandard(seed = 2026) {
  return {
    segments: [
      unSegment({ id: 'seg-a', tailleUnitesMois: 1000 }),
      unSegment({ id: 'seg-b', tailleUnitesMois: 400, sensibilitePrix: 2 }),
    ],
    concurrents: [unConcurrent({ id: 'c1' }), unConcurrent({ id: 'c2', type: 'AGRESSIF_PRIX', prix: 90 })],
    offreJoueur: uneOffreJoueur(),
    facteurSaison: 1,
    macro: 1,
    multiplicateursDemande: 1,
    rng: createRng(seed),
  }
}

describe('calculerDemande', () => {
  it('propriété : partMarche ∈ [0, 1] et unités ≥ 0 par segment', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 5_000, noNaN: true }),
        fc.double({ min: 1, max: 5_000, noNaN: true }),
        fc.double({ min: 0, max: 5, noNaN: true }),
        fc.integer({ min: 0, max: 2 ** 31 }),
        (prixJoueur, prixConcurrent, reputation, seed) => {
          const resultat = calculerDemande({
            ...entreesStandard(),
            offreJoueur: uneOffreJoueur({ prix: prixJoueur, reputation }),
            concurrents: [unConcurrent({ prix: prixConcurrent })],
            rng: createRng(seed),
          })
          return (
            resultat.partMarche >= 0 &&
            resultat.partMarche <= 1 &&
            resultat.parSegment.every((s) => s.unites >= 0)
          )
        },
      ),
      NUM_RUNS,
    )
  })

  it('propriété : prix double ⇒ demande strictement moindre (même seed, ≥ 1 concurrent)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 10, max: 500, noNaN: true }),
        fc.double({ min: 0.3, max: 2, noNaN: true }),
        fc.integer({ min: 0, max: 2 ** 31 }),
        (prix, sensibilitePrix, seed) => {
          const base = {
            ...entreesStandard(),
            segments: [unSegment({ sensibilitePrix })],
            concurrents: [unConcurrent()],
          }
          const normal = calculerDemande({ ...base, offreJoueur: uneOffreJoueur({ prix }), rng: createRng(seed) })
          const double = calculerDemande({
            ...base,
            offreJoueur: uneOffreJoueur({ prix: prix * 2 }),
            rng: createRng(seed),
          })
          return double.demandeJoueurUnites < normal.demandeJoueurUnites
        },
      ),
      NUM_RUNS,
    )
  })

  it('déterminisme : même seed ⇒ mêmes résultats (2 appels indépendants)', () => {
    const r1 = calculerDemande(entreesStandard(777))
    const r2 = calculerDemande(entreesStandard(777))
    expect(r2).toEqual(r1)
  })

  it('seeds différents ⇒ bruit différent (la surprise existe)', () => {
    const r1 = calculerDemande(entreesStandard(1))
    const r2 = calculerDemande(entreesStandard(2))
    expect(r2.demandeJoueurUnites).not.toBe(r1.demandeJoueurUnites)
  })

  it('facteurSaison ×2 (même seed) ⇒ demande exactement ×2', () => {
    const base = calculerDemande(entreesStandard(99))
    const saisonDouble = calculerDemande({ ...entreesStandard(99), facteurSaison: 2 })
    expect(procheRelatif(saisonDouble.demandeJoueurUnites, 2 * base.demandeJoueurUnites)).toBe(true)
  })

  it('macro et multiplicateursDemande sont linéaires (même seed)', () => {
    const base = calculerDemande(entreesStandard(99))
    const macroHaut = calculerDemande({ ...entreesStandard(99), macro: 1.15 })
    const effetDouble = calculerDemande({ ...entreesStandard(99), multiplicateursDemande: 2 })
    expect(procheRelatif(macroHaut.demandeJoueurUnites, 1.15 * base.demandeJoueurUnites)).toBe(true)
    expect(procheRelatif(effetDouble.demandeJoueurUnites, 2 * base.demandeJoueurUnites)).toBe(true)
  })

  it('bruit borné : joueur et concurrent identiques ⇒ unités ∈ [0.95, 1.05) × taille/2', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const resultat = calculerDemande({
          segments: [unSegment({ tailleUnitesMois: 1000 })],
          concurrents: [unConcurrent({ prix: 100, reputation: 2.5, marketingMensuel: 0 })],
          offreJoueur: uneOffreJoueur({ prix: 100, reputation: 2.5, marketingMensuel: 0 }),
          facteurSaison: 1,
          macro: 1,
          multiplicateursDemande: 1,
          rng: createRng(seed),
        })
        const attendueSansBruit = 500
        const ratio = resultat.demandeJoueurUnites / attendueSansBruit
        return ratio >= 0.95 && ratio < 1.05
      }),
      NUM_RUNS,
    )
  })

  it('parSegment couvre tous les segments dans l’ordre et somme à demandeJoueurUnites', () => {
    const entrees = entreesStandard()
    const resultat = calculerDemande(entrees)
    expect(resultat.parSegment.map((s) => s.segmentId)).toEqual(entrees.segments.map((s) => s.id))
    const somme = resultat.parSegment.reduce((a, s) => a + s.unites, 0)
    expect(procheRelatif(somme, resultat.demandeJoueurUnites)).toBe(true)
  })

  it('un concurrent plus attractif (moins cher, mieux réputé) réduit la demande du joueur', () => {
    const faceStandard = calculerDemande({
      ...entreesStandard(55),
      concurrents: [unConcurrent({ prix: 100, reputation: 2.5 })],
    })
    const faceRedoutable = calculerDemande({
      ...entreesStandard(55),
      concurrents: [unConcurrent({ prix: 80, reputation: 4.5 })],
    })
    expect(faceRedoutable.demandeJoueurUnites).toBeLessThan(faceStandard.demandeJoueurUnites)
  })

  it('sans segment : demande nulle, part nulle', () => {
    const resultat = calculerDemande({ ...entreesStandard(), segments: [] })
    expect(resultat).toEqual({ demandeJoueurUnites: 0, partMarche: 0, parSegment: [] })
  })

  it('ne mute aucune entrée (deep equal avant/après)', () => {
    const entrees = entreesStandard()
    const temoin = structuredClone({
      segments: entrees.segments,
      concurrents: entrees.concurrents,
      offreJoueur: entrees.offreJoueur,
    })
    calculerDemande(entrees)
    expect(entrees.segments).toEqual(temoin.segments)
    expect(entrees.concurrents).toEqual(temoin.concurrents)
    expect(entrees.offreJoueur).toEqual(temoin.offreJoueur)
  })
})
