// Tests de propriétés (fast-check) sur le moteur fiscal/social — invariants indépendants des golden tests.
import { describe, it } from 'vitest'
import fc from 'fast-check'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import type { MicroCategorie, CategorieFranchiseTVA } from '../../src/engine/types'
import { calcMicroSocial } from '../../src/engine/fiscal/microSocial'
import { calcIS } from '../../src/engine/fiscal/is'
import { irBareme } from '../../src/engine/fiscal/ir'
import { dividendesSARLGerantMajoritaire } from '../../src/engine/fiscal/dividends'
import { evalFranchiseTVA } from '../../src/engine/fiscal/vat'
import { coutEmployeur, tauxPatronal } from '../../src/engine/fiscal/salaryCost'
import { cotisationsTNS } from '../../src/engine/fiscal/tnsContribs'
import { penalitesRetard } from '../../src/engine/finance/receivables'

const NUM_RUNS = { numRuns: 200 }

function procheRelatif(a: number, b: number, tol = 1e-6): boolean {
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
}

const arbCA = fc.double({ min: 0, max: 5_000_000, noNaN: true })
const arbCategorieMicro = fc.constantFrom<MicroCategorie>(
  'VENTES',
  'SERVICES_BIC',
  'BNC_SSI',
  'BNC_CIPAV',
  'MEUBLE_TOURISME_NC',
)
const arbCategorieTVA = fc.constantFrom<CategorieFranchiseTVA>('VENTES', 'SERVICES')

describe('propriétés — micro-social', () => {
  it('cotisations proportionnelles au CA : calcMicroSocial(2×ca) ≈ 2 × calcMicroSocial(ca)', () => {
    fc.assert(
      fc.property(arbCategorieMicro, arbCA, fc.boolean(), (categorie, ca, acre) => {
        const simple = calcMicroSocial({ categorie, ca, acre })
        const double = calcMicroSocial({ categorie, ca: 2 * ca, acre })
        return procheRelatif(double.cotisations, 2 * simple.cotisations)
      }),
      NUM_RUNS,
    )
  })

  it('0 ≤ revenuImposable ≤ ca', () => {
    fc.assert(
      fc.property(arbCategorieMicro, arbCA, (categorie, ca) => {
        const { revenuImposable } = calcMicroSocial({ categorie, ca })
        return revenuImposable >= 0 && revenuImposable <= ca
      }),
      NUM_RUNS,
    )
  })
})

describe('propriétés — IS', () => {
  const arbBenefice = fc.double({ min: 0, max: 5_000_000, noNaN: true })

  it('croissant en bénéfice', () => {
    fc.assert(
      fc.property(
        arbBenefice,
        fc.double({ min: 0, max: 1_000_000, noNaN: true }),
        fc.boolean(),
        (benefice, delta, pmeEligible) => {
          const bas = calcIS({ benefice, pmeEligible }).impot
          const haut = calcIS({ benefice: benefice + delta, pmeEligible }).impot
          return haut >= bas - 1e-6
        },
      ),
      NUM_RUNS,
    )
  })

  it('continu au plafond du taux réduit : pas de falaise > 1 €', () => {
    const plafond = LEGAL_FR_2026.is.plafondTauxReduit
    fc.assert(
      fc.property(fc.double({ min: 1e-6, max: 1, noNaN: true }), (delta) => {
        const dessous = calcIS({ benefice: plafond - delta, pmeEligible: true }).impot
        const dessus = calcIS({ benefice: plafond + delta, pmeEligible: true }).impot
        return Math.abs(dessus - dessous) <= 1
      }),
      NUM_RUNS,
    )
  })

  it('impot ≤ benefice × taux normal pour bénéfice ≥ 0', () => {
    fc.assert(
      fc.property(arbBenefice, fc.boolean(), (benefice, pmeEligible) => {
        const { impot } = calcIS({ benefice, pmeEligible })
        return impot <= benefice * LEGAL_FR_2026.is.tauxNormal + 1e-9
      }),
      NUM_RUNS,
    )
  })
})

describe('propriétés — IR', () => {
  const arbRevenu = fc.double({ min: 0, max: 2_000_000, noNaN: true })
  const arbParts = fc.constantFrom(1, 1.5, 2, 2.5, 3, 4)

  it('croissant en revenu', () => {
    fc.assert(
      fc.property(
        arbRevenu,
        fc.double({ min: 0, max: 200_000, noNaN: true }),
        arbParts,
        (revenu, delta, parts) => {
          const bas = irBareme({ revenuImposable: revenu, parts }).impot
          const haut = irBareme({ revenuImposable: revenu + delta, parts }).impot
          return haut >= bas - 1e-6
        },
      ),
      NUM_RUNS,
    )
  })

  it('impot(parts=2) ≤ impot(parts=1) pour un même revenu', () => {
    fc.assert(
      fc.property(arbRevenu, (revenu) => {
        const couple = irBareme({ revenuImposable: revenu, parts: 2 }).impot
        const seul = irBareme({ revenuImposable: revenu, parts: 1 }).impot
        return couple <= seul + 1e-6
      }),
      NUM_RUNS,
    )
  })

  it('impot < revenu pour revenu > 0', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1e-3, max: 2_000_000, noNaN: true }),
        arbParts,
        (revenu, parts) => irBareme({ revenuImposable: revenu, parts }).impot < revenu,
      ),
      NUM_RUNS,
    )
  })
})

