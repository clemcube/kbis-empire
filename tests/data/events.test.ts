// Tests de complétude du pool d'événements actes I-II (comptage, tags, unicité, imposés).

import { describe, expect, it } from 'vitest'
import { EVENTS_ACTES_1_2, TIRAGE_EVENEMENTS } from '../../src/data/events'
import { ARCHETYPES } from '../../src/data/archetypes'

const EVENEMENTS_IMPOSES = [
  'ctrl-urssaf',
  'client-mauvais-payeur',
  'panne-equipement',
  'avis-google-positif',
  'avis-google-negatif',
  'facturation-electronique',
  'ecom-taxe-colis',
  'denonciation-concurrent',
  'salon-professionnel',
  'canicule',
  'cyber-hameconnage',
  'degat-des-eaux',
  'client-au-black',
  'stagiaire-brillant',
  'article-presse-locale',
  'augmentation-loyer',
  'fournisseur-faillite',
  'maladie-fondateur',
  'remboursement-credit-impot',
  'cadeau-client',
  'vol-materiel',
] as const

function parId(id: string) {
  const def = EVENTS_ACTES_1_2.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool`).toBeDefined()
  return def!
}

describe('EVENTS_ACTES_1_2 — complétude du pool', () => {
  it('contient au moins 50 événements', () => {
    expect(EVENTS_ACTES_1_2.length).toBeGreaterThanOrEqual(50)
  })

  it('a des ids uniques (aucun doublon)', () => {
    const ids = EVENTS_ACTES_1_2.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('a un poids strictement positif pour chaque événement', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.poids, def.id).toBeGreaterThan(0)
    }
  })

  it('a un corps réel (≥ 40 caractères), un titre et un expéditeur non vides — zéro placeholder', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.corps.trim().length, def.id).toBeGreaterThanOrEqual(40)
      expect(def.titre.trim().length, def.id).toBeGreaterThan(0)
      expect(def.expediteur.trim().length, def.id).toBeGreaterThan(0)
      expect(def.corps.toLowerCase(), def.id).not.toContain('lorem')
      expect(def.corps, def.id).not.toContain('TODO')
    }
  })

  it('offre au moins un choix par événement, chacun avec un libellé', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.choix.length, def.id).toBeGreaterThanOrEqual(1)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, def.id).toBeGreaterThan(0)
      }
    }
  })

  it('contient tous les événements imposés par la spec, par id', () => {
    for (const id of EVENEMENTS_IMPOSES) {
      expect(
        EVENTS_ACTES_1_2.some((e) => e.id === id),
        `événement imposé « ${id} » manquant`,
      ).toBe(true)
    }
  })

  it('facturation-electronique : dateExacte 2026-09, unique, tous archétypes', () => {
    const def = parId('facturation-electronique')
    expect(def.tags.dateExacte).toBe('2026-09')
    expect(def.unique).toBe(true)
    expect(def.tags.archetypes).toBeUndefined()
  })

  it('un seul événement porte la dateExacte 2026-09', () => {
    const septembre = EVENTS_ACTES_1_2.filter((e) => e.tags.dateExacte === '2026-09')
    expect(septembre.map((e) => e.id)).toEqual(['facturation-electronique'])
  })

  it('ecom-taxe-colis : dédié e-commerce, unique, POSITIF (DEMANDE_MULT > 1 dans chaque choix)', () => {
    const def = parId('ecom-taxe-colis')
    expect(def.tags.archetypes).toEqual(['e-commerce-niche'])
    expect(def.unique).toBe(true)
    expect(def.negatif).toBe(false)
    for (const choix of def.choix) {
      const boost = choix.effets.find((e) => e.type === 'DEMANDE_MULT')
      expect(boost, `choix « ${choix.libelle} » sans DEMANDE_MULT`).toBeDefined()
      if (boost?.type === 'DEMANDE_MULT') expect(boost.facteur).toBeGreaterThan(1)
    }
  })

  it('denonciation-concurrent : réservé aux scores de légalité ≤ 70', () => {
    expect(parId('denonciation-concurrent').tags.scoreLegaliteMax).toBe(70)
  })

  it('chaque archétype (clés réelles de ARCHETYPES) a au moins un événement dédié', () => {
    for (const archetype of Object.keys(ARCHETYPES)) {
      const dedies = EVENTS_ACTES_1_2.filter((e) => e.tags.archetypes?.includes(archetype))
      expect(dedies.length, `aucun événement dédié pour « ${archetype} »`).toBeGreaterThanOrEqual(1)
    }
  })

  it('ne cible que les actes I-II, avec au moins un acte par événement', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.tags.actes.length, def.id).toBeGreaterThanOrEqual(1)
      for (const acte of def.tags.actes) {
        expect([1, 2], def.id).toContain(acte)
      }
    }
  })

  it('a des effets bien formés : facteurs > 0, durées ≥ 1, ratios et montants cohérents', () => {
    for (const def of EVENTS_ACTES_1_2) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          switch (effet.type) {
            case 'DEMANDE_MULT':
            case 'COUT_MULT':
            case 'CAPACITE_MULT':
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CLIENT_RETARD':
              expect(effet.ratioFactures, def.id).toBeGreaterThan(0)
              expect(effet.ratioFactures, def.id).toBeLessThanOrEqual(1)
              expect(effet.joursRetard, def.id).toBeGreaterThan(0)
              break
            case 'DEPENSE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              expect(effet.libelle.trim().length, def.id).toBeGreaterThan(0)
              break
            case 'CA_DISSIMULE':
            case 'COTISATIONS_ELUDEES':
            case 'TVA_ELUDEE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              break
            default:
              break
          }
        }
      }
    }
  })

  it('porte les dilemmes de légalité attendus : contrôle, dissimulation, TVA', () => {
    const controleUrssaf = parId('ctrl-urssaf')
    expect(controleUrssaf.choix.some((c) => c.effets.some((e) => e.type === 'CONTROLE_URSSAF'))).toBe(true)

    const clientBlack = parId('client-au-black')
    expect(clientBlack.choix.some((c) => c.effets.some((e) => e.type === 'CA_DISSIMULE'))).toBe(true)

    const tva = parId('ami-comptable-tva')
    expect(tva.tags.regimesTVA).toEqual(['REEL_SIMPLIFIE', 'REEL_NORMAL'])
    expect(tva.choix.some((c) => c.effets.some((e) => e.type === 'TVA_ELUDEE'))).toBe(true)
  })

  it('expose des paramètres de tirage cohérents (distribution de probabilité valide)', () => {
    expect(TIRAGE_EVENEMENTS.probaZero).toBeGreaterThan(0)
    expect(TIRAGE_EVENEMENTS.probaUn).toBeGreaterThan(0)
    expect(TIRAGE_EVENEMENTS.probaZero + TIRAGE_EVENEMENTS.probaUn).toBeLessThanOrEqual(1)
    expect(TIRAGE_EVENEMENTS.maxParMois).toBe(2)
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe2).toBe(10)
  })
})
