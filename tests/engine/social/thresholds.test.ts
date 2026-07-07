import { describe, expect, it } from 'vitest'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import {
  cacObligatoire,
  calculContributionOETH,
  effectifAtteint,
  obligationsPourEffectif,
  penaliteIndexEgalite,
  seuilEffectif,
  versementMobilite,
} from '../../../src/engine/social/thresholds'
import { expectClose } from '../../helpers'

const S11 = seuilEffectif('s11')
const S20 = seuilEffectif('s20')
const S50 = seuilEffectif('s50')
const S250 = seuilEffectif('s250')
const SMIC_H = LEGAL_FR_2026.salaries.smic.horaire

describe('seuilEffectif / effectifAtteint', () => {
  it('dérive les valeurs numériques des clés de GROWTH_2026.seuils', () => {
    expect(S11).toBe(11)
    expect(S20).toBe(20)
    expect(S50).toBe(50)
    expect(S250).toBe(250)
    expect(seuilEffectif('s1000')).toBe(1000)
  })

  it('effectifAtteint : seuil − 1 non atteint, seuil atteint', () => {
    expect(effectifAtteint(S50, S50 - 1)).toBe(false)
    expect(effectifAtteint(S50, S50)).toBe(true)
  })
})

describe('obligationsPourEffectif — cumul par franchissement (effectifs dérivés des seuils ±1)', () => {
  it(`effectif ${S11 - 1} : uniquement la contribution formation au taux « avant » (0,55 %)`, () => {
    const obligations = obligationsPourEffectif(S11 - 1)
    expect(obligations).toHaveLength(1)
    expect(obligations[0]!.type).toBe('COUT_MENSUEL_PCT_MASSE')
    expect(obligations[0]!.valeur).toBe(GROWTH_2026.seuils.s11.contributionFormationAvant)
    expect(obligations[0]!.valeur).toBe(0.0055)
  })

  it(`effectif ${S11} : CSE + contribution formation au taux plein (1 %), plus de taux « avant »`, () => {
    const obligations = obligationsPourEffectif(S11)
    expect(obligations).toHaveLength(2)
    expect(obligations.some((o) => o.libelle.includes('CSE'))).toBe(true)
    const formation = obligations.find((o) => o.type === 'COUT_MENSUEL_PCT_MASSE')
    expect(formation?.valeur).toBe(GROWTH_2026.seuils.s11.contributionFormation)
    expect(formation?.valeur).toBe(0.01)
    expect(obligations.some((o) => o.ref.includes('contributionFormationAvant'))).toBe(false)
  })

  it(`effectif ${S20 - 1} : rien de plus qu'à ${S11} (pas d'OETH)`, () => {
    const obligations = obligationsPourEffectif(S20 - 1)
    expect(obligations).toHaveLength(2)
    expect(obligations.some((o) => o.libelle.includes('OETH'))).toBe(false)
  })

  it(`effectif ${S20} : + OETH et fin de la déduction heures supplémentaires`, () => {
    const obligations = obligationsPourEffectif(S20)
    expect(obligations).toHaveLength(4)
    const oeth = obligations.find((o) => o.libelle.includes('OETH'))
    expect(oeth?.valeur).toBe(GROWTH_2026.seuils.s20.oeth.tauxObligation)
    expect(obligations.some((o) => o.libelle.includes('heures supplémentaires'))).toBe(true)
  })

  it(`effectif ${S50 - 1} : toujours 4 obligations (pas de participation obligatoire)`, () => {
    const obligations = obligationsPourEffectif(S50 - 1)
    expect(obligations).toHaveLength(4)
    expect(obligations.some((o) => o.libelle.includes('Participation'))).toBe(false)
  })

  it(`effectif ${S50} : + participation, règlement intérieur, index égalité, BDESE`, () => {
    const obligations = obligationsPourEffectif(S50)
    expect(obligations).toHaveLength(8)
    expect(obligations.some((o) => o.ref === 'GROWTH_2026.seuils.s50.participationObligatoire')).toBe(true)
    expect(obligations.some((o) => o.libelle.includes('Règlement intérieur'))).toBe(true)
    expect(obligations.some((o) => o.libelle.includes('Index égalité'))).toBe(true)
    expect(obligations.some((o) => o.libelle.includes('BDESE'))).toBe(true)
  })

  it(`effectif ${S250 - 1} : toujours 8 obligations (pas de taxe d'apprentissage modélisée)`, () => {
    const obligations = obligationsPourEffectif(S250 - 1)
    expect(obligations).toHaveLength(8)
    expect(obligations.some((o) => o.libelle.includes('apprentissage'))).toBe(false)
  })

  it(`effectif ${S250} : + taxe d'apprentissage (0,68 %) et aide apprenti réduite`, () => {
    const obligations = obligationsPourEffectif(S250)
    expect(obligations).toHaveLength(10)
    const ta = obligations.find((o) => o.libelle.includes('apprentissage') && o.type === 'COUT_MENSUEL_PCT_MASSE')
    expect(ta?.valeur).toBe(0.0068)
    expect(obligations.some((o) => o.libelle.includes('apprentis réduite'))).toBe(true)
  })

  it(`effectif ${S250}, région Alsace-Moselle : taxe d'apprentissage à 0,44 %`, () => {
    const obligations = obligationsPourEffectif(S250, 'ALSACE_MOSELLE')
    const ta = obligations.find((o) => o.type === 'COUT_MENSUEL_PCT_MASSE' && o.libelle.includes('apprentissage'))
    expect(ta?.valeur).toBe(0.0044)
    expect(ta?.ref).toBe('GROWTH_2026.grandeEntreprise.taxeApprentissageAlsaceMoselle')
  })

  it('cumulativité : tous les seuils franchis sont représentés à grand effectif', () => {
    const seuilsPresents = new Set(obligationsPourEffectif(S250).map((o) => o.seuil))
    expect(seuilsPresents).toEqual(new Set([S11, S20, S50, S250]))
  })
})

