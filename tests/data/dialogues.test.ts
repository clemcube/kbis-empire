// Tests de complétude de la banque de dialogues du fallback « rules » (P7).
// Verrouille : 11 personas, ≥ 30 répliques chacune, tous les contextes couverts ≥ 2 fois,
// unicité globale des textes, placeholders dans la liste fermée, zéro chiffre en dur (R2).

import { describe, expect, it } from 'vitest'
import {
  CONTEXTES_DIALOGUE,
  DIALOGUES,
  PERSONA_IDS,
  PLACEHOLDERS_DIALOGUE,
} from '../../src/data/dialogues'
import type { ContexteDialogue, PersonaId } from '../../src/data/dialogues'

// Les 11 personas imposés par la spec P7, par id — l'ordre est indifférent.
const PERSONAS_IMPOSES: readonly PersonaId[] = [
  'fournisseur',
  'client-grand-compte',
  'banquier',
  'expert-comptable',
  'vc',
  'delegue-syndical',
  'administrateur-board',
  'auditeur',
  'journaliste',
  'daf',
  'concurrent',
]

// Les 8 contextes de jeu imposés par la spec P7.
const CONTEXTES_IMPOSES: readonly ContexteDialogue[] = [
  'ouverture',
  'negociation-fermete',
  'negociation-concession',
  'accord',
  'refus',
  'relance',
  'crise',
  'small-talk',
]

const REPLIQUES_MIN_PAR_PERSONA = 30
const REPLIQUES_MIN_PAR_CONTEXTE = 2
const TOTAL_MIN = 330

function toutesLesRepliques(): { persona: PersonaId; contexte: ContexteDialogue; texte: string }[] {
  return PERSONA_IDS.flatMap((persona) =>
    CONTEXTES_DIALOGUE.flatMap((contexte) =>
      DIALOGUES[persona].repliques[contexte].map((texte) => ({ persona, contexte, texte })),
    ),
  )
}

describe('DIALOGUES — structure et personas', () => {
  it('déclare exactement les 11 personas de la spec, sans doublon', () => {
    expect(PERSONA_IDS).toHaveLength(11)
    expect(new Set(PERSONA_IDS).size).toBe(PERSONA_IDS.length)
    for (const id of PERSONAS_IMPOSES) {
      expect(PERSONA_IDS, `persona imposé « ${id} » manquant`).toContain(id)
    }
  })

  it('a une entrée DIALOGUES pour chaque persona, et rien d’autre', () => {
    const cles = Object.keys(DIALOGUES).sort()
    expect(cles).toEqual([...PERSONA_IDS].sort())
  })

  it('déclare exactement les 8 contextes de la spec, sans doublon', () => {
    expect(CONTEXTES_DIALOGUE).toHaveLength(8)
    expect(new Set(CONTEXTES_DIALOGUE).size).toBe(CONTEXTES_DIALOGUE.length)
    for (const contexte of CONTEXTES_IMPOSES) {
      expect(CONTEXTES_DIALOGUE, `contexte imposé « ${contexte} » manquant`).toContain(contexte)
    }
  })

  it('donne à chaque persona un nom et une fiche de voix non vides, sans chiffre', () => {
    for (const persona of PERSONA_IDS) {
      const fiche = DIALOGUES[persona]
      expect(fiche.nom.trim().length, persona).toBeGreaterThan(0)
      expect(fiche.voix.trim().length, persona).toBeGreaterThan(0)
      expect(fiche.nom, persona).not.toMatch(/[0-9]/)
      expect(fiche.voix, persona).not.toMatch(/[0-9]/)
    }
  })
})

