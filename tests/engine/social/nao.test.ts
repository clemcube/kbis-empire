// Tests NAO & climat social (P4) : bornes ordonnées et sensibles à l'inflation,
// prime modulée, résolution (accord franc / grève / zone probabiliste seedée),
// climat borné 0-100, déterminisme et pureté.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../../../src/engine/rng'
import {
  bornesNAO,
  resoudreNAO,
  evolutionClimatSocial,
  type BornesNAO,
} from '../../../src/engine/social/nao'

const NUM_RUNS = { numRuns: 100 }

function bornes(sur: Partial<BornesNAO> = {}): BornesNAO {
  return { augmentationMin: 0.02, augmentationMax: 0.04, primeMax: 800, ...sur }
}

describe('bornesNAO', () => {
  it('min = 60 % de l’inflation, max = inflation + 30 % de la croissance (climat serein)', () => {
    const b = bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 0.1, climatSocial: 70 })
    expect(b.augmentationMin).toBeCloseTo(0.012, 9)
    expect(b.augmentationMax).toBeCloseTo(0.02 + 0.03, 9)
  })

  it('climat dégradé (< 40) : les revendications montent de +1 point sur le max', () => {
    const serein = bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 0, climatSocial: 40 })
    const tendu = bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 0, climatSocial: 39 })
    expect(tendu.augmentationMax - serein.augmentationMax).toBeCloseTo(0.01, 9)
  })

  it('min ≤ max et les deux bornés [0, 0.08] pour toute conjoncture (même déflation)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -0.05, max: 0.2, noNaN: true }),
        fc.double({ min: -1, max: 2, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (inflation, croissance, climat) => {
          const b = bornesNAO({
            inflationAnnuelle: inflation,
            croissanceCAAnnuelle: croissance,
            climatSocial: climat,
          })
          expect(b.augmentationMin).toBeGreaterThanOrEqual(0)
          expect(b.augmentationMax).toBeLessThanOrEqual(0.08)
          expect(b.augmentationMin).toBeLessThanOrEqual(b.augmentationMax)
          expect(b.primeMax).toBeGreaterThanOrEqual(0)
        },
      ),
      NUM_RUNS,
    )
  })

  it('sensibles à l’inflation : plus d’inflation ⇒ bornes plus hautes (monotonie, plafond à part)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 0.06, noNaN: true }),
        fc.double({ min: 0, max: 0.06, noNaN: true }),
        (i1, i2) => {
          const [basse, haute] = i1 <= i2 ? [i1, i2] : [i2, i1]
          const bBasse = bornesNAO({ inflationAnnuelle: basse, croissanceCAAnnuelle: 0.05, climatSocial: 60 })
          const bHaute = bornesNAO({ inflationAnnuelle: haute, croissanceCAAnnuelle: 0.05, climatSocial: 60 })
          expect(bHaute.augmentationMin).toBeGreaterThanOrEqual(bBasse.augmentationMin)
          expect(bHaute.augmentationMax).toBeGreaterThanOrEqual(bBasse.augmentationMax)
        },
      ),
      NUM_RUNS,
    )
    const sans = bornesNAO({ inflationAnnuelle: 0, croissanceCAAnnuelle: 0, climatSocial: 60 })
    const avec = bornesNAO({ inflationAnnuelle: 0.03, croissanceCAAnnuelle: 0, climatSocial: 60 })
    expect(avec.augmentationMin).toBeGreaterThan(sans.augmentationMin)
    expect(avec.augmentationMax).toBeGreaterThan(sans.augmentationMax)
  })

  it('primeMax : 800 € de base, modulée par la croissance et bornée ±50 %', () => {
    expect(bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 0, climatSocial: 60 }).primeMax).toBe(800)
    expect(bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 0.2, climatSocial: 60 }).primeMax).toBe(960)
    expect(bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: 2, climatSocial: 60 }).primeMax).toBe(1200)
    expect(bornesNAO({ inflationAnnuelle: 0.02, croissanceCAAnnuelle: -0.9, climatSocial: 60 }).primeMax).toBe(400)
  })
})

