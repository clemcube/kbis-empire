// Tests des 12 archétypes (annexe C, volet économique) : complétude, cohérence des
// segments/concurrents, saisonnalité normalisée, calibration de croisière, difficultés.
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { ARCHETYPES, DIFFICULTES } from '../../src/data/archetypes'
import type { ArchetypeDef } from '../../src/data/archetypes'

const IDS_ATTENDUS = [
  'food-truck',
  'e-commerce-niche',
  'saas-b2b',
  'atelier-laser',
  'conseil-b2b',
  'salon-coiffure',
  'plombier',
  'boulangerie',
  'marketplace-services',
  'greentech',
  'agro-bio',
  'studio-jeu-video',
] as const

const liste: ArchetypeDef[] = Object.values(ARCHETYPES)

function coutsFixesMensuelsTotaux(a: ArchetypeDef): number {
  return a.loyerMensuel + a.coutsFixesMensuels + a.assurancesAnnuelles / 12
}

function margeMensuelleCroisiere(a: ArchetypeDef): number {
  return a.capaciteUnitesFondateur * a.prixReference * a.margeBrute
}

describe('ARCHETYPES — complétude', () => {
  it('contient exactement les 12 archétypes de l’annexe C', () => {
    expect(Object.keys(ARCHETYPES).sort()).toEqual([...IDS_ATTENDUS].sort())
    expect(liste).toHaveLength(12)
  })

  it('chaque clé du Record correspond à l’id de sa définition', () => {
    for (const [cle, def] of Object.entries(ARCHETYPES)) {
      expect(def.id).toBe(cle)
    }
  })

  it('aucun champ textuel vide (nom, emoji, description, contrainte, boss)', () => {
    for (const a of liste) {
      expect(a.nom.length).toBeGreaterThan(0)
      expect(a.emoji.length).toBeGreaterThan(0)
      expect(a.description.length).toBeGreaterThan(20)
      expect(a.contrainteCle.length).toBeGreaterThan(10)
      expect(a.bossActeV.length).toBeGreaterThan(10)
    }
  })
})

describe('ARCHETYPES — saisonnalité', () => {
  it('12 entrées, toutes > 0, moyenne dans [0.95, 1.05]', () => {
    for (const a of liste) {
      expect(a.saisonnalite, a.id).toHaveLength(12)
      for (const m of a.saisonnalite) expect(m, a.id).toBeGreaterThan(0)
      const moyenne = a.saisonnalite.reduce((s, m) => s + m, 0) / 12
      expect(moyenne, a.id).toBeGreaterThanOrEqual(0.95)
      expect(moyenne, a.id).toBeLessThanOrEqual(1.05)
    }
  })

  it('creux estival pour la boulangerie (canicule) et pic de décembre pour l’e-commerce', () => {
    const boulangerie = ARCHETYPES['boulangerie']!
    const ecom = ARCHETYPES['e-commerce-niche']!
    expect(Math.min(...boulangerie.saisonnalite)).toBe(boulangerie.saisonnalite[7]) // août
    expect(Math.max(...ecom.saisonnalite)).toBe(ecom.saisonnalite[11]) // décembre
  })
})

describe('ARCHETYPES — segments', () => {
  it('au moins 2 segments par archétype, ids uniques', () => {
    for (const a of liste) {
      expect(a.segments.length, a.id).toBeGreaterThanOrEqual(2)
      const ids = a.segments.map((s) => s.id)
      expect(new Set(ids).size, a.id).toBe(ids.length)
    }
  })

  it('B2B : délai 30-60 jours et proba de retard 0.15-0.35 ; B2C : comptant, proba 0.02', () => {
    for (const a of liste) {
      for (const s of a.segments) {
        const ctx = `${a.id}/${s.id}`
        if (s.b2b) {
          expect(s.delaiPaiementJours, ctx).toBeGreaterThanOrEqual(30)
          expect(s.delaiPaiementJours, ctx).toBeLessThanOrEqual(60)
          expect(s.probaRetardPaiement, ctx).toBeGreaterThanOrEqual(0.15)
          expect(s.probaRetardPaiement, ctx).toBeLessThanOrEqual(0.35)
        } else {
          expect(s.delaiPaiementJours, ctx).toBe(0)
          expect(s.probaRetardPaiement, ctx).toBe(0.02)
        }
      }
    }
  })

  it('élasticités strictement positives et tailles de segment > 0', () => {
    for (const a of liste) {
      for (const s of a.segments) {
        const ctx = `${a.id}/${s.id}`
        expect(s.tailleUnitesMois, ctx).toBeGreaterThan(0)
        expect(s.sensibilitePrix, ctx).toBeGreaterThan(0)
        expect(s.sensibiliteReputation, ctx).toBeGreaterThan(0)
        expect(s.sensibiliteMarketing, ctx).toBeGreaterThan(0)
      }
    }
  })

  it('le marché total dépasse la capacité du fondateur seul (il y a une vraie concurrence)', () => {
    for (const a of liste) {
      const marcheTotal = a.segments.reduce((s, seg) => s + seg.tailleUnitesMois, 0)
      expect(marcheTotal, a.id).toBeGreaterThan(a.capaciteUnitesFondateur * 2)
    }
  })
})

