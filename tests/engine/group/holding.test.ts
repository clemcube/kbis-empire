import { describe, expect, it } from 'vitest'
import {
  creerHolding,
  verifierReport150OBTer,
  pacteDutreil,
  managementFees,
} from '../../../src/engine/group/holding'
import { expectClose } from '../../helpers'

describe('apport-cession 150-0 B ter — création de la holding', () => {
  it('apport de titres valorisés 2 M€ → PV en report 2 M€ (prix de revient supposé nul)', () => {
    expectClose(creerHolding({ valorisationTitresApportes: 2_000_000 }).plusValueEnReport, 2_000_000)
  })

  it('valorisation négative → report nul (clamp)', () => {
    expect(creerHolding({ valorisationTitresApportes: -1 }).plusValueEnReport).toBe(0)
  })
})

describe('apport-cession 150-0 B ter — maintien du report (4 chemins)', () => {
  const base = { plusValueEnReport: 2_000_000, moisDepuisApport: 40 }

  it('chemin 1 — pas de cession : report maintenu, rien d’imposable', () => {
    const r = verifierReport150OBTer({
      ...base,
      cessionTitresApportesMois: null,
      reinvestissementPct: 0,
      moisDepuisCession: 0,
    })
    expect(r).toEqual({ reportMaintenu: true, plusValueImposable: 0 })
  })

  it('chemin 2 — cession à M+12 réinvestie à 60 % : report maintenu', () => {
    const r = verifierReport150OBTer({
      ...base,
      cessionTitresApportesMois: 12,
      reinvestissementPct: 0.6,
      moisDepuisCession: 24,
    })
    expect(r).toEqual({ reportMaintenu: true, plusValueImposable: 0 })
  })

  it('chemin 3 — cession à M+12 réinvestie à 50 % après le délai de 2 ans : déchéance, PV imposable', () => {
    const r = verifierReport150OBTer({
      ...base,
      cessionTitresApportesMois: 12,
      reinvestissementPct: 0.5,
      moisDepuisCession: 24,
    })
    expect(r.reportMaintenu).toBe(false)
    expectClose(r.plusValueImposable, 2_000_000)
  })

  it('chemin 4 — cession à M+36 (≥ 3 ans) : report maintenu sans condition de réinvestissement', () => {
    const r = verifierReport150OBTer({
      ...base,
      cessionTitresApportesMois: 36,
      reinvestissementPct: 0,
      moisDepuisCession: 30,
    })
    expect(r).toEqual({ reportMaintenu: true, plusValueImposable: 0 })
  })

  it('délai de réinvestissement encore ouvert (M+12 après cession, 50 %) : report provisoirement maintenu', () => {
    const r = verifierReport150OBTer({
      ...base,
      cessionTitresApportesMois: 12,
      reinvestissementPct: 0.5,
      moisDepuisCession: 12,
    })
    expect(r).toEqual({ reportMaintenu: true, plusValueImposable: 0 })
  })
})

describe('pacte Dutreil — abattement 75 %', () => {
  it('transmission de 1 M€ → abattement 750 000, base imposable 250 000', () => {
    const r = pacteDutreil({ valeurTransmise: 1_000_000 })
    expectClose(r.abattement, 750_000)
    expectClose(r.baseImposable, 250_000)
  })

  it('valeur négative → tout à zéro (clamp)', () => {
    expect(pacteDutreil({ valeurTransmise: -100 })).toEqual({ abattement: 0, baseImposable: 0 })
  })
})

describe('management fees — acte anormal de gestion', () => {
  const conformes = {
    montantAnnuel: 120_000,
    conventionEcrite: true,
    prestationsReelles: true,
    prixMarcheEstime: 100_000,
  }

  it('convention + prestations réelles + prix ≤ 1,5× marché : déductibles, risque résiduel faible', () => {
    const r = managementFees(conformes)
    expect(r.deductibles).toBe(true)
    expect(r.risqueRedressement).toBeLessThan(0.2)
    expect(r.risqueRedressement).toBeGreaterThan(0)
  })

  it('exactement 1,5× le prix de marché : encore déductibles (seuil strict)', () => {
    expect(managementFees({ ...conformes, montantAnnuel: 150_000 }).deductibles).toBe(true)
  })

  it('cause 1 — pas de convention écrite : non déductibles, risque élevé', () => {
    const r = managementFees({ ...conformes, conventionEcrite: false })
    expect(r.deductibles).toBe(false)
    expect(r.risqueRedressement).toBeGreaterThanOrEqual(0.5)
  })

  it('cause 2 — prestations fictives : non déductibles, risque maximal des trois causes', () => {
    const fictives = managementFees({ ...conformes, prestationsReelles: false })
    expect(fictives.deductibles).toBe(false)
    const sansConvention = managementFees({ ...conformes, conventionEcrite: false })
    const surfacturees = managementFees({ ...conformes, montantAnnuel: 200_000 })
    expect(fictives.risqueRedressement).toBeGreaterThan(sansConvention.risqueRedressement)
    expect(fictives.risqueRedressement).toBeGreaterThan(surfacturees.risqueRedressement)
    expect(fictives.risqueRedressement).toBeLessThanOrEqual(1)
  })

  it('cause 3 — fees > 1,5× prix de marché : non déductibles, risque élevé', () => {
    const r = managementFees({ ...conformes, montantAnnuel: 150_001 })
    expect(r.deductibles).toBe(false)
    expect(r.risqueRedressement).toBeGreaterThanOrEqual(0.5)
  })

  it('cumul des trois causes : risque borné à 1', () => {
    const r = managementFees({
      montantAnnuel: 500_000,
      conventionEcrite: false,
      prestationsReelles: false,
      prixMarcheEstime: 100_000,
    })
    expect(r.deductibles).toBe(false)
    expect(r.risqueRedressement).toBeGreaterThanOrEqual(0.9)
    expect(r.risqueRedressement).toBeLessThanOrEqual(1)
  })

  it('pureté : ne mute pas son entrée (gelée)', () => {
    const input = Object.freeze({ ...conformes })
    expect(() => managementFees(input)).not.toThrow()
  })
})
