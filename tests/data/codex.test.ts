// Tests de complétude du codex « Permis d'entreprendre » (P8 amorcé par le lot Guichet réel) :
// comptage, ids réservés (GUICHET-REEL.md §6), sources officielles https, résolution réelle des
// références {ref:...} contre les fichiers de vérité légale, zéro montant/taux en dur, quiz.

import { describe, expect, it } from 'vitest'
import {
  CODEX,
  CODEX_IDS,
  REFS_CODEX,
  extraireRefsCodex,
  formaterRefCodex,
  rendreTexteCodex,
  resoudreRefCodex,
} from '../../src/data/codex'
import type { FicheCodex } from '../../src/data/codex'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'

/** Ids réservés par docs/GUICHET-REEL.md §6 — le débriefing de fin de run pointe dessus. */
const IDS_RESERVES = [
  'codex/urssaf-micro',
  'codex/ca3',
  'codex/ca12',
  'codex/is-acomptes-solde',
  'codex/cfe',
  'codex/dsn',
  'codex/arnaques-createurs',
] as const

/** Liste blanche des domaines officiels (sous-domaines inclus). */
const DOMAINES_OFFICIELS = [
  'urssaf.fr',
  'service-public.gouv.fr',
  'impots.gouv.fr',
  'legifrance.gouv.fr',
  'economie.gouv.fr',
]

const SECTIONS_OBLIGATOIRES = [
  '### Qui est concerné',
  '### Quoi',
  '### Quand',
  '### Combien',
  '### Si tu oublies',
  '### Le piège classique',
]

function textesDeLaFiche(fiche: FicheCodex): string[] {
  return [
    fiche.titre,
    fiche.resume,
    fiche.corps,
    fiche.quiz?.question ?? '',
    ...(fiche.quiz?.choix ?? []),
    fiche.quiz?.explication ?? '',
  ]
}

const FICHES = CODEX_IDS.map((id) => CODEX[id])

describe('CODEX — complétude', () => {
  it('contient au moins 18 fiches', () => {
    expect(CODEX_IDS.length).toBeGreaterThanOrEqual(18)
  })

  it('contient les 7 ids réservés par GUICHET-REEL.md §6', () => {
    for (const id of IDS_RESERVES) {
      expect(CODEX_IDS, `id réservé « ${id} » manquant`).toContain(id)
    }
  })

  it('a des ids uniques, chacun égal à sa clé et préfixé codex/', () => {
    expect(new Set(CODEX_IDS).size).toBe(CODEX_IDS.length)
    for (const id of CODEX_IDS) {
      expect(CODEX[id].id).toBe(id)
      expect(id.startsWith('codex/'), id).toBe(true)
    }
  })

  it('a un millésime 2026 sur chaque fiche', () => {
    for (const fiche of FICHES) {
      expect(fiche.millesime, fiche.id).toBe('2026')
    }
  })

  it('a un titre, un résumé de deux phrases et des tags (dont un tag d’acte)', () => {
    for (const fiche of FICHES) {
      expect(fiche.titre.trim().length, fiche.id).toBeGreaterThan(0)
      const phrases = fiche.resume.match(/[.!?…](?=\s|$)/g) ?? []
      expect(phrases.length, `${fiche.id} — le résumé doit faire exactement deux phrases`).toBe(2)
      expect(fiche.tags.length, fiche.id).toBeGreaterThanOrEqual(2)
      expect(fiche.tags.some((t) => /^acte-[1-5]$/.test(t)), `${fiche.id} — tag d'acte manquant`).toBe(true)
      for (const tag of fiche.tags) expect(tag.trim().length, fiche.id).toBeGreaterThan(0)
    }
  })

  it('structure chaque corps avec les six sections pédagogiques', () => {
    for (const fiche of FICHES) {
      for (const section of SECTIONS_OBLIGATOIRES) {
        expect(fiche.corps, `${fiche.id} — section « ${section} » manquante`).toContain(section)
      }
    }
  })

  it('tient chaque corps entre 130 et 340 mots — zéro placeholder', () => {
    for (const fiche of FICHES) {
      const mots = fiche.corps.trim().split(/\s+/).length
      expect(mots, `${fiche.id} — ${mots} mots`).toBeGreaterThanOrEqual(130)
      expect(mots, `${fiche.id} — ${mots} mots`).toBeLessThanOrEqual(340)
      expect(fiche.corps.toLowerCase(), fiche.id).not.toContain('lorem')
      expect(fiche.corps, fiche.id).not.toContain('TODO')
      expect(fiche.corps, fiche.id).not.toContain('FIXME')
    }
  })
})

describe('CODEX — sources officielles', () => {
  it('donne au moins une source par fiche, avec label et URL', () => {
    for (const fiche of FICHES) {
      expect(fiche.sources.length, fiche.id).toBeGreaterThanOrEqual(1)
      for (const source of fiche.sources) {
        expect(source.label.trim().length, fiche.id).toBeGreaterThan(0)
        expect(source.url.trim().length, fiche.id).toBeGreaterThan(0)
      }
    }
  })

  it('n’utilise que des URLs https de la liste blanche des domaines officiels', () => {
    for (const fiche of FICHES) {
      for (const source of fiche.sources) {
        const url = new URL(source.url)
        expect(url.protocol, `${fiche.id} — ${source.url}`).toBe('https:')
        const officiel = DOMAINES_OFFICIELS.some(
          (domaine) => url.hostname === domaine || url.hostname === `www.${domaine}` || url.hostname.endsWith(`.${domaine}`),
        )
        expect(officiel, `${fiche.id} — domaine non officiel : ${url.hostname}`).toBe(true)
      }
    }
  })
})

