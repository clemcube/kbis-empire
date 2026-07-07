// Tests unitaires A1 — micro-social. Cas dérivés de LEGAL_FR_2026 (R1 : aucun littéral légal).
import { describe, it, expect } from 'vitest'
import {
  calcMicroSocial,
  eligibleVersementLiberatoire,
  penaliteDeclarationManquante,
} from '../../../src/engine/fiscal/microSocial'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { MicroCategorie, ProfilConsulaire } from '../../../src/engine/types'
import { expectClose } from '../../helpers'

const { micro } = LEGAL_FR_2026

const CATEGORIES: MicroCategorie[] = ['VENTES', 'SERVICES_BIC', 'BNC_SSI', 'BNC_CIPAV', 'MEUBLE_TOURISME_NC']

const PROFIL_ATTENDU: Record<MicroCategorie, ProfilConsulaire> = {
  VENTES: 'COMMERCANT',
  MEUBLE_TOURISME_NC: 'COMMERCANT',
  SERVICES_BIC: 'ARTISAN',
  BNC_SSI: 'LIBERAL',
  BNC_CIPAV: 'LIBERAL',
}

describe('calcMicroSocial — chaque catégorie (ca = 20 000)', () => {
  const ca = 20_000
  for (const categorie of CATEGORIES) {
    it(`${categorie} : cotisations, CFP, taxes consulaires et revenu imposable dérivés des données`, () => {
      const r = calcMicroSocial({ categorie, ca })
      expectClose(r.cotisations, ca * micro.cotisations[categorie])
      const profil = PROFIL_ATTENDU[categorie]
      expectClose(r.cfp, ca * micro.cfp[profil])
      const taxesAttendues =
        profil === 'LIBERAL'
          ? 0
          : profil === 'COMMERCANT'
            ? ca * micro.taxesConsulaires.COMMERCANT
            : ca * (categorie === 'VENTES' ? micro.taxesConsulaires.ARTISAN_VENTES : micro.taxesConsulaires.ARTISAN_SERVICES)
      expectClose(r.taxesConsulaires, taxesAttendues)
      expectClose(r.revenuImposable, ca - Math.max(ca * micro.abattementIR[categorie], micro.abattementMinimum))
      expect(r.versementLiberatoire).toBe(0)
      expectClose(r.totalPrelevements, r.cotisations + r.cfp + r.taxesConsulaires)
      expect(r.depassementPlafond).toBe(ca > micro.plafondsCA[categorie])
    })
  }
})

describe('calcMicroSocial — ACRE sur chaque catégorie (ca = 20 000)', () => {
  const ca = 20_000
  for (const categorie of CATEGORIES) {
    it(`${categorie} : taux ACRE appliqué, CFP et taxes consulaires inchangées`, () => {
      const avecAcre = calcMicroSocial({ categorie, ca, acre: true })
      const sansAcre = calcMicroSocial({ categorie, ca })
      expectClose(avecAcre.cotisations, ca * micro.cotisationsAcre[categorie])
      expect(avecAcre.cotisations).toBeLessThan(sansAcre.cotisations)
      expect(avecAcre.cfp).toBe(sansAcre.cfp)
      expect(avecAcre.taxesConsulaires).toBe(sansAcre.taxesConsulaires)
    })
  }
})

describe('calcMicroSocial — abattement minimum', () => {
  it('petit CA (400) : abattement plancher appliqué, revenu imposable = ca − minimum', () => {
    const ca = 400
    const r = calcMicroSocial({ categorie: 'BNC_SSI', ca })
    expect(ca * micro.abattementIR.BNC_SSI).toBeLessThan(micro.abattementMinimum)
    expectClose(r.revenuImposable, ca - micro.abattementMinimum)
  })

  it("CA inférieur au minimum d'abattement : revenu imposable plancher à 0, jamais négatif", () => {
    const ca = micro.abattementMinimum / 2
    const r = calcMicroSocial({ categorie: 'SERVICES_BIC', ca })
    expect(r.revenuImposable).toBe(0)
  })
})

describe('calcMicroSocial — CA nul', () => {
  it('tout est à zéro, pas de dépassement', () => {
    const r = calcMicroSocial({ categorie: 'VENTES', ca: 0, versementLiberatoire: true })
    expect(r.cotisations).toBe(0)
    expect(r.cfp).toBe(0)
    expect(r.taxesConsulaires).toBe(0)
    expect(r.versementLiberatoire).toBe(0)
    expect(r.totalPrelevements).toBe(0)
    expect(r.revenuImposable).toBe(0)
    expect(r.depassementPlafond).toBe(false)
  })
})

describe('calcMicroSocial — versement libératoire', () => {
  it('opté : ca × taux de la catégorie, ajouté au total', () => {
    const ca = 40_000
    const r = calcMicroSocial({ categorie: 'SERVICES_BIC', ca, versementLiberatoire: true })
    expectClose(r.versementLiberatoire, ca * micro.versementLiberatoire.taux.SERVICES_BIC)
    expectClose(r.totalPrelevements, r.cotisations + r.cfp + r.taxesConsulaires + r.versementLiberatoire)
  })

  it('non opté : 0', () => {
    const r = calcMicroSocial({ categorie: 'SERVICES_BIC', ca: 40_000 })
    expect(r.versementLiberatoire).toBe(0)
  })
})

describe('calcMicroSocial — dépassement de plafond', () => {
  it('VENTES : au plafond exact → false ; au-delà → true', () => {
    const plafond = micro.plafondsCA.VENTES
    expect(calcMicroSocial({ categorie: 'VENTES', ca: plafond }).depassementPlafond).toBe(false)
    expect(calcMicroSocial({ categorie: 'VENTES', ca: plafond + 1 }).depassementPlafond).toBe(true)
  })

  it('MEUBLE_TOURISME_NC : au-delà du plafond → true', () => {
    const plafond = micro.plafondsCA.MEUBLE_TOURISME_NC
    expect(calcMicroSocial({ categorie: 'MEUBLE_TOURISME_NC', ca: plafond + 1 }).depassementPlafond).toBe(true)
  })
})

describe('calcMicroSocial — profil consulaire explicite', () => {
  it('ARTISAN + VENTES → taux ARTISAN_VENTES', () => {
    const ca = 10_000
    const r = calcMicroSocial({ categorie: 'VENTES', ca, profilConsulaire: 'ARTISAN' })
    expectClose(r.taxesConsulaires, ca * micro.taxesConsulaires.ARTISAN_VENTES)
    expectClose(r.cfp, ca * micro.cfp.ARTISAN)
  })

  it('LIBERAL forcé → taxes consulaires nulles', () => {
    const r = calcMicroSocial({ categorie: 'SERVICES_BIC', ca: 10_000, profilConsulaire: 'LIBERAL' })
    expect(r.taxesConsulaires).toBe(0)
  })
})

describe('eligibleVersementLiberatoire', () => {
  it('au seuil → true ; juste au-dessus → false', () => {
    const seuil = micro.versementLiberatoire.seuilRFRParPart
    expect(eligibleVersementLiberatoire(seuil)).toBe(true)
    expect(eligibleVersementLiberatoire(seuil + 1)).toBe(false)
    expect(eligibleVersementLiberatoire(0)).toBe(true)
  })
})

describe('penaliteDeclarationManquante', () => {
  it('≈ 60 € (pct PMSS × PMSS)', () => {
    expectClose(penaliteDeclarationManquante(), 60)
    expect(penaliteDeclarationManquante()).toBe(
      micro.penaliteDeclarationManquantePctPMSS * LEGAL_FR_2026.salaries.pass.mensuel,
    )
  })
})
