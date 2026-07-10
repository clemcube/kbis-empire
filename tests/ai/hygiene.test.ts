// P7 — Hygiène de la couche IA : aucune clé d'API en dur (R4) et @mlc-ai/web-llm JAMAIS
// importé statiquement (code-split obligatoire : la lib ne doit pas entrer dans le bundle
// principal). Vérifications par lecture du SOURCE — indépendantes de l'environnement.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const RACINE_SRC = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'src')
const RACINE_AI = join(RACINE_SRC, 'ai')

function* fichiersTS(dossier: string): Generator<string> {
  for (const entree of readdirSync(dossier)) {
    const chemin = join(dossier, entree)
    if (statSync(chemin).isDirectory()) yield* fichiersTS(chemin)
    else if (/\.tsx?$/.test(entree)) yield chemin
  }
}

describe('hygiène — aucune clé en dur (R4)', () => {
  it('src/ai ne contient aucun motif de clé d’API connue', () => {
    // Préfixes réels : OpenAI/OpenRouter (sk-…), Groq (gsk_…), Google (AIza…), JWT (eyJ…).
    const motifsCles = /["'`](sk-[A-Za-z0-9]{8,}|gsk_[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{16,})/
    for (const fichier of fichiersTS(RACINE_AI)) {
      const contenu = readFileSync(fichier, 'utf-8')
      expect(motifsCles.test(contenu), `motif de clé dans ${fichier}`).toBe(false)
    }
  })

  it('les clés ne viennent QUE des paramètres de construction (cleApi), jamais d’un littéral', () => {
    for (const fichier of fichiersTS(RACINE_AI)) {
      const contenu = readFileSync(fichier, 'utf-8')
      // Une affectation « cleApi: '…' » en dehors des tests serait une clé committée.
      expect(/cleApi\s*[:=]\s*["'`][^"'`]/.test(contenu), `clé littérale dans ${fichier}`).toBe(
        false,
      )
    }
  })
})

describe('hygiène — web-llm hors du bundle principal', () => {
  it('webllm.ts : toute référence à @mlc-ai/web-llm est un import type ou un import() dynamique', () => {
    const contenu = readFileSync(join(RACINE_AI, 'providers', 'webllm.ts'), 'utf-8')
    const lignes = contenu.split('\n').filter((l) => l.includes('@mlc-ai/web-llm'))
    expect(lignes.length).toBeGreaterThan(0)
    for (const ligne of lignes) {
      const estCommentaire = ligne.trim().startsWith('//') || ligne.trim().startsWith('*')
      const estImportType = /import\s+type\b/.test(ligne)
      const estImportDynamique = /\bimport\(\s*['"]@mlc-ai\/web-llm['"]\s*\)/.test(ligne)
      expect(
        estCommentaire || estImportType || estImportDynamique,
        `import statique interdit : ${ligne.trim()}`,
      ).toBe(true)
    }
  })

  it('aucun autre fichier de src/ n’importe @mlc-ai/web-llm (même en type)', () => {
    for (const fichier of fichiersTS(RACINE_SRC)) {
      if (fichier.endsWith(join('providers', 'webllm.ts'))) continue
      const contenu = readFileSync(fichier, 'utf-8')
      expect(contenu.includes('@mlc-ai/web-llm'), `référence web-llm dans ${fichier}`).toBe(false)
    }
  })

  it('src/ai n’importe jamais React ni le store (couche pure, intégration UI à part)', () => {
    for (const fichier of fichiersTS(RACINE_AI)) {
      const contenu = readFileSync(fichier, 'utf-8')
      expect(/from\s+['"]react['"]/.test(contenu), `import React dans ${fichier}`).toBe(false)
      expect(/from\s+['"].*\/store\//.test(contenu), `import store dans ${fichier}`).toBe(false)
    }
  })
})
