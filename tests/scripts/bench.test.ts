// P6 — fumée du bench R9 (scripts/bench.ts) : le montage de l'empire acte V est valide
// (8 filiales étrangères, cotée, acte V — lancerBench jette sinon) et la mesure couvre bien
// les 60 tours sans game over. La PORTE de temps (< 200 ms/tour médian) vit dans le job CI
// `bench` (npm run bench) — un runner de tests n'est pas un banc de mesure, on ne borne ici
// aucune durée. L'import met aussi scripts/bench.ts sous `tsc --noEmit` (comme simulate.ts).

import { describe, expect, it } from 'vitest'
import { BENCH_DESIGN, lancerBench } from '../../scripts/bench'

describe('scripts/bench.ts — bench R9 acte V', () => {
  it('monte l’empire acte V et mesure les 60 tours sans game over', () => {
    const resultat = lancerBench()
    expect(resultat.tours).toBe(BENCH_DESIGN.toursMesures)
    expect(resultat.seuilMs).toBe(BENCH_DESIGN.seuilMedianeMs)
    expect(Number.isFinite(resultat.medianeMs)).toBe(true)
    expect(resultat.medianeMs).toBeGreaterThan(0)
    expect(resultat.p95Ms).toBeGreaterThanOrEqual(resultat.medianeMs)
    expect(resultat.maxMs).toBeGreaterThanOrEqual(resultat.p95Ms)
  })
})