describe('DIALOGUES — complétude (comptage)', () => {
  it(`offre au moins ${REPLIQUES_MIN_PAR_PERSONA} répliques par persona (règle R3)`, () => {
    for (const persona of PERSONA_IDS) {
      const total = CONTEXTES_DIALOGUE.reduce(
        (somme, contexte) => somme + DIALOGUES[persona].repliques[contexte].length,
        0,
      )
      expect(total, `persona « ${persona} » : ${total} répliques`).toBeGreaterThanOrEqual(
        REPLIQUES_MIN_PAR_PERSONA,
      )
    }
  })

  it(`couvre chaque contexte au moins ${REPLIQUES_MIN_PAR_CONTEXTE} fois pour chaque persona`, () => {
    for (const persona of PERSONA_IDS) {
      for (const contexte of CONTEXTES_DIALOGUE) {
        expect(
          DIALOGUES[persona].repliques[contexte].length,
          `persona « ${persona} », contexte « ${contexte} »`,
        ).toBeGreaterThanOrEqual(REPLIQUES_MIN_PAR_CONTEXTE)
      }
    }
  })

  it(`totalise au moins ${TOTAL_MIN} répliques dans la banque`, () => {
    expect(toutesLesRepliques().length).toBeGreaterThanOrEqual(TOTAL_MIN)
  })
})

describe('DIALOGUES — qualité des textes', () => {
  it('n’a que des textes réels (≥ 40 caractères), sans placeholder de chantier ni multiligne', () => {
    for (const { persona, contexte, texte } of toutesLesRepliques()) {
      const ou = `${persona}/${contexte}`
      expect(texte.trim().length, ou).toBeGreaterThanOrEqual(40)
      expect(texte, ou).toBe(texte.trim())
      expect(texte, ou).not.toContain('\n')
      expect(texte, ou).not.toContain('  ')
      expect(texte.toLowerCase(), ou).not.toContain('lorem')
      expect(texte, ou).not.toContain('TODO')
      expect(texte, ou).not.toContain('FIXME')
    }
  })

  it('a des textes tous uniques dans l’ensemble de la banque (aucun doublon)', () => {
    const textes = toutesLesRepliques().map(({ texte }) => texte)
    const vus = new Map<string, number>()
    for (const texte of textes) vus.set(texte, (vus.get(texte) ?? 0) + 1)
    const doublons = [...vus.entries()].filter(([, n]) => n > 1).map(([t]) => t.slice(0, 60))
    expect(doublons, `doublons : ${doublons.join(' | ')}`).toHaveLength(0)
  })
})

describe('DIALOGUES — placeholders (liste fermée)', () => {
  it('n’utilise que des placeholders de PLACEHOLDERS_DIALOGUE, bien formés', () => {
    const autorises = new Set<string>(PLACEHOLDERS_DIALOGUE)
    for (const { persona, contexte, texte } of toutesLesRepliques()) {
      const ou = `${persona}/${contexte} : ${texte.slice(0, 60)}`
      for (const match of texte.matchAll(/\{([^{}]*)\}/g)) {
        const jeton = match[1] ?? ''
        expect(autorises.has(jeton), `${ou} — jeton « {${jeton}} » hors liste fermée`).toBe(true)
      }
      // Aucune accolade orpheline une fois les placeholders valides retirés.
      const residu = texte.replaceAll(/\{(montant|entreprise|taux|mois)\}/g, '')
      expect(residu, ou).not.toMatch(/[{}]/)
    }
  })

  it('mobilise chaque placeholder de la liste fermée au moins une fois (liste vivante)', () => {
    const corpus = toutesLesRepliques()
      .map(({ texte }) => texte)
      .join('\n')
    for (const jeton of PLACEHOLDERS_DIALOGUE) {
      expect(corpus, `placeholder « {${jeton}} » jamais utilisé`).toContain(`{${jeton}}`)
    }
  })
})

describe('DIALOGUES — règle R2 (aucun chiffre en dur)', () => {
  it('ne contient aucun chiffre dans les textes : les nombres passent par les placeholders', () => {
    for (const { persona, contexte, texte } of toutesLesRepliques()) {
      expect(texte, `${persona}/${contexte} : ${texte.slice(0, 80)}`).not.toMatch(/[0-9]/)
    }
  })

  it('ne contient aucun symbole d’unité monétaire ou de pourcentage (injectés par le moteur)', () => {
    for (const { persona, contexte, texte } of toutesLesRepliques()) {
      expect(texte, `${persona}/${contexte} : ${texte.slice(0, 80)}`).not.toMatch(/[€%$£]/)
    }
  })
})
