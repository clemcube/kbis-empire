// Simulateur de statut — vérification au € près par RECALCUL CROISÉ avec les modules P1
// (mêmes fonctions, tolérance ±1 €). Aucun littéral légal : tout dérive de LEGAL_FR_2026.
import { describe, it, expect } from 'vitest'
import {
  simulerStatuts,
  meilleurStatut,
  type ResultatStatut,
  type ScenarioSimulation,
  type StatutSimule,
} from '../../../src/engine/legal/statusSimulator'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { calcMicroSocial } from '../../../src/engine/fiscal/microSocial'
import { cotisationsTNS } from '../../../src/engine/fiscal/tnsContribs'
import { irBareme } from '../../../src/engine/fiscal/ir'
import { calcIS } from '../../../src/engine/fiscal/is'
import { dividendesPFU, dividendesSARLGerantMajoritaire } from '../../../src/engine/fiscal/dividends'
import { acreFacteurExoneration } from '../../../src/engine/social/acre'
import { expectClose } from '../../helpers'

function ligne(resultats: ResultatStatut[], statut: StatutSimule): ResultatStatut {
  const trouve = resultats.find((r) => r.statut === statut)
  if (trouve === undefined) throw new Error(`ligne ${statut} absente du comparatif`)
  return trouve
}

// Scénario de référence : le freelance BNC à 50 k€ de l'annexe B (T1), 5 k€ de charges réelles.
const base: ScenarioSimulation = {
  caAnnuel: 50_000,
  chargesAnnuelles: 5_000,
  categorieMicro: 'BNC_SSI',
  parts: 1,
  are: false,
  acre: false,
}

describe('simulerStatuts — structure du comparatif', () => {
  it('renvoie les six statuts, dans l’ordre micro → société', () => {
    const statuts = simulerStatuts(base).map((r) => r.statut)
    expect(statuts).toEqual(['MICRO', 'MICRO_VL', 'EI_REEL', 'EURL_IR', 'EURL_IS', 'SASU'])
  })

  it('tauxPrelevementGlobal = 1 − net / max(CA − charges, 1) sur chaque ligne', () => {
    for (const r of simulerStatuts(base)) {
      const attendu = 1 - r.netEnPoche / Math.max(base.caAnnuel - base.chargesAnnuelles, 1)
      expect(r.tauxPrelevementGlobal).toBeCloseTo(attendu, 6)
    }
  })
})

