import { expect } from 'vitest'

/** Tolérance annexe B : ±1 € sauf mention contraire. */
export function expectClose(actual: number, expected: number, tolerance = 1): void {
  expect(
    Math.abs(actual - expected),
    `attendu ${expected} ±${tolerance}, obtenu ${actual}`,
  ).toBeLessThanOrEqual(tolerance)
}