describe('resoudreNAO', () => {
  it('proposition ≥ milieu de fourchette → accord franc, climat +5 à +10, zéro grève', () => {
    for (const seed of [1, 7, 42, 999]) {
      const r = resoudreNAO({
        proposition: { augmentation: 0.03, prime: 0 }, // milieu de [0.02, 0.04]
        bornes: bornes(),
        climatSocial: 50,
        rng: createRng(seed).fork('nao'),
      })
      expect(r.accepte).toBe(true)
      expect(r.greveJours).toBe(0)
      expect(r.nouveauClimat).toBeGreaterThanOrEqual(55)
      expect(r.nouveauClimat).toBeLessThanOrEqual(60)
    }
  })

  it('proposition indigente (sous le min) → grève 3 à 10 jours, climat −10 à −20', () => {
    for (const seed of [1, 7, 42, 999]) {
      const r = resoudreNAO({
        proposition: { augmentation: 0.005, prime: 0 },
        bornes: bornes(),
        climatSocial: 50,
        rng: createRng(seed).fork('nao'),
      })
      expect(r.accepte).toBe(false)
      expect(r.greveJours).toBeGreaterThanOrEqual(3)
      expect(r.greveJours).toBeLessThanOrEqual(10)
      expect(r.nouveauClimat).toBeGreaterThanOrEqual(30)
      expect(r.nouveauClimat).toBeLessThanOrEqual(40)
    }
  })

  it('zone intermédiaire : probabiliste seedé — les deux issues existent, et une meilleure position accepte plus souvent', () => {
    const frequenceAcceptation = (augmentation: number): number => {
      let acceptes = 0
      for (let seed = 0; seed < 300; seed++) {
        const r = resoudreNAO({
          proposition: { augmentation, prime: 0 },
          bornes: bornes(),
          climatSocial: 50,
          rng: createRng(seed).fork('nao'),
        })
        if (r.accepte) acceptes++
        expect(r.greveJours).toBe(0) // dans la fourchette : tension possible, jamais de grève
      }
      return acceptes / 300
    }
    const basse = frequenceAcceptation(0.021)
    const haute = frequenceAcceptation(0.029)
    expect(basse).toBeGreaterThan(0)
    expect(basse).toBeLessThan(1)
    expect(haute).toBeGreaterThan(basse)
  })

  it('la prime et le bon climat aident à faire signer une proposition moyenne-basse', () => {
    const frequence = (prime: number, climat: number): number => {
      let acceptes = 0
      for (let seed = 0; seed < 300; seed++) {
        const r = resoudreNAO({
          proposition: { augmentation: 0.024, prime },
          bornes: bornes(),
          climatSocial: climat,
          rng: createRng(seed).fork('nao'),
        })
        if (r.accepte) acceptes++
      }
      return acceptes / 300
    }
    expect(frequence(800, 50)).toBeGreaterThan(frequence(0, 50))
    expect(frequence(0, 90)).toBeGreaterThan(frequence(0, 10))
  })

  it('déterminisme : même seed ⇒ même issue ; climat toujours borné [0, 100] ; accepte ⇒ zéro grève', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        fc.double({ min: 0, max: 0.08, noNaN: true }),
        fc.double({ min: 0, max: 1500, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (seed, augmentation, prime, climat) => {
          const input = {
            proposition: { augmentation, prime },
            bornes: bornes(),
            climatSocial: climat,
          }
          const a = resoudreNAO({ ...input, rng: createRng(seed).fork('nao') })
          const b = resoudreNAO({ ...input, rng: createRng(seed).fork('nao') })
          expect(a).toEqual(b)
          expect(a.nouveauClimat).toBeGreaterThanOrEqual(0)
          expect(a.nouveauClimat).toBeLessThanOrEqual(100)
          if (a.accepte) expect(a.greveJours).toBe(0)
          else expect(a.greveJours === 0 || (a.greveJours >= 3 && a.greveJours <= 10)).toBe(true)
        },
      ),
      NUM_RUNS,
    )
  })

  it('pur : ne mute ni la proposition ni les bornes', () => {
    const input = {
      proposition: { augmentation: 0.025, prime: 400 },
      bornes: bornes(),
      climatSocial: 50,
    }
    const avant = structuredClone(input)
    resoudreNAO({ ...input, rng: createRng(11).fork('nao') })
    expect(input).toEqual(avant)
  })
})