describe('MICRO — recalcul croisé avec calcMicroSocial et irBareme (scénario T1)', () => {
  it('cotisations, IR au barème et net en poche au € près', () => {
    const r = ligne(simulerStatuts(base), 'MICRO')
    const micro = calcMicroSocial({ categorie: base.categorieMicro, ca: base.caAnnuel })
    const ir = irBareme({ revenuImposable: micro.revenuImposable, parts: base.parts })
    expect(r.eligible).toBe(true)
    expectClose(r.cotisationsSociales, micro.cotisations)
    expectClose(r.impotRevenu, ir.impot)
    expectClose(
      r.netEnPoche,
      base.caAnnuel -
        base.chargesAnnuelles -
        micro.cotisations -
        micro.cfp -
        micro.taxesConsulaires -
        ir.impot,
    )
    expect(r.impotSocietes).toBe(0)
    expect(r.prelevementsDividendes).toBe(0)
  })

  it('ACRE : cotisations au taux réduit de calcMicroSocial', () => {
    const r = ligne(simulerStatuts({ ...base, acre: true }), 'MICRO')
    const attendu = calcMicroSocial({ categorie: base.categorieMicro, ca: base.caAnnuel, acre: true })
    expectClose(r.cotisationsSociales, attendu.cotisations)
    expect(r.cotisationsSociales).toBeLessThan(
      calcMicroSocial({ categorie: base.categorieMicro, ca: base.caAnnuel }).cotisations,
    )
  })

  it('inéligible au-delà du plafond de la catégorie (motif renseigné, VL fermé aussi)', () => {
    const plafond = LEGAL_FR_2026.micro.plafondsCA[base.categorieMicro]
    const resultats = simulerStatuts({ ...base, caAnnuel: plafond + 10_000 })
    const micro = ligne(resultats, 'MICRO')
    expect(micro.eligible).toBe(false)
    expect(micro.motifIneligibilite).toMatch(/plafond/i)
    expect(ligne(resultats, 'MICRO_VL').eligible).toBe(false)
  })

  it('charges réelles > abattement forfaitaire → alerte pédagogique « non déductibles »', () => {
    const scenario = { ...base, chargesAnnuelles: 30_000 }
    const abattement =
      scenario.caAnnuel -
      calcMicroSocial({ categorie: scenario.categorieMicro, ca: scenario.caAnnuel }).revenuImposable
    expect(scenario.chargesAnnuelles).toBeGreaterThan(abattement)
    const r = ligne(simulerStatuts(scenario), 'MICRO')
    expect(r.alertes.some((a) => /abattement/.test(a) && /impos/i.test(a))).toBe(true)
  })

  it('CA ≥ 90 % du plafond → alerte d’approche du plafond', () => {
    const plafond = LEGAL_FR_2026.micro.plafondsCA[base.categorieMicro]
    const scenario = { ...base, caAnnuel: Math.round(plafond * 0.95), chargesAnnuelles: 1_000 }
    const r = ligne(simulerStatuts(scenario), 'MICRO')
    expect(r.eligible).toBe(true)
    expect(r.alertes.some((a) => /plafond/.test(a))).toBe(true)
  })

  it('CA au-delà du seuil de franchise en base → alerte TVA sur toutes les lignes', () => {
    expect(base.caAnnuel).toBeGreaterThan(LEGAL_FR_2026.tva.franchise.SERVICES.base)
    for (const r of simulerStatuts(base)) {
      expect(r.alertes.some((a) => /TVA/.test(a) && /franchise/.test(a))).toBe(true)
    }
  })

  it('ARE + ACRE → alerte sur l’arbitrage ARCE / maintien mensuel', () => {
    const r = ligne(simulerStatuts({ ...base, are: true, acre: true }), 'MICRO')
    expect(r.alertes.some((a) => /ARCE/.test(a))).toBe(true)
    expect(r.compatibiliteARE).toBe('PARTIEL')
  })
})

describe('MICRO_VL — versement libératoire contre barème', () => {
  it('avec 2 parts (RFR/part sous le seuil) : impôt = versement libératoire de calcMicroSocial', () => {
    const scenario = { ...base, parts: 2 }
    const micro = calcMicroSocial({ categorie: scenario.categorieMicro, ca: scenario.caAnnuel })
    expect(micro.revenuImposable / scenario.parts).toBeLessThanOrEqual(
      LEGAL_FR_2026.micro.versementLiberatoire.seuilRFRParPart,
    )
    const resultats = simulerStatuts(scenario)
    const vl = ligne(resultats, 'MICRO_VL')
    const attenduVL = calcMicroSocial({
      categorie: scenario.categorieMicro,
      ca: scenario.caAnnuel,
      versementLiberatoire: true,
    })
    expect(vl.eligible).toBe(true)
    expectClose(vl.impotRevenu, attenduVL.versementLiberatoire)
    // L'écart de net entre MICRO et MICRO_VL est exactement l'écart barème / VL.
    const microLigne = ligne(resultats, 'MICRO')
    expectClose(microLigne.netEnPoche - vl.netEnPoche, vl.impotRevenu - microLigne.impotRevenu)
  })

  it('avec 1 part (RFR/part au-dessus du seuil) : inéligible, motif RFR', () => {
    const micro = calcMicroSocial({ categorie: base.categorieMicro, ca: base.caAnnuel })
    expect(micro.revenuImposable / base.parts).toBeGreaterThan(
      LEGAL_FR_2026.micro.versementLiberatoire.seuilRFRParPart,
    )
    const vl = ligne(simulerStatuts(base), 'MICRO_VL')
    expect(vl.eligible).toBe(false)
    expect(vl.motifIneligibilite).toMatch(/revenu fiscal de référence/i)
  })

  it('signale l’approximation du RFR N-2 dans les alertes', () => {
    const vl = ligne(simulerStatuts({ ...base, parts: 2 }), 'MICRO_VL')
    expect(vl.alertes.some((a) => /approximation|approxim/i.test(a))).toBe(true)
  })
})

