// P7 — Les 11 personas : schémas Zod STRICTS (valides acceptés, extras/malformés rejetés),
// prompts courts français avec marqueur machine, contextes compacts (jamais l'état entier),
// et garantie R2 : expert-comptable et DAF n'ont AUCUN champ numérique libre en sortie.

import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { PERSONAS, PERSONA_IDS, marqueurPersona } from '../../src/ai/personas'
import type { PersonaId } from '../../src/ai/personas/persona'
import { EXTRAS_TEST, SORTIES_VALIDES, etatDeTest } from './aidesTests'

const CHAMPS_ETAT_INTERDITS = [
  'historique',
  'factures',
  'segments',
  'evenementsVus',
  'compteurs',
  'saisonnalite',
]

/** Tous les ZodNumber d'un schéma (objets et tableaux parcourus récursivement). */
function contientChampNumerique(schema: z.ZodTypeAny): boolean {
  if (schema instanceof z.ZodNumber) return true
  if (schema instanceof z.ZodObject) {
    return Object.values(schema.shape as Record<string, z.ZodTypeAny>).some(contientChampNumerique)
  }
  if (schema instanceof z.ZodArray) return contientChampNumerique(schema.element as z.ZodTypeAny)
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return contientChampNumerique(schema.unwrap() as z.ZodTypeAny)
  }
  return false
}

describe('personas — registre', () => {
  it('les 11 personas de la spec sont présents, ids alignés', () => {
    expect(PERSONA_IDS).toHaveLength(11)
    for (const id of PERSONA_IDS) {
      expect(PERSONAS[id].id).toBe(id)
    }
  })

  it('chaque prompt système est court, en français, et commence par le marqueur machine', () => {
    for (const id of PERSONA_IDS) {
      const prompt = PERSONAS[id].promptSysteme
      expect(prompt.startsWith(marqueurPersona(id)), id).toBe(true)
      expect(prompt.length, `prompt trop long pour ${id}`).toBeLessThan(700)
      expect(prompt, id).toContain('Réponds UNIQUEMENT')
      expect(prompt, `interdits absents pour ${id}`).toContain('Interdits')
    }
  })
})

describe('personas — schémas Zod stricts', () => {
  it.each(PERSONA_IDS)('%s : la sortie valide est acceptée', (id) => {
    expect(PERSONAS[id].schema.safeParse(SORTIES_VALIDES[id]).success).toBe(true)
  })

  it.each(PERSONA_IDS)('%s : un champ inconnu est rejeté (strict)', (id) => {
    const sortie = { ...SORTIES_VALIDES[id], champPirate: 'montant libre interdit' }
    expect(PERSONAS[id].schema.safeParse(sortie).success).toBe(false)
  })

  it.each(PERSONA_IDS)('%s : la réplique manquante est rejetée', (id) => {
    const { replique: _ignoree, ...sansReplique } = SORTIES_VALIDES[id]
    expect(PERSONAS[id].schema.safeParse(sansReplique).success).toBe(false)
  })

  it.each(PERSONA_IDS)('%s : une sortie malformée est rejetée', (id) => {
    expect(PERSONAS[id].schema.safeParse({ replique: 42 }).success).toBe(false)
    expect(PERSONAS[id].schema.safeParse('du texte brut').success).toBe(false)
  })

  it('R2 : expert-comptable et DAF n’ont AUCUN champ numérique libre en sortie', () => {
    for (const id of ['expert-comptable', 'daf'] as PersonaId[]) {
      expect(contientChampNumerique(PERSONAS[id].schema), id).toBe(false)
    }
    // Contre-épreuve : le schéma du banquier, lui, en contient bien.
    expect(contientChampNumerique(PERSONAS['banquier'].schema)).toBe(true)
  })
})

describe('personas — contextes compacts', () => {
  it.each(PERSONA_IDS)('%s : contexte minimal, jamais l’état entier', (id) => {
    const etat = etatDeTest()
    const contexte = PERSONAS[id].contexteCompact(etat, EXTRAS_TEST[id] as never)
    const serialise = JSON.stringify(contexte)
    expect(serialise.length, `contexte trop gros pour ${id}`).toBeLessThan(1500)
    for (const champ of CHAMPS_ETAT_INTERDITS) {
      expect(Object.keys(contexte), `${id} embarque ${champ}`).not.toContain(champ)
    }
    // Sérialisable tel quel (pas de fonction, pas d'Infinity/NaN qui casse JSON).
    expect(() => JSON.parse(serialise)).not.toThrow()
  })

  it('les bornes moteur passées en extra se retrouvent dans le contexte des négociateurs', () => {
    const etat = etatDeTest()
    for (const id of ['fournisseur', 'banquier', 'vc', 'delegue-syndical'] as PersonaId[]) {
      const contexte = PERSONAS[id].contexteCompact(etat, EXTRAS_TEST[id] as never)
      expect(contexte['bornes'], id).toEqual((EXTRAS_TEST[id] as { bornes: unknown }).bornes)
    }
  })
})