describe('evolutionClimatSocial', () => {
  it('événements positifs et négatifs dans le bon sens, intensité multiplicatrice', () => {
    expect(evolutionClimatSocial({ climat: 50, evenements: [{ type: 'AUGMENTATION' }] })).toBeGreaterThan(50)
    expect(evolutionClimatSocial({ climat: 50, evenements: [{ type: 'PARTICIPATION_VERSEE' }] })).toBeGreaterThan(50)
    expect(evolutionClimatSocial({ climat: 50, evenements: [{ type: 'LICENCIEMENT' }] })).toBeLessThan(50)
    expect(evolutionClimatSocial({ climat: 50, evenements: [{ type: 'GREVE' }] })).toBeLessThan(50)
    const simple = evolutionClimatSocial({ climat: 50, evenements: [{ type: 'LICENCIEMENT', intensite: 1 }] })
    const double = evolutionClimatSocial({ climat: 50, evenements: [{ type: 'LICENCIEMENT', intensite: 2 }] })
    expect(double).toBeLessThan(simple)
    // Un impayé de salaires marque plus qu'un licenciement (design : la paie est sacrée).
    expect(evolutionClimatSocial({ climat: 50, evenements: [{ type: 'IMPAYE_SALAIRES' }] })).toBeLessThan(
      evolutionClimatSocial({ climat: 50, evenements: [{ type: 'LICENCIEMENT' }] }),
    )
  })

  it('borné [0, 100] : jamais sous 0 ni au-dessus de 100, même en rafale', () => {
    expect(
      evolutionClimatSocial({
        climat: 10,
        evenements: [{ type: 'IMPAYE_SALAIRES', intensite: 5 }, { type: 'GREVE', intensite: 5 }],
      }),
    ).toBe(0)
    expect(
      evolutionClimatSocial({
        climat: 95,
        evenements: [{ type: 'PARTICIPATION_VERSEE' }, { type: 'AUGMENTATION', intensite: 3 }],
      }),
    ).toBe(100)
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 150, noNaN: true }),
        fc.array(
          fc.record({
            type: fc.constantFrom(
              'AUGMENTATION' as const,
              'LICENCIEMENT' as const,
              'PARTICIPATION_VERSEE' as const,
              'IMPAYE_SALAIRES' as const,
              'GREVE' as const,
            ),
            intensite: fc.double({ min: 0, max: 10, noNaN: true }),
          }),
          { maxLength: 12 },
        ),
        (climat, evenements) => {
          const apres = evolutionClimatSocial({ climat, evenements })
          expect(apres).toBeGreaterThanOrEqual(0)
          expect(apres).toBeLessThanOrEqual(100)
        },
      ),
      NUM_RUNS,
    )
  })

  it('pur : ne mute pas la liste d’événements ; sans événement, climat simplement borné', () => {
    const evenements = [{ type: 'GREVE' as const, intensite: 2 }]
    const avant = structuredClone(evenements)
    evolutionClimatSocial({ climat: 60, evenements })
    expect(evenements).toEqual(avant)
    expect(evolutionClimatSocial({ climat: 60, evenements: [] })).toBe(60)
    expect(evolutionClimatSocial({ climat: 130, evenements: [] })).toBe(100)
  })
})