describe('propriétés — dividendes gérant majoritaire SARL', () => {
  const arbMontant = fc.double({ min: 0, max: 5_000_000, noNaN: true })

  it('fractionTNS + fractionPFU ≈ dividende et fractionPFU ≤ seuil', () => {
    fc.assert(
      fc.property(
        arbMontant,
        arbMontant,
        arbMontant,
        arbMontant,
        (capital, primes, ccaMoyen, dividende) => {
          const r = dividendesSARLGerantMajoritaire({ capital, primes, ccaMoyen, dividende })
          return (
            procheRelatif(r.fractionTNS + r.fractionPFU, dividende) &&
            r.fractionPFU <= r.seuil + 1e-9 &&
            r.fractionTNS >= 0 &&
            r.fractionPFU >= 0
          )
        },
      ),
      NUM_RUNS,
    )
  })
})

describe('propriétés — pénalités de retard', () => {
  const arbMontant = fc.double({ min: 0.01, max: 5_000_000, noNaN: true })
  const arbJours = fc.integer({ min: 0, max: 365 })
  const arbDelta = fc.integer({ min: 1, max: 365 })

  it('affine en jours : pente constante', () => {
    fc.assert(
      fc.property(arbMontant, arbJours, arbDelta, arbDelta, (montant, j0, d1, d2) => {
        const t0 = penalitesRetard({ montant, joursRetard: j0 }).total
        const t1 = penalitesRetard({ montant, joursRetard: j0 + d1 }).total
        const t2 = penalitesRetard({ montant, joursRetard: j0 + d1 + d2 }).total
        const pente1 = (t1 - t0) / d1
        const pente2 = (t2 - t1) / d2
        return procheRelatif(pente1, pente2)
      }),
      NUM_RUNS,
    )
  })

  it('total ≥ indemnité forfaitaire', () => {
    fc.assert(
      fc.property(arbMontant, arbJours, (montant, joursRetard) => {
        const r = penalitesRetard({ montant, joursRetard })
        return r.total >= r.indemniteForfaitaire
      }),
      NUM_RUNS,
    )
  })
})

describe('propriétés — franchise en base de TVA', () => {
  it('caN1 ≤ base ET caCumuleCourant ≤ base ET pas de franchissement majoré ⇒ enFranchise', () => {
    fc.assert(
      fc.property(
        arbCategorieTVA,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (categorie, uN1, uCourant) => {
          const base = LEGAL_FR_2026.tva.franchise[categorie].base
          const resultat = evalFranchiseTVA({
            categorie,
            caN1: uN1 * base,
            caCumuleCourant: uCourant * base,
          })
          return resultat.enFranchise === true
        },
      ),
      NUM_RUNS,
    )
  })
})

describe('propriétés — coût salarié', () => {
  const arbBrut = fc.double({ min: 0, max: 50_000, noNaN: true })

  it('coutTotal ≥ brut ≥ net', () => {
    fc.assert(
      fc.property(arbBrut, fc.integer({ min: 1, max: 500 }), (brutMensuel, effectif) => {
        const r = coutEmployeur({ brutMensuel, effectif })
        return r.coutTotal >= r.brut - 1e-9 && r.brut >= r.net - 1e-9
      }),
      NUM_RUNS,
    )
  })

  it('tauxPatronal croissant en brut (brut vs brut + 100)', () => {
    fc.assert(
      fc.property(arbBrut, (brut) => tauxPatronal(brut + 100) >= tauxPatronal(brut) - 1e-12),
      NUM_RUNS,
    )
  })
})

describe('propriétés — cotisations TNS', () => {
  it('total ≥ 0', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 5_000_000, noNaN: true }), (revenuNet) => {
        return cotisationsTNS({ revenuNet }).total >= 0
      }),
      NUM_RUNS,
    )
  })

  it('taux effectif ∈ [0.38, 0.50] pour revenuNet ∈ [30 000, 80 000]', () => {
    fc.assert(
      fc.property(fc.double({ min: 30_000, max: 80_000, noNaN: true }), (revenuNet) => {
        const ratio = cotisationsTNS({ revenuNet }).total / revenuNet
        return ratio >= 0.38 && ratio <= 0.5
      }),
      NUM_RUNS,
    )
  })
})
