// Tests de complétude de la SÉQUENCE DE TUTORIEL (déclencheurs imposés, tutoiement,
// renvois codex existants, textes courts, unicité).

import { describe, expect, it } from 'vitest'
import {
  DECLENCHEURS_TUTORIEL,
  SEQUENCE_TUTORIEL,
} from '../../src/data/tutoriel'
import { CODEX } from '../../src/data/codex'

/** Déclencheurs imposés par la mission P8 — la séquence doit tous les servir. */
const DECLENCHEURS_IMPOSES = [
  'PHASE0_VOLET_1',
  'PREMIER_TOUR',
  'PREMIERE_BANNETTE',
  'PREMIER_RAPPORT',
  'PREMIERE_ECHEANCE_URSSAF',
  'PREMIER_EVENEMENT',
  'PREMIERE_FIN_DE_MOIS',
] as const

describe('SEQUENCE_TUTORIEL — complétude', () => {
  it('contient au moins 8 étapes, ids uniques préfixés « tuto/ »', () => {
    expect(SEQUENCE_TUTORIEL.length).toBeGreaterThanOrEqual(8)
    const ids = SEQUENCE_TUTORIEL.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(id.startsWith('tuto/'), `id mal préfixé : « ${id} »`).toBe(true)
    }
  })

  it("l'union des déclencheurs est fermée, sans doublon, et couverte 1:1 par la séquence", () => {
    expect(new Set(DECLENCHEURS_TUTORIEL).size).toBe(DECLENCHEURS_TUTORIEL.length)
    const declencheurs = SEQUENCE_TUTORIEL.map((e) => e.declencheur)
    expect(new Set(declencheurs).size).toBe(declencheurs.length)
    for (const declencheur of DECLENCHEURS_TUTORIEL) {
      expect(
        declencheurs.includes(declencheur),
        `déclencheur sans étape : « ${declencheur} »`,
      ).toBe(true)
    }
  })

  it('sert tous les déclencheurs imposés par la spec P8', () => {
    const servis = new Set<string>(SEQUENCE_TUTORIEL.map((e) => e.declencheur))
    for (const impose of DECLENCHEURS_IMPOSES) {
      expect(servis.has(impose), `déclencheur imposé absent : « ${impose} »`).toBe(true)
    }
  })

  it('commence par la phase 0 (PHASE0_VOLET_1) et finit sur le passage de relais au codex', () => {
    expect(SEQUENCE_TUTORIEL[0]?.declencheur).toBe('PHASE0_VOLET_1')
    expect(SEQUENCE_TUTORIEL.at(-1)?.cible).toBe('cockpit/codex')
  })

  it('textes courts (≤ 320 caractères), non vides, au tutoiement', () => {
    for (const etape of SEQUENCE_TUTORIEL) {
      expect(etape.texte.trim().length, etape.id).toBeGreaterThan(30)
      expect(etape.texte.length, `${etape.id} : texte trop long`).toBeLessThanOrEqual(320)
    }
    // Le tutoiement est le ton du tutoriel : la grande majorité des étapes tutoient.
    const tutoiement = /\b(tu|te|ton|ta|tes|toi)\b/i
    const etapesTutoyantes = SEQUENCE_TUTORIEL.filter((e) => tutoiement.test(e.texte))
    expect(etapesTutoyantes.length).toBeGreaterThanOrEqual(SEQUENCE_TUTORIEL.length - 2)
  })

  it('R2 — aucun montant ni taux légal en dur dans les textes', () => {
    for (const etape of SEQUENCE_TUTORIEL) {
      expect(etape.texte.includes('€'), `${etape.id} : € dans le texte`).toBe(false)
      expect(etape.texte.includes('%'), `${etape.id} : % dans le texte`).toBe(false)
    }
  })

  it('chaque codexId renvoie à une fiche EXISTANTE du codex (R-P)', () => {
    let renvois = 0
    for (const etape of SEQUENCE_TUTORIEL) {
      if (etape.codexId === undefined) continue
      renvois++
      expect(CODEX[etape.codexId], `${etape.id} : codexId introuvable « ${etape.codexId} »`).toBeDefined()
    }
    expect(renvois, 'au moins la moitié des étapes renvoient au codex').toBeGreaterThanOrEqual(
      Math.floor(SEQUENCE_TUTORIEL.length / 2),
    )
  })
})
