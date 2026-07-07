// Cohérence transverse événements ↔ archétypes : tout id de tags.archetypes pointe une clé
// réelle de ARCHETYPES, tout id de evenementsDedies pointe un événement existant, et chaque
// archétype dispose d'au moins un événement dédié dans le pool.

import { describe, expect, it } from 'vitest'
import { ARCHETYPES } from '../../src/data/archetypes'
import { EVENTS_ACTES_1_2 } from '../../src/data/events'

const CLES_ARCHETYPES = new Set(Object.keys(ARCHETYPES))
const IDS_EVENEMENTS = new Set(EVENTS_ACTES_1_2.map((e) => e.id))

describe('cohérence événements ↔ archétypes', () => {
  it('tout id de tags.archetypes est une clé réelle de ARCHETYPES', () => {
    for (const def of EVENTS_ACTES_1_2) {
      for (const id of def.tags.archetypes ?? []) {
        expect(CLES_ARCHETYPES.has(id), `${def.id} : archétype inconnu « ${id} »`).toBe(true)
      }
    }
  })

  it("tout id de evenementsDedies est un id d'événement existant", () => {
    for (const archetype of Object.values(ARCHETYPES)) {
      for (const id of archetype.evenementsDedies) {
        expect(IDS_EVENEMENTS.has(id), `${archetype.id} : événement inconnu « ${id} »`).toBe(true)
      }
    }
  })

  it('tout événement listé dans evenementsDedies cible bien cet archétype (tags.archetypes)', () => {
    for (const archetype of Object.values(ARCHETYPES)) {
      for (const id of archetype.evenementsDedies) {
        const def = EVENTS_ACTES_1_2.find((e) => e.id === id)
        expect(
          def?.tags.archetypes?.includes(archetype.id),
          `${archetype.id} : « ${id} » ne cible pas cet archétype`,
        ).toBe(true)
      }
    }
  })

  it('chaque archétype a au moins un événement dédié dans le pool', () => {
    for (const cle of CLES_ARCHETYPES) {
      const dedies = EVENTS_ACTES_1_2.filter((e) => e.tags.archetypes?.includes(cle))
      expect(dedies.length, `aucun événement dédié pour « ${cle} »`).toBeGreaterThanOrEqual(1)
    }
  })
})