describe('CODEX — références {ref:...} (R1 : rien en dur)', () => {
  it('résout RÉELLEMENT chaque référence de chaque fiche vers un scalaire des fichiers de vérité', () => {
    for (const fiche of FICHES) {
      for (const texte of textesDeLaFiche(fiche)) {
        for (const chemin of extraireRefsCodex(texte)) {
          const valeur = resoudreRefCodex(chemin) // lève si introuvable
          expect(['number', 'string', 'boolean'], `${fiche.id} — ${chemin}`).toContain(typeof valeur)
        }
      }
    }
  })

  it('expose la liste fermée REFS_CODEX, non vide, sans doublon, toute résolvable', () => {
    expect(REFS_CODEX.length).toBeGreaterThanOrEqual(30)
    expect(new Set(REFS_CODEX).size).toBe(REFS_CODEX.length)
    for (const chemin of REFS_CODEX) {
      expect(() => resoudreRefCodex(chemin), chemin).not.toThrow()
    }
  })

  it('rejette une référence inconnue ou non scalaire', () => {
    expect(() => resoudreRefCodex('LEGAL_FR_2026.nexiste.pas')).toThrow()
    expect(() => resoudreRefCodex('AUTRE_RACINE.micro')).toThrow()
    expect(() => resoudreRefCodex('LEGAL_FR_2026.micro')).toThrow() // objet, pas scalaire
  })

  it('ne contient AUCUN montant en euros ni taux en pourcentage en dur (les dates restent permises)', () => {
    const montantEnDur = /\d\s*(€|euros?\b)/iu
    const tauxEnDur = /\d\s*%/u
    for (const fiche of FICHES) {
      for (const texte of textesDeLaFiche(fiche)) {
        expect(montantEnDur.test(texte), `${fiche.id} — montant en dur : « ${texte.match(montantEnDur)?.[0]} »`).toBe(false)
        expect(tauxEnDur.test(texte), `${fiche.id} — taux en dur : « ${texte.match(tauxEnDur)?.[0]} »`).toBe(false)
      }
    }
  })

  it('formate les références : fraction → points de pourcentage, montant → format français, texte → tel quel', () => {
    expect(formaterRefCodex('LEGAL_FR_2026.micro.penaliteDeclarationManquantePctPMSS')).toBe('1,5')
    expect(formaterRefCodex('LEGAL_FR_2026.salaries.pass.mensuel')).toBe(
      LEGAL_FR_2026.salaries.pass.mensuel.toLocaleString('fr-FR', { maximumFractionDigits: 2 }),
    )
    expect(formaterRefCodex('GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax')).toBe('4,5')
    expect(formaterRefCodex('LEGAL_FR_2026.controles.interetRetardMensuel')).toBe('0,2')
    expect(formaterRefCodex('LEGAL_FR_2026.tva.mentionFranchise')).toBe(LEGAL_FR_2026.tva.mentionFranchise)
  })

  it('rend chaque fiche sans laisser aucun {ref:...} non résolu', () => {
    for (const fiche of FICHES) {
      for (const texte of textesDeLaFiche(fiche)) {
        expect(rendreTexteCodex(texte), fiche.id).not.toContain('{ref:')
      }
    }
  })
})

describe('CODEX — quiz', () => {
  const fichesAvecQuiz = FICHES.filter((f) => f.quiz !== undefined)

  it('propose un quiz sur au moins 10 fiches', () => {
    expect(fichesAvecQuiz.length).toBeGreaterThanOrEqual(10)
  })

  it('a des quiz bien formés : question, 3-4 choix non vides, bonne réponse dans les bornes, explication', () => {
    for (const fiche of fichesAvecQuiz) {
      const quiz = fiche.quiz!
      expect(quiz.question.trim().length, fiche.id).toBeGreaterThan(0)
      expect(quiz.choix.length, fiche.id).toBeGreaterThanOrEqual(3)
      expect(quiz.choix.length, fiche.id).toBeLessThanOrEqual(4)
      for (const choix of quiz.choix) expect(choix.trim().length, fiche.id).toBeGreaterThan(0)
      expect(new Set(quiz.choix).size, `${fiche.id} — choix dupliqués`).toBe(quiz.choix.length)
      expect(Number.isInteger(quiz.bonneReponseIndex), fiche.id).toBe(true)
      expect(quiz.bonneReponseIndex, fiche.id).toBeGreaterThanOrEqual(0)
      expect(quiz.bonneReponseIndex, fiche.id).toBeLessThan(quiz.choix.length)
      expect(quiz.explication.trim().length, fiche.id).toBeGreaterThan(20)
    }
  })

  it('ne met jamais la bonne réponse toujours à la même position (au moins 3 positions distinctes)', () => {
    const positions = new Set(fichesAvecQuiz.map((f) => f.quiz!.bonneReponseIndex))
    expect(positions.size).toBeGreaterThanOrEqual(3)
  })
})

describe('CODEX — fiches à re-vérifier (R8)', () => {
  it('ne contient aucune fiche marquée verifier (tout est couvert par le rapport fiscal et les fichiers de vérité)', () => {
    const aVerifier = FICHES.filter((f) => f.verifier === true).map((f) => f.id)
    expect(aVerifier, `fiches à re-vérifier : ${aVerifier.join(', ')}`).toEqual([])
  })
})
