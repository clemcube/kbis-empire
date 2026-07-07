// P5 — procédures collectives : options par fenêtre temporelle (avant cessation / j+30 / j+50),
// sanction du dirigeant à la borne des 45 jours, redressement (observation bornée, plan si
// soutenable, cession, liquidation), reprise à la barre (décote bornée, déterministe).
import { describe, expect, it } from 'vitest'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { createRng } from '../../../src/engine/rng'
import {
  optionsDisponibles,
  ouvrirRedressement,
  repriseALaBarre,
  resoudreRedressement,
  sanctionDirigeantEncourue,
} from '../../../src/engine/legal/collectiveProcedures'
import { expectClose } from '../../helpers'

const EPS = 1e-9
const JOURS_MAX = LEGAL_FR_2026.procedures.declarationCessationJoursMax

describe('optionsDisponibles — fenêtres temporelles', () => {
  it('avant la cessation des paiements : amiable (mandat, conciliation) + sauvegarde, rien de judiciaire', () => {
    const options = optionsDisponibles({ enCessationPaiements: false, joursDepuisCessation: 0 })
    expect(options).toEqual(['MANDAT_AD_HOC', 'CONCILIATION', 'SAUVEGARDE'])
    expect(sanctionDirigeantEncourue({ enCessationPaiements: false, joursDepuisCessation: 0 })).toBe(false)
  })

  it('cessation à j+30 (≤ 45 j) : déclaration → RJ ou LJ, plus de sauvegarde ni d’amiable, pas de sanction', () => {
    const options = optionsDisponibles({ enCessationPaiements: true, joursDepuisCessation: 30 })
    expect(options).toEqual(['REDRESSEMENT_JUDICIAIRE', 'LIQUIDATION_JUDICIAIRE'])
    expect(sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation: 30 })).toBe(false)
  })

  it('cessation à j+50 (> 45 j) : RJ/LJ restent ouvertes mais le dirigeant encourt la sanction', () => {
    const options = optionsDisponibles({ enCessationPaiements: true, joursDepuisCessation: 50 })
    expect(options).toEqual(['REDRESSEMENT_JUDICIAIRE', 'LIQUIDATION_JUDICIAIRE'])
    expect(sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation: 50 })).toBe(true)
  })

  it('borne exacte : sanction déclenchée STRICTEMENT au-delà des 45 jours légaux', () => {
    expect(sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation: JOURS_MAX })).toBe(false)
    expect(sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation: JOURS_MAX + 1 })).toBe(true)
  })
})

describe('ouvrirRedressement — période d’observation et plafond de plan', () => {
  const [obsMin, obsMax] = LEGAL_FR_2026.procedures.observationRJMois

  it('période d’observation toujours dans la fourchette légale (20 seeds), plan plafonné à la valeur légale', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = ouvrirRedressement({ rng: createRng(seed) })
      expect(r.periodeObservationMois).toBeGreaterThanOrEqual(obsMin)
      expect(r.periodeObservationMois).toBeLessThanOrEqual(obsMax)
      expect(Number.isInteger(r.periodeObservationMois)).toBe(true)
      expect(r.planMaxAnnees).toBe(LEGAL_FR_2026.procedures.planRJAnneesMax)
    }
  })

  it('déterminisme R6 : même seed ⇒ même jugement d’ouverture', () => {
    expect(ouvrirRedressement({ rng: createRng(4242) })).toEqual(
      ouvrirRedressement({ rng: createRng(4242) }),
    )
  })
})

