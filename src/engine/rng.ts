// RNG seedé déterministe (règle R6 : même seed ⇒ même empire).
// mulberry32 pour la génération, xmur3 pour hacher les graines/labels de fork.
// Interdiction absolue de Math.random() et Date.now() dans le moteur.

export interface Rng {
  /** Uniforme dans [0, 1). */
  next(): number
  /** Entier uniforme dans [min, max] inclus. */
  int(min: number, max: number): number
  /** Uniforme dans [min, max). */
  range(min: number, max: number): number
  /** Élément uniforme d'un tableau non vide. */
  pick<T>(items: readonly T[]): T
  /** Nouveau flux indépendant et déterministe, dérivé de (seed, label). */
  fork(label: string): Rng
  readonly seed: number
}

function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return h >>> 0
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createRng(seed: number | string): Rng {
  const numericSeed = typeof seed === 'number' ? seed >>> 0 : xmur3(seed)()
  const gen = mulberry32(numericSeed)
  return {
    seed: numericSeed,
    next: gen,
    int(min, max) {
      return min + Math.floor(gen() * (max - min + 1))
    },
    range(min, max) {
      return min + gen() * (max - min)
    },
    pick(items) {
      if (items.length === 0) throw new Error('rng.pick : tableau vide')
      return items[Math.floor(gen() * items.length)]!
    },
    fork(label) {
      return createRng(xmur3(`${numericSeed}:${label}`)())
    },
  }
}
