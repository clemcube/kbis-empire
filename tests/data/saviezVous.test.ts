// Tests de complétude des cartes « Le saviez-vous ? » (comptage, déclencheurs typés,
// renvois codex résolus, R2 : zéro montant/taux en dur, unicité).

import { describe, expect, it } from 'vitest'
import { DECLENCHEURS_SAVIEZ_VOUS, SAVIEZ_VOUS } from '../../src/data/saviezVous'
import { CODEX } from '../../src/data/codex'

describe('SAVIEZ_VOUS — complétude des cartes', () => {
  it('contient au moins 30 cartes', () => {
    expect(SAVIEZ_VOUS.length).toBeGreaterThanOrEqual(30)
  })

  it('a des ids uniques, tous préfixés « sv/ »', () => {
    const ids = SAVIEZ_VOUS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id.startsWith('sv/'), `id mal préfixé : « ${id} »`).toBe(true)
      expect(id.length, id).toBeGreaterThan('sv/'.length)
    }
  })

  it("l'union des déclencheurs est fermée et sans doublon", () => {
    expect(new Set(DECLENCHEURS_SAVIEZ_VOUS).size).toBe(DECLENCHEURS_SAVIEZ_VOUS.length)
    expect(DECLENCHEURS_SAVIEZ_VOUS.length).toBeGreaterThanOrEqual(30)
  })

  it("chaque carte porte un déclencheur de l'union, et aucun déclencheur n'est servi deux fois", () => {
    const declencheurs = SAVIEZ_VOUS.map((c) => c.declencheur)
    for (const declencheur of declencheurs) {
      expect(
        (DECLENCHEURS_SAVIEZ_VOUS as readonly string[]).includes(declencheur),
        `déclencheur hors union : « ${declencheur} »`,
      ).toBe(true)
    }
    expect(new Set(declencheurs).size).toBe(declencheurs.length)
  })

  it("chaque déclencheur de l'union a sa carte (couverture 1:1 — l'intégrateur ne tombera jamais dans le vide)", () => {
    const servis = new Set(SAVIEZ_VOUS.map((c) => c.declencheur))
    for (const declencheur of DECLENCHEURS_SAVIEZ_VOUS) {
      expect(servis.has(declencheur), `déclencheur sans carte : « ${declencheur} »`).toBe(true)
    }
  })

  it('chaque codexId renvoie à une fiche EXISTANTE du codex', () => {
    for (const carte of SAVIEZ_VOUS) {
      if (carte.codexId === undefined) continue
      expect(CODEX[carte.codexId], `${carte.id} : codexId introuvable « ${carte.codexId} »`).toBeDefined()
    }
  })

  it('chaque carte porte un renvoi codex OU une source réelle (jamais un fait orphelin)', () => {
    for (const carte of SAVIEZ_VOUS) {
      expect(
        carte.codexId !== undefined || (carte.source !== undefined && carte.source.trim().length > 0),
        `${carte.id} : ni codexId ni source`,
      ).toBe(true)
    }
  })

  it('les textes sont réels : 2 à 5 phrases, longueur raisonnable, zéro placeholder', () => {
    for (const carte of SAVIEZ_VOUS) {
      const texte = carte.texte.trim()
      expect(texte.length, carte.id).toBeGreaterThanOrEqual(150)
      expect(texte.length, carte.id).toBeLessThanOrEqual(600)
      expect(texte.toLowerCase(), carte.id).not.toContain('lorem')
      expect(texte, carte.id).not.toContain('TODO')
      expect(texte, carte.id).not.toContain('XXX')
      const phrases = texte.match(/[.!?](\s|$| )/g) ?? []
      expect(phrases.length, `${carte.id} : ${phrases.length} phrase(s)`).toBeGreaterThanOrEqual(2)
      expect(phrases.length, `${carte.id} : ${phrases.length} phrase(s)`).toBeLessThanOrEqual(5)
    }
  })

  it('R2 : aucun montant en euros ni taux en pourcentage en dur (les chiffres passent par le codex)', () => {
    const montantEnDur = /\d\s*(€|euros?\b)/iu
    const tauxEnDur = /\d\s*%/u
    for (const carte of SAVIEZ_VOUS) {
      expect(
        montantEnDur.test(carte.texte),
        `${carte.id} — montant en dur : « ${carte.texte.match(montantEnDur)?.[0]} »`,
      ).toBe(false)
      expect(
        tauxEnDur.test(carte.texte),
        `${carte.id} — taux en dur : « ${carte.texte.match(tauxEnDur)?.[0]} »`,
      ).toBe(false)
    }
  })

  it("ne porte aucune référence {ref:} : les références légales vivent dans le codex, pas dans les cartes", () => {
    for (const carte of SAVIEZ_VOUS) {
      expect(carte.texte, carte.id).not.toContain('{ref:')
    }
  })
})