describe('resoudreRedressement — issue de la période d’observation', () => {
  it('EBITDA positif suffisant → plan de continuation sur ⌈dette / EBITDA annuel⌉ années, sans abandon', () => {
    // dette à juger = 3 000 000 − 50 000 × 12 = 2 400 000 ; EBITDA annuel 600 000 → ratio 4
    const r = resoudreRedressement({
      ebitdaMoyenMensuel: 50_000,
      detteTotale: 3_000_000,
      periodeObservationMois: 12,
    })
    expect(r.issue).toBe('PLAN_CONTINUATION')
    expect(r.dureeplanAnnees).toBe(4)
    expect(r.abandonCreancesPct).toBe(0)
  })

  it('soutenabilité exactement au plafond légal (ratio = 10) → plan à la durée maximale', () => {
    // dette à juger = 1 260 000 − 10 000 × 6 = 1 200 000 ; EBITDA annuel 120 000 → ratio 10
    const r = resoudreRedressement({
      ebitdaMoyenMensuel: 10_000,
      detteTotale: 1_260_000,
      periodeObservationMois: 6,
    })
    expect(r.issue).toBe('PLAN_CONTINUATION')
    expect(r.dureeplanAnnees).toBe(LEGAL_FR_2026.procedures.planRJAnneesMax)
  })

  it('dette entièrement apurée pendant l’observation → plan minimal d’un an', () => {
    const r = resoudreRedressement({
      ebitdaMoyenMensuel: 40_000,
      detteTotale: 200_000,
      periodeObservationMois: 6,
    })
    expect(r.issue).toBe('PLAN_CONTINUATION')
    expect(r.dureeplanAnnees).toBe(1)
  })

  it('EBITDA positif mais dette insoutenable → cession avec abandon de créances borné et exact', () => {
    // dette à juger = 2 460 000 − 10 000 × 6 = 2 400 000 ; EBITDA annuel 120 000 → ratio 20 > 10
    const r = resoudreRedressement({
      ebitdaMoyenMensuel: 10_000,
      detteTotale: 2_460_000,
      periodeObservationMois: 6,
    })
    expect(r.issue).toBe('CESSION')
    expect(r.dureeplanAnnees).toBeUndefined()
    // 1 − (120 000 × 10) / 2 400 000
    expectClose(r.abandonCreancesPct ?? Number.NaN, 0.5, EPS)
    expect(r.abandonCreancesPct).toBeGreaterThan(0)
    expect(r.abandonCreancesPct).toBeLessThanOrEqual(1)
  })

  it('EBITDA nul ou négatif → liquidation, sans plan ni abandon', () => {
    for (const ebitdaMoyenMensuel of [0, -25_000]) {
      const r = resoudreRedressement({
        ebitdaMoyenMensuel,
        detteTotale: 500_000,
        periodeObservationMois: 12,
      })
      expect(r.issue).toBe('LIQUIDATION')
      expect(r.dureeplanAnnees).toBeUndefined()
      expect(r.abandonCreancesPct).toBeUndefined()
    }
  })
})

describe('repriseALaBarre — actifs décotés, passif social repris', () => {
  const cible = { ebitdaAnnuel: 300_000, actifs: 1_000_000, passifSocialRepris: 450_000 }

  it('prix de cession borné par la décote de design 30-60 % (20 seeds)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { prixCession } = repriseALaBarre({ cible, rng: createRng(seed) })
      expect(prixCession).toBeGreaterThanOrEqual(cible.actifs * 0.4)
      expect(prixCession).toBeLessThanOrEqual(cible.actifs * 0.7)
      expect(Number.isInteger(prixCession)).toBe(true)
    }
  })

  it('déterminisme R6 : même seed ⇒ même prix et mêmes conditions ; seeds distincts ⇒ prix distincts', () => {
    const a = repriseALaBarre({ cible, rng: createRng(777) })
    const b = repriseALaBarre({ cible, rng: createRng(777) })
    expect(a).toEqual(b)
    const c = repriseALaBarre({ cible, rng: createRng(778) })
    expect(c.prixCession).not.toBe(a.prixCession)
  })

  it('le dilemme : les conditions imposent la reprise du passif social et le maintien de l’emploi', () => {
    const { conditions } = repriseALaBarre({ cible, rng: createRng(42) })
    expect(conditions.some((c) => c.toLowerCase().includes('passif social'))).toBe(true)
    expect(conditions.some((c) => c.toLowerCase().includes('maintien des contrats de travail'))).toBe(true)
    expect(conditions.some((c) => c.includes('450'))).toBe(true)
  })

  it('cible à EBITDA ≤ 0 : décote poussée au moins au milieu de fourchette → prix ≤ 55 % des actifs, jamais plus cher qu’une cible saine', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const enPerte = repriseALaBarre({
        cible: { ...cible, ebitdaAnnuel: -100_000 },
        rng: createRng(seed),
      })
      const saine = repriseALaBarre({ cible, rng: createRng(seed) })
      expect(enPerte.prixCession).toBeLessThanOrEqual(cible.actifs * 0.55)
      expect(enPerte.prixCession).toBeLessThanOrEqual(saine.prixCession)
    }
  })

  it('pureté : la cible gelée n’est pas mutée', () => {
    const gelee = Object.freeze({ ...cible })
    const avant = structuredClone(gelee)
    repriseALaBarre({ cible: gelee, rng: createRng(1) })
    expect(gelee).toEqual(avant)
  })
})