describe('EI_REEL / EURL_IR — point fixe TNS à l’IR', () => {
  it('le point fixe converge : revenu + cotisationsTNS(revenu) = bénéfice à ±1 €', () => {
    const scenario = { ...base, caAnnuel: 120_000, chargesAnnuelles: 40_000 }
    const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
    const r = ligne(simulerStatuts(scenario), 'EI_REEL')
    const revenu = r.netEnPoche + r.impotRevenu
    expectClose(revenu + r.cotisationsSociales, benefice)
    expectClose(cotisationsTNS({ revenuNet: revenu }).total, r.cotisationsSociales)
    expectClose(irBareme({ revenuImposable: revenu, parts: scenario.parts }).impot, r.impotRevenu)
  })

  it('EI_REEL et EURL_IR sont fiscalement identiques (mêmes montants)', () => {
    const resultats = simulerStatuts({ ...base, caAnnuel: 120_000, chargesAnnuelles: 40_000 })
    const ei = ligne(resultats, 'EI_REEL')
    const eurl = ligne(resultats, 'EURL_IR')
    expectClose(ei.cotisationsSociales, eurl.cotisationsSociales, 0)
    expectClose(ei.impotRevenu, eurl.impotRevenu, 0)
    expectClose(ei.netEnPoche, eurl.netEnPoche, 0)
  })

  it('EURL_IR porte la note exacte : IR par défaut sans limite, option IS (pas d’« IR 5 exercices »)', () => {
    const eurl = ligne(simulerStatuts(base), 'EURL_IR')
    expect(eurl.alertes.some((a) => /par défaut/i.test(a) && /IS/.test(a))).toBe(true)
  })

  it('ACRE : cotisations réduites, cohérentes avec acreFacteurExoneration au revenu du point fixe', () => {
    const scenario = { ...base, caAnnuel: 40_000, chargesAnnuelles: 10_000, acre: true }
    const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
    const avecAcre = ligne(simulerStatuts(scenario), 'EI_REEL')
    const sansAcre = ligne(simulerStatuts({ ...scenario, acre: false }), 'EI_REEL')
    expect(avecAcre.cotisationsSociales).toBeLessThan(sansAcre.cotisationsSociales)
    const revenu = avecAcre.netEnPoche + avecAcre.impotRevenu
    const facteur = acreFacteurExoneration({ revenuAnnuelEstime: revenu, moisDepuisCreation: 1 })
    expectClose(cotisationsTNS({ revenuNet: revenu, facteurAcre: facteur }).total, avecAcre.cotisationsSociales)
    expectClose(revenu + avecAcre.cotisationsSociales, benefice)
  })

  it('bénéfice nul : les cotisations minimales TNS restent dues (net négatif, alerte)', () => {
    const scenario = { ...base, caAnnuel: 10_000, chargesAnnuelles: 10_000 }
    const r = ligne(simulerStatuts(scenario), 'EI_REEL')
    expectClose(r.cotisationsSociales, cotisationsTNS({ revenuNet: 0 }).total)
    expect(r.netEnPoche).toBeLessThan(0)
    expect(r.alertes.some((a) => /minimales/.test(a))).toBe(true)
  })
})

describe('EURL_IS — rémunération TNS + IS + ventilation des dividendes', () => {
  const scenario: ScenarioSimulation = {
    ...base,
    caAnnuel: 150_000,
    chargesAnnuelles: 30_000,
    capitalSocial: 1_000,
  }

  it('ventilation > seuil de 10 % du capital : chaque poste recalculé au € près', () => {
    const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
    const remuNette = benefice * 0.5 // défaut de simulation : moitié du bénéfice
    const cotisationsRemu = cotisationsTNS({ revenuNet: remuNette }).total
    const resultat = benefice - remuNette - cotisationsRemu
    const is = calcIS({ benefice: resultat, pmeEligible: true })
    const dividende = resultat - is.impot
    const ventilation = dividendesSARLGerantMajoritaire({
      capital: scenario.capitalSocial ?? 0,
      dividende,
    })
    expect(ventilation.fractionTNS).toBeGreaterThan(0) // le scénario dépasse bien le seuil
    const pfu = dividendesPFU(ventilation.fractionPFU)
    const cotisationsSupp =
      cotisationsTNS({ revenuNet: remuNette + ventilation.fractionTNS }).total - cotisationsRemu
    const irRemu = irBareme({ revenuImposable: remuNette, parts: scenario.parts }).impot
    const irTotal = irBareme({
      revenuImposable: remuNette + ventilation.fractionTNS,
      parts: scenario.parts,
    }).impot

    const r = ligne(simulerStatuts(scenario), 'EURL_IS')
    expectClose(r.cotisationsSociales, cotisationsRemu + cotisationsSupp)
    expectClose(r.impotSocietes, is.impot)
    expectClose(r.impotRevenu, irTotal)
    expectClose(r.prelevementsDividendes, pfu.prelevements)
    expectClose(
      r.netEnPoche,
      remuNette - irRemu + pfu.net + ventilation.fractionTNS - cotisationsSupp - (irTotal - irRemu),
    )
    expect(r.alertes.some((a) => /cotisations TNS additionnelles/i.test(a))).toBe(true)
  })

  it('rémunération cible explicite respectée, alerte de défaut absente', () => {
    const cible = 24_000
    const r = ligne(
      simulerStatuts({ ...scenario, remunerationNetteCibleAnnuelle: cible }),
      'EURL_IS',
    )
    const cotisationsRemu = cotisationsTNS({ revenuNet: cible }).total
    const resultat = scenario.caAnnuel - scenario.chargesAnnuelles - cible - cotisationsRemu
    expectClose(r.impotSocietes, calcIS({ benefice: resultat, pmeEligible: true }).impot)
    expect(r.alertes.some((a) => /par défaut à la moitié/.test(a))).toBe(false)
  })
})

