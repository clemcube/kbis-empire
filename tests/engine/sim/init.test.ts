// Tests de creerPartie : invariants de l'état initial pour chaque statut juridique,
// déterminisme du seed, prêt initial, ARE, bornes légales de la base CFE.

import { describe, expect, it } from 'vitest'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { ARCHETYPES, DIFFICULTES } from '../../../src/data/archetypes'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { StatutJuridique } from '../../../src/engine/types'
import { expectClose } from '../../helpers'

const STATUTS: StatutJuridique[] = ['MICRO', 'EI_REEL', 'EURL', 'SASU', 'SARL', 'SAS']

function inputDeBase(patch?: Partial<CreerPartieInput>): CreerPartieInput {
  return {
    seed: 42,
    archetypeId: 'food-truck',
    nomEntreprise: 'Chez Test',
    statut: 'MICRO',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    ...patch,
  }
}

describe('creerPartie — invariants pour chaque statut', () => {
  it.each(STATUTS)('statut %s : régimes, ACRE, calendrier et compteurs corrects', (statut) => {
    const etat = creerPartie(inputDeBase({ statut }))

    const regimeAttendu = statut === 'MICRO' ? 'IR_MICRO' : statut === 'EI_REEL' ? 'IR_REEL' : 'IS'
    expect(etat.entreprise.regimeImposition).toBe(regimeAttendu)
    expect(etat.entreprise.regimeTVA).toBe('FRANCHISE')
    expect(etat.entreprise.acreMoisRestants).toBe(12)
    expect(etat.entreprise.statut).toBe(statut)
    expect(etat.entreprise.capitalSocial).toBe(LEGAL_FR_2026.statuts[statut].capitalMin)

    expect(etat.meta).toMatchObject({ seed: 42, mois: 1, moisCalendaire: 1, annee: 2026 })
    expect(etat.entreprise.prixVente).toBe(ARCHETYPES['food-truck']!.prixReference)
    expect(etat.fondateur.energie).toBe(80)
    expect(etat.scoreLegalite).toBe(LEGAL_FR_2026.controles.scoreLegaliteInitial)
    expect(etat.historique).toEqual([])
    expect(etat.gameOver).toBeNull()
    expect(etat.compteurs.caFactureAnnee).toBe(0)
    expect(etat.compteurs.caEncaisseAnnee).toBe(0)
    expect(etat.compteurs.isN1).toBe(0)
    expect(etat.compteurs.penalitesEnAttente).toEqual([])
  })

  it('trésorerie de départ = apport par défaut + bonus de difficulté', () => {
    const realiste = creerPartie(inputDeBase())
    const decouverte = creerPartie(inputDeBase({ difficulte: 'DECOUVERTE' }))
    expect(realiste.treso).toBe(ARCHETYPES['food-truck']!.apportInitialDefaut)
    expect(decouverte.treso).toBe(
      ARCHETYPES['food-truck']!.apportInitialDefaut + DIFFICULTES.DECOUVERTE.tresoDepartBonus,
    )
  })

  it("l'apport initial explicite remplace l'apport par défaut", () => {
    const etat = creerPartie(inputDeBase({ apportInitial: 25_000 }))
    expect(etat.treso).toBe(25_000)
  })

  it("prêt initial bancaire : trésorerie créditée, mensualité d'annuité constante", () => {
    const etat = creerPartie(
      inputDeBase({ pretInitial: { type: 'BANCAIRE', montant: 20_000, dureeMois: 60 } }),
    )
    expect(etat.treso).toBe(ARCHETYPES['food-truck']!.apportInitialDefaut + 20_000)
    expect(etat.prets).toHaveLength(1)
    expect(etat.prets[0]!.mensualite).toBeGreaterThan(20_000 / 60) // taux > 0 ⇒ mensualité > linéaire
    expect(etat.prets[0]!.moisRestants).toBe(60)
  })

  it("prêt d'honneur : montant borné aux limites légales, trésorerie cohérente", () => {
    const etat = creerPartie(
      inputDeBase({ pretInitial: { type: 'HONNEUR', montant: 500, dureeMois: 24 } }),
    )
    const { min } = LEGAL_FR_2026.aidesCreateur.pretHonneur
    expect(etat.prets[0]!.principalRestant).toBe(min)
    expect(etat.treso).toBe(ARCHETYPES['food-truck']!.apportInitialDefaut + min)
  })

  it('parts de marché : concurrents uniformes, joueur entre 2 % et 5 %', () => {
    const etat = creerPartie(inputDeBase())
    const parts = etat.concurrents.map((c) => c.partMarche)
    expect(new Set(parts.map((p) => p.toFixed(12))).size).toBe(1) // uniformes
    const partJoueur = 1 - parts.reduce((a, b) => a + b, 0)
    expect(partJoueur).toBeGreaterThanOrEqual(0.02)
    expect(partJoueur).toBeLessThanOrEqual(0.05)
  })

  it('base CFE communale dans la fourchette légale', () => {
    for (const seed of [1, 7, 42, 999, 123456]) {
      const etat = creerPartie(inputDeBase({ seed }))
      expect(etat.entreprise.baseCFECommunale).toBeGreaterThanOrEqual(
        LEGAL_FR_2026.cfe.baseMinimaleMin,
      )
      expect(etat.entreprise.baseCFECommunale).toBeLessThanOrEqual(LEGAL_FR_2026.cfe.baseMinimaleMax)
    }
  })

  it('déterminisme : même seed ⇒ même état, seed différent ⇒ base CFE différente', () => {
    const a = creerPartie(inputDeBase())
    const b = creerPartie(inputDeBase())
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const c = creerPartie(inputDeBase({ seed: 43 }))
    expect(c.entreprise.baseCFECommunale).not.toBe(a.entreprise.baseCFECommunale)
  })

  it('droits ARE injectés dans le fondateur', () => {
    const etat = creerPartie(inputDeBase({ areAllocationJournaliere: 45.3, areMoisDroits: 18 }))
    expectClose(etat.fondateur.areAllocationJournaliere, 45.3, 1e-9)
    expect(etat.fondateur.areMoisRestants).toBe(18)
  })

  it('archétype inconnu : erreur explicite', () => {
    expect(() => creerPartie(inputDeBase({ archetypeId: 'licorne-quantique' }))).toThrow(
      /archétype inconnu/,
    )
  })
})
