// Tests unitaires TVA (annexe A2). Toutes les valeurs de test dérivent de LEGAL_FR_2026 (R1).
import { describe, expect, it } from 'vitest'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { CategorieFranchiseTVA, TauxTVA } from '../../../src/engine/types'
import {
  amendeFacturationElectronique,
  evalFranchiseTVA,
  htDepuisTTC,
  regimeTVA,
  ttcDepuisHT,
  tvaSurHT,
} from '../../../src/engine/fiscal/vat'
import { expectClose } from '../../helpers'

const { tva } = LEGAL_FR_2026
const TAUX: TauxTVA[] = ['NORMAL', 'INTERMEDIAIRE', 'REDUIT', 'PARTICULIER']
const CATEGORIES: CategorieFranchiseTVA[] = ['VENTES', 'SERVICES']

describe('tvaSurHT — les 4 taux', () => {
  for (const taux of TAUX) {
    it(`applique le taux ${taux} sur un montant HT`, () => {
      expect(tvaSurHT(1_000, taux)).toBe(1_000 * tva.taux[taux])
    })
  }
})

describe('conversions HT/TTC', () => {
  it('ttcDepuisHT = HT × (1 + taux)', () => {
    expect(ttcDepuisHT(1_000, 'NORMAL')).toBe(1_000 * (1 + tva.taux.NORMAL))
  })

  it('htDepuisTTC = TTC / (1 + taux)', () => {
    expect(htDepuisTTC(1_000 * (1 + tva.taux.REDUIT), 'REDUIT')).toBeCloseTo(1_000, 6)
  })

  for (const taux of TAUX) {
    it(`aller-retour HT → TTC → HT stable au taux ${taux}`, () => {
      expectClose(htDepuisTTC(ttcDepuisHT(12_345.67, taux), taux), 12_345.67)
    })
  }

  it('TTC − HT = TVA collectée', () => {
    expectClose(ttcDepuisHT(50_000, 'INTERMEDIAIRE') - 50_000, tvaSurHT(50_000, 'INTERMEDIAIRE'))
  })
})

describe('evalFranchiseTVA — les 4 branches, VENTES et SERVICES', () => {
  for (const categorie of CATEGORIES) {
    const seuils = tva.franchise[categorie]

    it(`${categorie} — dépassement du seuil majoré en cours d'année → bascule IMMEDIATE`, () => {
      const r = evalFranchiseTVA({
        categorie,
        caN1: seuils.base - 1_000,
        caCumuleCourant: seuils.majore + 1,
        dateFranchissementMajore: '2026-06-15',
      })
      expect(r).toEqual({
        enFranchise: false,
        bascule: { type: 'IMMEDIATE', date: '2026-06-15' },
        mentionFacture: null,
      })
    })

    it(`${categorie} — CA N-1 > seuil de base → assujetti depuis le 01/01 (JANVIER_N1)`, () => {
      const r = evalFranchiseTVA({ categorie, caN1: seuils.base + 1, caCumuleCourant: 0 })
      expect(r).toEqual({ enFranchise: false, bascule: { type: 'JANVIER_N1' }, mentionFacture: null })
    })

    it(`${categorie} — CA courant entre base et majoré → franchise maintenue, bascule JANVIER_N_PLUS_1`, () => {
      const r = evalFranchiseTVA({ categorie, caN1: seuils.base, caCumuleCourant: seuils.base + 1 })
      expect(r).toEqual({
        enFranchise: true,
        bascule: { type: 'JANVIER_N_PLUS_1' },
        mentionFacture: tva.mentionFranchise,
      })
    })

    it(`${categorie} — sous le seuil de base → franchise sans bascule, mention obligatoire`, () => {
      const r = evalFranchiseTVA({ categorie, caN1: seuils.base, caCumuleCourant: seuils.base })
      expect(r).toEqual({ enFranchise: true, bascule: null, mentionFacture: tva.mentionFranchise })
    })
  }

  it('date fournie mais seuil majoré non franchi → la date est ignorée', () => {
    const seuils = tva.franchise.SERVICES
    const r = evalFranchiseTVA({
      categorie: 'SERVICES',
      caN1: 0,
      caCumuleCourant: seuils.majore,
      dateFranchissementMajore: '2026-11-30',
    })
    expect(r.bascule).toEqual({ type: 'JANVIER_N_PLUS_1' })
    expect(r.enFranchise).toBe(true)
  })
})

describe('regimeTVA — réel simplifié vs réel normal', () => {
  const { reelSimplifie, reelNormal } = tva

  it('RSI si CA ≤ plafond ET TVA N-1 < plafond → acomptes calculés sur la TVA N-1', () => {
    const tvaN1 = reelSimplifie.plafondTVAN1 - 1_000
    const r = regimeTVA({ caAnnuel: reelSimplifie.plafondCA.VENTES, categorie: 'VENTES', tvaExigibleN1: tvaN1 })
    expect(r.regime).toBe('REEL_SIMPLIFIE')
    expect(r.periodicite).toBeUndefined()
    expect(r.acomptes).toEqual(reelSimplifie.acomptes.map((a) => ({ mois: a.mois, montant: a.part * tvaN1 })))
  })

  it('CA au-dessus du plafond RSI (SERVICES) → réel normal', () => {
    const r = regimeTVA({ caAnnuel: reelSimplifie.plafondCA.SERVICES + 1, categorie: 'SERVICES', tvaExigibleN1: 0 })
    expect(r.regime).toBe('REEL_NORMAL')
    expect(r.acomptes).toBeUndefined()
  })

  it('TVA N-1 atteint le plafond RSI → réel normal même sous le plafond de CA', () => {
    const r = regimeTVA({ caAnnuel: 100_000, categorie: 'VENTES', tvaExigibleN1: reelSimplifie.plafondTVAN1 })
    expect(r.regime).toBe('REEL_NORMAL')
  })

  it('réel normal avec TVA N-1 sous le seuil → périodicité TRIMESTRIELLE', () => {
    const r = regimeTVA({
      caAnnuel: reelSimplifie.plafondCA.VENTES + 1,
      categorie: 'VENTES',
      tvaExigibleN1: reelNormal.seuilPeriodiciteTrimestrielle - 1,
    })
    expect(r).toEqual({ regime: 'REEL_NORMAL', periodicite: 'TRIMESTRIELLE' })
  })

  it('réel normal avec TVA N-1 au seuil ou au-delà → périodicité MENSUELLE', () => {
    const r = regimeTVA({
      caAnnuel: reelSimplifie.plafondCA.SERVICES + 1,
      categorie: 'SERVICES',
      tvaExigibleN1: reelNormal.seuilPeriodiciteTrimestrielle,
    })
    expect(r).toEqual({ regime: 'REEL_NORMAL', periodicite: 'MENSUELLE' })
  })
})

describe('amendeFacturationElectronique', () => {
  const { amendeParFacture, plafondAmendeAnnuel } = tva.facturationElectronique

  it('0 facture non conforme → 0 €', () => {
    expect(amendeFacturationElectronique(0)).toBe(0)
  })

  it('sous le plafond → nb × amende unitaire', () => {
    expect(amendeFacturationElectronique(3)).toBe(3 * amendeParFacture)
  })

  it('au-delà du plafond → plafonnée au montant annuel', () => {
    const nbAuDela = Math.ceil(plafondAmendeAnnuel / amendeParFacture) + 100
    expect(amendeFacturationElectronique(nbAuDela)).toBe(plafondAmendeAnnuel)
  })
})