describe('SASU — assimilé salarié, IS, dividendes 100 % PFU', () => {
  it('ARE + zéro rémunération → MAINTIEN_INTEGRAL, zéro cotisation, alerte pédagogique', () => {
    const scenario = { ...base, caAnnuel: 80_000, chargesAnnuelles: 20_000, are: true }
    const r = ligne(simulerStatuts(scenario), 'SASU')
    expect(r.compatibiliteARE).toBe('MAINTIEN_INTEGRAL')
    expect(r.cotisationsSociales).toBe(0)
    expect(r.impotRevenu).toBe(0)
    expect(r.alertes.some((a) => /maintien intégral/i.test(a))).toBe(true)
    // Tout le bénéfice passe par IS puis PFU :
    const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
    const is = calcIS({ benefice, pmeEligible: true })
    const pfu = dividendesPFU(benefice - is.impot)
    expectClose(r.impotSocietes, is.impot)
    expectClose(r.prelevementsDividendes, pfu.prelevements)
    expectClose(r.netEnPoche, pfu.net)
  })

  it('rémunération cible : cotisations = net × chargesSurNetDefaut, IR au barème, solde en PFU', () => {
    const cible = 30_000
    const scenario = {
      ...base,
      caAnnuel: 120_000,
      chargesAnnuelles: 40_000,
      remunerationNetteCibleAnnuelle: cible,
    }
    const r = ligne(simulerStatuts(scenario), 'SASU')
    const cotisations = cible * LEGAL_FR_2026.assimileSalarie.chargesSurNetDefaut
    const ir = irBareme({ revenuImposable: cible, parts: scenario.parts }).impot
    const resultat = scenario.caAnnuel - scenario.chargesAnnuelles - cible - cotisations
    const is = calcIS({ benefice: resultat, pmeEligible: true })
    const pfu = dividendesPFU(resultat - is.impot)
    expectClose(r.cotisationsSociales, cotisations)
    expectClose(r.impotRevenu, ir)
    expectClose(r.impotSocietes, is.impot)
    expectClose(r.prelevementsDividendes, pfu.prelevements)
    expectClose(r.netEnPoche, cible - ir + pfu.net)
    expect(r.compatibiliteARE).toBe('SANS_OBJET')
  })
})

describe('meilleurStatut', () => {
  it('retourne le net en poche maximal parmi les statuts ÉLIGIBLES', () => {
    const plafond = LEGAL_FR_2026.micro.plafondsCA[base.categorieMicro]
    const resultats = simulerStatuts({ ...base, caAnnuel: plafond + 20_000, chargesAnnuelles: 25_000 })
    const meilleur = meilleurStatut(resultats)
    expect(meilleur.eligible).toBe(true)
    for (const r of resultats.filter((x) => x.eligible)) {
      expect(meilleur.netEnPoche).toBeGreaterThanOrEqual(r.netEnPoche)
    }
    expect(['MICRO', 'MICRO_VL']).not.toContain(meilleur.statut)
  })
})