describe('calculContributionOETH (A11 — s20)', () => {
  it('effectif 100, 0 bénéficiaire → 6 manquants × 400 SMIC h = 28 848 €', () => {
    expectClose(calculContributionOETH({ effectif: 100, beneficiairesEmployes: 0, smicHoraire: SMIC_H }), 28_848)
  })

  it('effectif 100, 3 bénéficiaires → 3 manquants × 400 SMIC h = 14 424 €', () => {
    expectClose(calculContributionOETH({ effectif: 100, beneficiairesEmployes: 3, smicHoraire: SMIC_H }), 14_424)
  })

  it('quota atteint ou dépassé → 0', () => {
    expect(calculContributionOETH({ effectif: 100, beneficiairesEmployes: 6, smicHoraire: SMIC_H })).toBe(0)
    expect(calculContributionOETH({ effectif: 100, beneficiairesEmployes: 10, smicHoraire: SMIC_H })).toBe(0)
  })

  it('arrondi légal à l\'entier inférieur : effectif 30 → 1 requis (6 % × 30 = 1,8)', () => {
    expectClose(calculContributionOETH({ effectif: 30, beneficiairesEmployes: 0, smicHoraire: SMIC_H }), 400 * SMIC_H)
    expect(calculContributionOETH({ effectif: 30, beneficiairesEmployes: 1, smicHoraire: SMIC_H })).toBe(0)
  })

  it(`sous le seuil s20 (effectif ${S20 - 1}) → 0 même sans bénéficiaire`, () => {
    expect(calculContributionOETH({ effectif: S20 - 1, beneficiairesEmployes: 0, smicHoraire: SMIC_H })).toBe(0)
  })

  it(`à partir de s250, borne haute de la fourchette : effectif 300 → 18 × 600 SMIC h`, () => {
    expectClose(
      calculContributionOETH({ effectif: 300, beneficiairesEmployes: 0, smicHoraire: SMIC_H }),
      18 * 600 * SMIC_H,
    )
  })
})

describe('penaliteIndexEgalite (A11 — s50)', () => {
  it('score 74 (< 75) → pénalité 1 % de la masse salariale annuelle', () => {
    expectClose(penaliteIndexEgalite({ score: 74, masseSalarialeAnnuelle: 3_000_000 }), 30_000)
  })

  it('score 75 (= minimum) → 0', () => {
    expect(penaliteIndexEgalite({ score: 75, masseSalarialeAnnuelle: 3_000_000 })).toBe(0)
  })
})

describe('cacObligatoire (A11 — 2 critères sur 3)', () => {
  const { criteres } = GROWTH_2026.seuils.cac

  it('bilan + CA aux seuils (effectif sous le critère) → obligatoire, honoraires = milieu de fourchette', () => {
    const r = cacObligatoire({ totalBilan: criteres.totalBilan, ca: criteres.ca, effectif: criteres.salaries - 1 })
    expect(r.obligatoire).toBe(true)
    expectClose(r.honorairesEstimes, 25_000)
  })

  it('bilan + effectif (CA nul) → obligatoire', () => {
    const r = cacObligatoire({ totalBilan: criteres.totalBilan, ca: 0, effectif: criteres.salaries })
    expect(r.obligatoire).toBe(true)
    expectClose(r.honorairesEstimes, 17_500)
  })

  it('CA + effectif (bilan nul) → obligatoire', () => {
    const r = cacObligatoire({ totalBilan: 0, ca: criteres.ca, effectif: criteres.salaries })
    expect(r.obligatoire).toBe(true)
  })

  it('les 3 critères très largement dépassés → honoraires plafonnés à la borne haute', () => {
    const r = cacObligatoire({ totalBilan: 10 * criteres.totalBilan, ca: 10 * criteres.ca, effectif: 500 })
    expect(r.obligatoire).toBe(true)
    expectClose(r.honorairesEstimes, 40_000)
  })

  it('un seul critère atteint → non obligatoire, honoraires 0', () => {
    expect(cacObligatoire({ totalBilan: criteres.totalBilan, ca: 0, effectif: 0 }).obligatoire).toBe(false)
    expect(cacObligatoire({ totalBilan: 0, ca: criteres.ca, effectif: 0 }).obligatoire).toBe(false)
    const seulEffectif = cacObligatoire({ totalBilan: 0, ca: 0, effectif: criteres.salaries })
    expect(seulEffectif.obligatoire).toBe(false)
    expect(seulEffectif.honorairesEstimes).toBe(0)
  })

  it('aucun critère atteint (juste sous chaque seuil) → non obligatoire', () => {
    const r = cacObligatoire({
      totalBilan: criteres.totalBilan - 1,
      ca: criteres.ca - 1,
      effectif: criteres.salaries - 1,
    })
    expect(r.obligatoire).toBe(false)
  })
})

describe('versementMobilite (taux commune = paramètre de partie, borné)', () => {
  it('taux 2 % sur 100 000 € de masse mensuelle → 2 000 €', () => {
    expectClose(versementMobilite({ masseSalarialeMensuelle: 100_000, tauxCommune: 0.02 }), 2_000)
  })

  it('taux au-delà du plafond (5 %) → borné à 3,2 % → 3 200 €', () => {
    expectClose(versementMobilite({ masseSalarialeMensuelle: 100_000, tauxCommune: 0.05 }), 3_200)
  })

  it('taux négatif → borné à 0', () => {
    expect(versementMobilite({ masseSalarialeMensuelle: 100_000, tauxCommune: -0.01 })).toBe(0)
  })
})
