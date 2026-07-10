// Tests de complétude des ACHIEVEMENTS (comptage, ids réservés §5.4, conditions typées 1:1,
// R2 : zéro montant/taux en dur dans les textes, unicité).

import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_DESIGN,
  CONDITIONS_ACHIEVEMENTS,
  DUREE_SPRINT_MOIS,
} from '../../src/data/achievements'

/** Ids RÉSERVÉS par docs/GUICHET-REEL.md §5.4 — ne jamais renommer (méta persistée). */
const IDS_RESERVES_GUICHET = [
  'premier-cerfa',
  'annee-blanche',
  'taxe-doffice',
  'larnaque-ne-prend-pas',
  'mandat-de-confiance',
] as const

describe('ACHIEVEMENTS — complétude des succès', () => {
  it('contient au moins 25 succès', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(25)
  })

  it('a des ids uniques, non vides, en kebab-case', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(/^[a-z0-9-]+$/.test(id), `id mal formé : « ${id} »`).toBe(true)
    }
  })

  it('porte les 5 ids RÉSERVÉS du Guichet réel (§5.4) tels quels', () => {
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id))
    for (const reserve of IDS_RESERVES_GUICHET) {
      expect(ids.has(reserve), `id réservé absent : « ${reserve} »`).toBe(true)
    }
  })

  it("l'union des conditions est fermée et sans doublon", () => {
    expect(new Set(CONDITIONS_ACHIEVEMENTS).size).toBe(CONDITIONS_ACHIEVEMENTS.length)
    expect(CONDITIONS_ACHIEVEMENTS.length).toBeGreaterThanOrEqual(25)
  })

  it("chaque succès porte une condition de l'union — couverture 1:1 (aucune condition orpheline ni servie deux fois)", () => {
    const conditions = ACHIEVEMENTS.map((a) => a.condition)
    for (const condition of conditions) {
      expect(
        (CONDITIONS_ACHIEVEMENTS as readonly string[]).includes(condition),
        `condition hors union : « ${condition} »`,
      ).toBe(true)
    }
    expect(new Set(conditions).size).toBe(conditions.length)
    const servies = new Set(conditions)
    for (const condition of CONDITIONS_ACHIEVEMENTS) {
      expect(servies.has(condition), `condition sans succès : « ${condition} »`).toBe(true)
    }
  })

  it('a des titres et descriptions non vides, descriptions à hauteur de lecture (≤ 260 caractères)', () => {
    for (const succes of ACHIEVEMENTS) {
      expect(succes.titre.trim().length, succes.id).toBeGreaterThan(0)
      expect(succes.description.trim().length, succes.id).toBeGreaterThan(20)
      expect(succes.description.length, `${succes.id} : description trop longue`).toBeLessThanOrEqual(260)
    }
  })

  it('R2 — aucune description ne porte de montant en euros ni de taux en pourcentage', () => {
    for (const succes of ACHIEVEMENTS) {
      expect(succes.description.includes('€'), `${succes.id} : € dans la description`).toBe(false)
      expect(succes.description.includes('%'), `${succes.id} : % dans la description`).toBe(false)
      // « Pilier 2 » est un nom propre (dispositif OCDE), pas un chiffre légal.
      const sansNomsPropres = succes.description.replaceAll('Pilier 2', '')
      expect(/\d/.test(sansNomsPropres), `${succes.id} : chiffre en dur dans la description`).toBe(
        false,
      )
    }
  })

  it('compte au moins un succès secret (les échecs honteux ne se spoilent pas)', () => {
    expect(ACHIEVEMENTS.some((a) => a.secret === true)).toBe(true)
    expect(ACHIEVEMENTS.find((a) => a.id === 'taxe-doffice')?.secret).toBe(true)
  })

  it('paramètres de design cohérents (§5.4 : cinq pièges, douze mois de mandat, sprint de soixante mois)', () => {
    expect(ACHIEVEMENTS_DESIGN.piegesIgnoresRequis).toBe(5)
    expect(ACHIEVEMENTS_DESIGN.moisMandatConfiance).toBe(12)
    expect(DUREE_SPRINT_MOIS).toBe(60)
  })
})
