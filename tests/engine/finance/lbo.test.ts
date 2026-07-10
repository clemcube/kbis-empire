// P5 — LBO : tableau d'amortissement (annuité constante, dette finale nulle), clamp du
// levier aux bornes GROWTH_2026, covenant aux bornes et EBITDA ≤ 0, bris → waiver/perte
// de contrôle.
import { describe, expect, it } from 'vitest'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { brisDeCovenant, structurerLBO, verifierCovenant } from '../../../src/engine/finance/lbo'
import { expectClose } from '../../helpers'

const CAS_T17 = { ebitdaCible: 2_000_000, levier: 4, tauxAnnuel: 0.05, dureeAnnees: 7 }

describe('structurerLBO', () => {
  it('tableau annuel : n lignes, dette finale ≈ 0 (±1 €), Σ principal = dette senior (±1 €)', () => {
    const r = structurerLBO(CAS_T17)
    expect(r.tableauAnnuel).toHaveLength(7)
    const derniere = r.tableauAnnuel[r.tableauAnnuel.length - 1]!
    expectClose(derniere.detteRestante, 0)
    const sommePrincipal = r.tableauAnnuel.reduce((somme, ligne) => somme + ligne.principal, 0)
    expectClose(sommePrincipal, r.detteSenior)
  })

  it('chaque ligne : intérêts = taux × dette restante précédente, intérêts + principal = annuité', () => {
    const r = structurerLBO(CAS_T17)
    let dettePrecedente = r.detteSenior
    for (const ligne of r.tableauAnnuel) {
      expectClose(ligne.interets, dettePrecedente * CAS_T17.tauxAnnuel, 1e-6)
      expectClose(ligne.interets + ligne.principal, r.annuiteAnnuelle, 1e-6)
      expectClose(dettePrecedente - ligne.principal, ligne.detteRestante, 1e-6)
      dettePrecedente = ligne.detteRestante
    }
    expect(r.tableauAnnuel[0]!.interets).toBe(400_000)
  })

  it('levier clampé aux bornes GROWTH_2026.lbo.levierEbitda (10 → borne haute, 1 → borne basse)', () => {
    const [levierMin, levierMax] = GROWTH_2026.lbo.levierEbitda
    const haut = structurerLBO({ ...CAS_T17, levier: 10 })
    const bas = structurerLBO({ ...CAS_T17, levier: 1 })
    expectClose(haut.detteSenior, CAS_T17.ebitdaCible * levierMax)
    expectClose(bas.detteSenior, CAS_T17.ebitdaCible * levierMin)
  })

  it('mensualité = annuité / 12 (APPROX décaissement mensuel)', () => {
    const r = structurerLBO(CAS_T17)
    expectClose(r.mensualite, r.annuiteAnnuelle / 12, 1e-9)
  })

  it('taux nul → amortissement linéaire (annuité = dette / durée, zéro intérêt)', () => {
    const r = structurerLBO({ ...CAS_T17, tauxAnnuel: 0 })
    expectClose(r.annuiteAnnuelle, r.detteSenior / CAS_T17.dureeAnnees, 1e-9)
    expect(r.tableauAnnuel.every((ligne) => ligne.interets === 0)).toBe(true)
    expectClose(r.tableauAnnuel[r.tableauAnnuel.length - 1]!.detteRestante, 0)
  })
})

describe('verifierCovenant', () => {
  const seuil = GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax

  it('exactement au seuil → respecté ; 1 € de dette au-dessus → bris', () => {
    const auSeuil = verifierCovenant({ detteNette: seuil * 2_000_000, ebitdaAnnuel: 2_000_000 })
    expect(auSeuil.respecte).toBe(true)
    expectClose(auSeuil.ratio, seuil, 1e-9)
    expect(auSeuil.seuil).toBe(seuil)
    expect(
      verifierCovenant({ detteNette: seuil * 2_000_000 + 1, ebitdaAnnuel: 2_000_000 }).respecte,
    ).toBe(false)
  })

  it('EBITDA nul ou négatif : bris certain si dette positive, respecté en trésorerie nette', () => {
    const enPerte = verifierCovenant({ detteNette: 1_000_000, ebitdaAnnuel: 0 })
    expect(enPerte.ratio).toBe(Number.POSITIVE_INFINITY)
    expect(enPerte.respecte).toBe(false)
    const cashNet = verifierCovenant({ detteNette: -500_000, ebitdaAnnuel: -100_000 })
    expect(cashNet.ratio).toBe(0)
    expect(cashNet.respecte).toBe(true)
  })

  it('dette nette ≤ 0 → ratio 0 même à EBITDA positif (convention alignée sur ratioDetteNetteEbitda)', () => {
    const tresorerieNette = verifierCovenant({ detteNette: -500_000, ebitdaAnnuel: 300_000 })
    expect(tresorerieNette.ratio).toBe(0)
    expect(tresorerieNette.respecte).toBe(true)
    expect(verifierCovenant({ detteNette: 0, ebitdaAnnuel: 300_000 }).ratio).toBe(0)
  })
})

describe('brisDeCovenant', () => {
  const seuil = GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax

  it('ratio au-delà du seuil → exactement 2 options : WAIVER payant et PERTE_CONTROLE', () => {
    const r = brisDeCovenant({ ratio: seuil + 0.2, seuil })
    expect(r.options).toHaveLength(2)
    const waiver = r.options.find((o) => o.type === 'WAIVER')
    expect(waiver).toBeDefined()
    if (waiver?.type === 'WAIVER') {
      expect(waiver.coutPct).toBeGreaterThanOrEqual(0.005)
      expect(waiver.coutPct).toBeLessThanOrEqual(0.01)
    }
    expect(r.options.some((o) => o.type === 'PERTE_CONTROLE')).toBe(true)
  })

  it('ratio dans les clous → aucune option ; coût du waiver croissant avec la gravité, plafonné à 1 %', () => {
    expect(brisDeCovenant({ ratio: seuil, seuil }).options).toHaveLength(0)
    const leger = brisDeCovenant({ ratio: seuil + 0.2, seuil }).options[0]
    const grave = brisDeCovenant({ ratio: seuil + 1, seuil }).options[0]
    const extreme = brisDeCovenant({ ratio: seuil * 3, seuil }).options[0]
    if (leger?.type === 'WAIVER' && grave?.type === 'WAIVER' && extreme?.type === 'WAIVER') {
      expect(leger.coutPct).toBeLessThan(grave.coutPct)
      expect(extreme.coutPct).toBe(0.01)
    } else {
      expect.unreachable('la première option d’un bris doit être le WAIVER')
    }
  })
})