describe('ARCHETYPES — économie & calibration', () => {
  it('marge brute strictement dans (0, 1)', () => {
    for (const a of liste) {
      expect(a.margeBrute, a.id).toBeGreaterThan(0)
      expect(a.margeBrute, a.id).toBeLessThan(1)
    }
  })

  it('viabilité de croisière : marge fondateur ≈ 1,2-2 × coûts fixes mensuels', () => {
    for (const a of liste) {
      const ratio = margeMensuelleCroisiere(a) / coutsFixesMensuelsTotaux(a)
      expect(ratio, `${a.id} : ratio ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(1.2)
      expect(ratio, `${a.id} : ratio ${ratio.toFixed(2)}`).toBeLessThanOrEqual(2)
    }
  })

  it('capex, apport, découvert et capacités cohérents (positifs, min ≤ max)', () => {
    for (const a of liste) {
      const [capexMin, capexMax] = a.capexDepart
      expect(capexMin, a.id).toBeGreaterThanOrEqual(0)
      expect(capexMax, a.id).toBeGreaterThanOrEqual(capexMin)
      expect(a.apportInitialDefaut, a.id).toBeGreaterThan(0)
      expect(a.decouvertAutorise, a.id).toBeGreaterThan(0)
      expect(a.prixReference, a.id).toBeGreaterThan(0)
      expect(a.capaciteUnitesFondateur, a.id).toBeGreaterThan(0)
      expect(a.capaciteUnitesParSalarie, a.id).toBeGreaterThan(0)
      expect(a.brutMensuelEmbaucheDefaut, a.id).toBeGreaterThan(0)
    }
  })

  it('capex conformes à l’annexe C (food-truck 45-80 k, laser 120-180 k, boulangerie 150-250 k)', () => {
    expect(ARCHETYPES['food-truck']!.capexDepart).toEqual([45_000, 80_000])
    expect(ARCHETYPES['atelier-laser']!.capexDepart).toEqual([120_000, 180_000])
    expect(ARCHETYPES['boulangerie']!.capexDepart).toEqual([150_000, 250_000])
    expect(ARCHETYPES['conseil-b2b']!.capexDepart[1]).toBeLessThanOrEqual(2_000) // capex ≈ 0
  })

  it('marges et TVA conformes à l’annexe C', () => {
    const attendus: Record<string, { marge: number; tva: string }> = {
      'food-truck': { marge: 0.67, tva: 'INTERMEDIAIRE' },
      'e-commerce-niche': { marge: 0.5, tva: 'NORMAL' },
      'saas-b2b': { marge: 0.87, tva: 'NORMAL' },
      'atelier-laser': { marge: 0.4, tva: 'NORMAL' },
      'conseil-b2b': { marge: 0.95, tva: 'NORMAL' },
      'salon-coiffure': { marge: 0.88, tva: 'NORMAL' },
      plombier: { marge: 0.57, tva: 'INTERMEDIAIRE' },
      boulangerie: { marge: 0.72, tva: 'REDUIT' },
      'marketplace-services': { marge: 0.7, tva: 'NORMAL' },
      greentech: { marge: 0.45, tva: 'NORMAL' },
      'agro-bio': { marge: 0.5, tva: 'REDUIT' },
      'studio-jeu-video': { marge: 0.8, tva: 'NORMAL' },
    }
    for (const [id, { marge, tva }] of Object.entries(attendus)) {
      expect(ARCHETYPES[id]!.margeBrute, id).toBe(marge)
      expect(ARCHETYPES[id]!.tauxTVAVentes, id).toBe(tva)
    }
  })
})

describe('ARCHETYPES — concurrents', () => {
  it('au moins 2 concurrents par archétype, ids uniques', () => {
    for (const a of liste) {
      expect(a.concurrents.length, a.id).toBeGreaterThanOrEqual(2)
      const ids = a.concurrents.map((c) => c.id)
      expect(new Set(ids).size, a.id).toBe(ids.length)
    }
  })

  it('jamais de FONDS_PREDATEUR en actes I-II ; PLATEFORME réservée à e-commerce et marketplace', () => {
    for (const a of liste) {
      for (const c of a.concurrents) {
        expect(c.type, `${a.id}/${c.id}`).not.toBe('FONDS_PREDATEUR')
        if (c.type === 'PLATEFORME') {
          expect(['e-commerce-niche', 'marketplace-services'], `${a.id}/${c.id}`).toContain(a.id)
        }
      }
    }
  })

  it('e-commerce et marketplace affrontent bien une PLATEFORME', () => {
    for (const id of ['e-commerce-niche', 'marketplace-services']) {
      expect(ARCHETYPES[id]!.concurrents.some((c) => c.type === 'PLATEFORME'), id).toBe(true)
    }
  })

  it('prix typés cohérents : AGRESSIF_PRIX < prixReference < PREMIUM, réputation dans [0, 5]', () => {
    for (const a of liste) {
      for (const c of a.concurrents) {
        const ctx = `${a.id}/${c.id}`
        expect(c.prix, ctx).toBeGreaterThan(0)
        expect(c.reputation, ctx).toBeGreaterThanOrEqual(0)
        expect(c.reputation, ctx).toBeLessThanOrEqual(5)
        expect(c.marketingMensuel, ctx).toBeGreaterThanOrEqual(0)
        if (c.type === 'AGRESSIF_PRIX') expect(c.prix, ctx).toBeLessThan(a.prixReference)
        if (c.type === 'PREMIUM') expect(c.prix, ctx).toBeGreaterThan(a.prixReference)
      }
    }
  })
})

describe('ARCHETYPES — chemin de scale & événements dédiés', () => {
  it('3 jalons de scale, un par acte III/IV/V', () => {
    for (const a of liste) {
      expect(a.cheminScale.map((c) => c.acte), a.id).toEqual([3, 4, 5])
      for (const c of a.cheminScale) expect(c.jalon.length, a.id).toBeGreaterThan(10)
    }
  })

  it('2 à 4 événements dédiés par archétype, uniques globalement', () => {
    const tous: string[] = []
    for (const a of liste) {
      expect(a.evenementsDedies.length, a.id).toBeGreaterThanOrEqual(2)
      expect(a.evenementsDedies.length, a.id).toBeLessThanOrEqual(4)
      tous.push(...a.evenementsDedies)
    }
    expect(new Set(tous).size).toBe(tous.length)
  })
})

describe('DIFFICULTES', () => {
  it('valeurs exactes du cahier des charges', () => {
    expect(DIFFICULTES.DECOUVERTE).toEqual({
      multDemande: 1.15,
      multProbaRetard: 0.7,
      multPoidsEvenementsNegatifs: 0.7,
      tresoDepartBonus: 5_000,
    })
    expect(DIFFICULTES.REALISTE).toEqual({
      multDemande: 1,
      multProbaRetard: 1,
      multPoidsEvenementsNegatifs: 1,
      tresoDepartBonus: 0,
    })
    expect(DIFFICULTES.CAUCHEMAR).toEqual({
      multDemande: 0.85,
      multProbaRetard: 1.4,
      multPoidsEvenementsNegatifs: 1.4,
      tresoDepartBonus: 0,
    })
  })

  it('ordre strict des difficultés : DECOUVERTE > REALISTE > CAUCHEMAR en demande, inverse en aléas', () => {
    expect(DIFFICULTES.DECOUVERTE.multDemande).toBeGreaterThan(DIFFICULTES.REALISTE.multDemande)
    expect(DIFFICULTES.REALISTE.multDemande).toBeGreaterThan(DIFFICULTES.CAUCHEMAR.multDemande)
    expect(DIFFICULTES.DECOUVERTE.multProbaRetard).toBeLessThan(DIFFICULTES.CAUCHEMAR.multProbaRetard)
  })
})

describe('propriétés (fast-check)', () => {
  it('demande saisonnière × difficulté : toujours finie, strictement positive, jamais > 2× la taille du segment', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...liste),
        fc.integer({ min: 0, max: 11 }),
        fc.constantFrom(DIFFICULTES.DECOUVERTE, DIFFICULTES.REALISTE, DIFFICULTES.CAUCHEMAR),
        (a, mois, diff) => {
          const sais = a.saisonnalite[mois]!
          return a.segments.every((s) => {
            const demande = s.tailleUnitesMois * sais * diff.multDemande
            return Number.isFinite(demande) && demande > 0 && demande <= s.tailleUnitesMois * 2
          })
        },
      ),
      { numRuns: 200 },
    )
  })

  it('proba de retard × difficulté reste une probabilité valide (< 0.5 même en CAUCHEMAR)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...liste),
        fc.constantFrom(DIFFICULTES.DECOUVERTE, DIFFICULTES.REALISTE, DIFFICULTES.CAUCHEMAR),
        (a, diff) =>
          a.segments.every((s) => {
            const proba = s.probaRetardPaiement * diff.multProbaRetard
            return proba >= 0 && proba < 0.5
          }),
      ),
      { numRuns: 200 },
    )
  })
})
