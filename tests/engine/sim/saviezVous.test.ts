// P7 — Cartes « Le saviez-vous ? » : détection des premières fois dans le turnResolver
// (engine/sim/saviezVous). Une carte max par mois, jamais deux fois la même, mémoire
// persistée avec la partie (saviezVousVus), détection 100 % dérivée (déterminisme R6).

import { describe, it, expect } from 'vitest'
import { SAVIEZ_VOUS } from '../../../src/data/saviezVous'
import { creerPartie } from '../../../src/engine/sim/init'
import { avancerNMois, resoudreTour } from '../../../src/engine/sim/turnResolver'
import type { EtatPartie } from '../../../src/engine/sim/state'
import { serialiser, deserialiser } from '../../../src/store/saves'

/** SASU au réel normal dès la création (patch de test) : le premier pli CA3 tombe au tour 1. */
function partieAuReelNormal(seed = 4242): EtatPartie {
  const etat = creerPartie({
    seed,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Cabinet des Premières Fois',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
  })
  etat.entreprise.regimeTVA = 'REEL_NORMAL'
  etat.treso = 50_000
  return etat
}

describe('déclenchement — première TVA', () => {
  it('le premier pli CA3 déclenche la carte sv/premiere-tva, id posé au rapport ET mémorisé', () => {
    const { etat, rapport } = resoudreTour(partieAuReelNormal(), { signerToutParapheur: true })
    expect(rapport.saviezVous).toBe('sv/premiere-tva')
    expect(etat.saviezVousVus).toContain('sv/premiere-tva')
    // La carte existe bien dans la donnée et porte le bon déclencheur.
    const carte = SAVIEZ_VOUS.find((c) => c.id === rapport.saviezVous)
    expect(carte?.declencheur).toBe('PREMIERE_TVA')
  })

  it('le parapheur ignoré fait suivre la carte de la première pénalité déclarative', () => {
    const t1 = resoudreTour(partieAuReelNormal(), { declarationsSignees: {} })
    const t2 = resoudreTour(t1.etat, { declarationsSignees: {} })
    expect(t1.rapport.saviezVous).toBe('sv/premiere-tva')
    expect(t2.rapport.saviezVous).toBe('sv/premiere-penalite-declarative')
  })
})

describe('unicité et cadence', () => {
  it('12 mois : une carte max par mois, jamais deux fois la même', () => {
    let etat = partieAuReelNormal()
    const vues: string[] = []
    for (let t = 0; t < 12; t++) {
      const { etat: suivant, rapport } = resoudreTour(etat, { signerToutParapheur: true })
      etat = suivant
      if (rapport.saviezVous !== undefined) vues.push(rapport.saviezVous)
    }
    expect(new Set(vues).size).toBe(vues.length) // aucune répétition
    expect(vues.length).toBeGreaterThanOrEqual(1)
    // La mémoire de l'état est exactement la liste des cartes montrées, dans l'ordre.
    expect(etat.saviezVousVus).toEqual(vues)
  })
})

describe('persistance (sauvegarde) et déterminisme', () => {
  it('sérialiser puis reprendre ne rejoue jamais une carte déjà vue', () => {
    const t1 = resoudreTour(partieAuReelNormal(), { signerToutParapheur: true })
    expect(t1.etat.saviezVousVus).toContain('sv/premiere-tva')

    // Round-trip sauvegarde : la mémoire voyage avec la partie.
    const recharge = deserialiser(serialiser(t1.etat))
    expect(recharge.saviezVousVus).toEqual(t1.etat.saviezVousVus)

    const suite = avancerNMois(recharge, 6)
    const rejouees = suite.etat.historique
      .slice(t1.etat.historique.length)
      .map((r) => r.saviezVous)
      .filter((id): id is string => id !== undefined)
    expect(rejouees).not.toContain('sv/premiere-tva')
    // Et l'accumulation reste sans doublon.
    expect(new Set(suite.etat.saviezVousVus).size).toBe(suite.etat.saviezVousVus?.length)
  })

  it('même seed ⇒ même séquence de cartes (R6)', () => {
    const a = avancerNMois(partieAuReelNormal(777), 10)
    const b = avancerNMois(partieAuReelNormal(777), 10)
    expect(a.etat.saviezVousVus).toEqual(b.etat.saviezVousVus)
    expect(JSON.stringify(a.etat)).toBe(JSON.stringify(b.etat))
  })

  it('une sauvegarde sans champ saviezVousVus (antérieure à P7) reste jouable telle quelle', () => {
    const etat = partieAuReelNormal()
    delete etat.saviezVousVus
    const { etat: apres, rapport } = resoudreTour(etat, { signerToutParapheur: true })
    expect(rapport.saviezVous).toBe('sv/premiere-tva')
    expect(apres.saviezVousVus).toEqual(['sv/premiere-tva'])
  })
})

describe('le texte legacy leSaviezVous (moteur, chiffres légaux) coexiste sans interférer', () => {
  it('les deux champs vivent leur vie : la carte est un id, le texte reste un texte', () => {
    const { rapport } = resoudreTour(partieAuReelNormal(), { signerToutParapheur: true })
    expect(rapport.saviezVous).toBe('sv/premiere-tva')
    // leSaviezVous est string | null — jamais un id de carte.
    if (rapport.leSaviezVous !== null) {
      expect(rapport.leSaviezVous.startsWith('sv/')).toBe(false)
    }
  })
})
