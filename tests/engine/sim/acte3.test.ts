// P4 — Intégration acte III dans la boucle mensuelle : migration en pools ETP (R9),
// seuils sociaux, participation, NAO, délégation, organigramme, levée de fonds,
// réconciliation de trésorerie exacte et compatibilité des sauvegardes P2/P3.

import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { resoudreTour } from '../../../src/engine/sim/turnResolver'
import { chargesSocialesSalaries } from '../../../src/engine/finance/cashflow'
import { acteCourant, effectifTotal } from '../../../src/engine/sim/acte'
import { calculParticipation } from '../../../src/engine/social/participation'
import { ARCHETYPES } from '../../../src/data/archetypes'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type {
  DecisionsMensuelles,
  EtatPartie,
  PoolETP,
  Salarie,
} from '../../../src/engine/sim/state'
import type { Directeur } from '../../../src/engine/org/orgchart'
import { expectClose } from '../../helpers'

// ————————————————————————————————— Fixtures —————————————————————————————————

const POSTES_MIXTES = [
  'Technicien production',
  'Commercial grands comptes',
  'Assistante administrative',
  'Opérateur ligne',
  'Chargée de clientèle',
] as const

function salaries50(): Salarie[] {
  const productivite = ARCHETYPES['saas-b2b']!.capaciteUnitesParSalarie
  return Array.from({ length: 50 }, (_, i) => ({
    id: `sal-${i}`,
    poste: POSTES_MIXTES[i % POSTES_MIXTES.length]!,
    brutMensuel: 2_000 + (i % 10) * 100,
    contrat: 'CDI' as const,
    anneeContratApprenti: null,
    moisEmbauche: 1,
    productiviteUnitesMois: productivite,
  }))
}

function partieBase(seed = 4242, patch?: Partial<CreerPartieInput>): EtatPartie {
  return creerPartie({
    seed,
    archetypeId: 'saas-b2b',
    nomEntreprise: 'Scale SAS',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    apportInitial: 100_000,
    ...patch,
  })
}

/** Partie qui entre en acte III au premier tour : 50 salariés, trésorerie confortable. */
function partieActe3(seed = 4242): EtatPartie {
  return { ...partieBase(seed), treso: 30_000_000, salaries: salaries50() }
}

function masseInitiale(): number {
  return salaries50().reduce((somme, s) => somme + s.brutMensuel, 0)
}

function massePools(pools: readonly PoolETP[] | undefined): number {
  return (pools ?? []).reduce((somme, p) => somme + p.etp * p.brutMoyenMensuel, 0)
}

function etpPools(pools: readonly PoolETP[] | undefined): number {
  return (pools ?? []).reduce((somme, p) => somme + p.etp, 0)
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

/** État acte III déjà migré (un tour joué), climat neutre, à un mois calendaire donné. */
function etatMigre(seed = 4242): EtatPartie {
  return resoudreTour(partieActe3(seed), {}).etat
}

function auMoisCalendaire(etat: EtatPartie, moisCalendaire: number, annee = 2027): EtatPartie {
  return {
    ...etat,
    meta: { ...etat.meta, mois: 12 + moisCalendaire, moisCalendaire, annee },
  }
}

// ————————————————————————————————— acte.ts —————————————————————————————————

describe('acte.ts — effectifTotal et acteCourant', () => {
  it('effectifTotal = salariés individuels + Σ ETP des pools', () => {
    const base = partieBase()
    const etat: EtatPartie = {
      ...base,
      salaries: salaries50().slice(0, 3),
      poolsETP: [{ service: 'PRODUCTION', etp: 7.5, brutMoyenMensuel: 2_000 }],
    }
    expect(effectifTotal(etat)).toBe(10.5)
  })

  it('jalons d’acte : 1 par défaut, 2 dès 10 ou un dépassement micro, 3 dès 50 ou un investisseur', () => {
    const base = partieBase()
    expect(acteCourant(base)).toBe(1)
    expect(acteCourant({ ...base, salaries: salaries50().slice(0, 10) })).toBe(2)
    expect(
      acteCourant({
        ...base,
        compteurs: { ...base.compteurs, anneesDepassementPlafondMicro: 1 },
      }),
    ).toBe(2)
    expect(acteCourant({ ...base, salaries: salaries50() })).toBe(3)
    expect(
      acteCourant({
        ...base,
        capTable: {
          parts: [
            { id: 'fondateur', nom: 'Scale SAS', role: 'FONDATEUR', pct: 0.8 },
            { id: 'inv-1', nom: 'Fonds SEED', role: 'INVESTISSEUR', pct: 0.2 },
          ],
        },
      }),
    ).toBe(3)
  })
})

// ————————————————————————————————— Migration R9 —————————————————————————————————

describe('migration en pools ETP (R9)', () => {
  it('première entrée en acte 3 : salariés agrégés, masse brute conservée à ±1 €', () => {
    const avant = partieActe3()
    const { etat, rapport } = resoudreTour(avant, {})
    expect(etat.salaries).toHaveLength(0)
    expect(etat.poolsETP).toBeDefined()
    expectClose(etpPools(etat.poolsETP), 50, 1e-9)
    expectClose(massePools(etat.poolsETP), masseInitiale(), 1)
    const services = new Set((etat.poolsETP ?? []).map((p) => p.service))
    expect(services).toEqual(new Set(['PRODUCTION', 'COMMERCIAL', 'ADMIN']))
    expect(rapport.alertes.some((a) => a.includes('acte III'))).toBe(true)
  })

  it('la paie passe par les pools : salaires nets au tour même, charges URSSAF via le pli DSN signé au tour suivant (Guichet réel)', () => {
    const tour1 = resoudreTour(partieActe3(), { signerToutParapheur: true })
    const nets = ligne(tour1.rapport.decaissements, 'Salaires nets (pools ETP)')
    expect(nets).toBeDefined()
    // Nets = Σ etp × brut moyen × (1 − charges salariales) — le taux salarial est plat (A6).
    const netsAttendus =
      massePools(tour1.etat.poolsETP) * (1 - LEGAL_FR_2026.salaries.chargesSalariales)
    expectClose(nets!.montant, netsAttendus, 1)
    // P5bis — les charges sociales de la paie voyagent dans le pli DSN, exigible le mois
    // suivant (la vraie mécanique) : présent à la clôture, décaissé au tour 2 une fois signé.
    const pliDSN = tour1.etat.guichet!.declarations.find((d) => d.type === 'DSN')
    expect(pliDSN).toBeDefined()
    expect(pliDSN!.montantPreRempli).toBeGreaterThan(0)
    const tour2 = resoudreTour(tour1.etat, { signerToutParapheur: true })
    const charges = ligne(tour2.rapport.decaissements, 'URSSAF — cotisations DSN')
    expect(charges).toBeDefined()
    expectClose(charges!.montant, pliDSN!.montantPreRempli, 1e-6)
  })
})

// ————————————————————————————————— Propriétés —————————————————————————————————

describe('propriétés — acte III', () => {
  it('réconciliation de trésorerie EXACTE sur 24 mois en acte 3 (propriété)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), (seed) => {
        let etat = partieActe3(seed)
        for (let i = 0; i < 24; i++) {
          const { etat: suivant, rapport } = resoudreTour(etat, {})
          expect(rapport.tresoDebut).toBe(etat.treso)
          expect(
            Math.abs(
              rapport.tresoFin -
                (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
            ),
          ).toBeLessThanOrEqual(1e-6)
          expect(suivant.treso).toBe(rapport.tresoFin)
          etat = suivant
        }
        expect(etat.poolsETP).toBeDefined()
      }),
      { numRuns: 10 },
    )
  }, 120_000)

  it('déterminisme : même seed + mêmes décisions acte 3 ⇒ états strictement identiques', () => {
    const politique = (e: EtatPartie): DecisionsMensuelles => {
      const decisions: DecisionsMensuelles = {
        politiques: {
          pricing: 'PREMIUM',
          recrutementCibleETP: 55,
          marketingPctCA: 0.05,
          distributionDividendes: 'AUCUNE',
        },
        delegationActive: true,
      }
      if (e.meta.mois === 3) decisions.embauchesETP = { service: 'COMMERCIAL', etp: 2 }
      if (e.naoEnCours !== undefined) {
        decisions.propositionNAO = {
          augmentation: e.naoEnCours.bornes.augmentationMax,
          prime: 200,
        }
      }
      return decisions
    }
    const run = (): EtatPartie => {
      let etat = partieActe3(99)
      for (let i = 0; i < 12; i++) etat = resoudreTour(etat, politique(etat)).etat
      return etat
    }
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()))
  })
})

// ————————————————————————————————— Seuils sociaux —————————————————————————————————

describe('seuils sociaux dans l’échéancier', () => {
  it('contribution formation à taux plein (1 %) portée par le pli DSN dès 11 salariés (Guichet réel)', () => {
    const etat = { ...partieBase(), salaries: salaries50().slice(0, 11) }
    const tour1 = resoudreTour(etat, { signerToutParapheur: true })
    // P5bis — la contribution formation se déclare via la DSN : elle rejoint le pli, exigible
    // le mois suivant la paie, en sus des charges sociales des salariés.
    const pliDSN = tour1.etat.guichet!.declarations.find((d) => d.type === 'DSN')
    expect(pliDSN).toBeDefined()
    const masse = etat.salaries.reduce((somme, s) => somme + s.brutMensuel, 0)
    expectClose(
      pliDSN!.montantPreRempli - chargesSocialesSalaries(etat.salaries),
      GROWTH_2026.seuils.s11.contributionFormation * masse,
      1e-6,
    )
    const tour2 = resoudreTour(tour1.etat, { signerToutParapheur: true })
    const dsn = ligne(tour2.rapport.decaissements, 'URSSAF — cotisations DSN')
    expect(dsn).toBeDefined()
    expectClose(dsn!.montant, pliDSN!.montantPreRempli, 1e-6)
  })

  it('sous 11 salariés (acte 2) : contribution formation au taux avant seuil dans le pli DSN', () => {
    const etat = { ...partieBase(), salaries: salaries50().slice(0, 10) }
    const tour1 = resoudreTour(etat, { signerToutParapheur: true })
    const pliDSN = tour1.etat.guichet!.declarations.find((d) => d.type === 'DSN')
    expect(pliDSN).toBeDefined()
    const masse = etat.salaries.reduce((somme, s) => somme + s.brutMensuel, 0)
    expectClose(
      pliDSN!.montantPreRempli - chargesSocialesSalaries(etat.salaries),
      GROWTH_2026.seuils.s11.contributionFormationAvant * masse,
      1e-6,
    )
  })

  it('OETH : contribution annuelle décaissée en décembre (quota 6 % non atteint)', () => {
    const enDecembre = { ...partieActe3(), meta: { ...partieActe3().meta, mois: 12, moisCalendaire: 12 } }
    const { rapport } = resoudreTour(enDecembre, {})
    const oeth = ligne(rapport.decaissements, 'Contribution OETH')
    expect(oeth).toBeDefined()
    // 50 salariés ⇒ 3 bénéficiaires requis, 0-1 tiré ⇒ ≥ 2 manquants à la borne basse du barème.
    const [coefBas = 0] = GROWTH_2026.seuils.s20.oeth.contributionParBeneficiaireManquantSmicH
    expect(oeth!.montant).toBeGreaterThanOrEqual(2 * coefBas * LEGAL_FR_2026.salaries.smic.horaire - 1e-6)
  })

  it('index égalité : retiré chaque année en mars (60-100), pénalité au plafond si score < minimum', () => {
    const { scoreMin, penaliteMaxPctMasseSalariale } = GROWTH_2026.seuils.s50.indexEgalite
    let scoresSousLeMin = 0
    for (let seed = 1; seed <= 8; seed++) {
      const enMars = auMoisCalendaire(etatMigre(seed), 3)
      const { etat, rapport } = resoudreTour(enMars, {})
      expect(etat.indexEgalite).toBeGreaterThanOrEqual(60)
      expect(etat.indexEgalite).toBeLessThanOrEqual(100)
      const penalite = ligne(rapport.decaissements, "Pénalité index de l'égalité")
      if (etat.indexEgalite! < scoreMin) {
        scoresSousLeMin += 1
        expect(penalite).toBeDefined()
        expectClose(
          penalite!.montant,
          penaliteMaxPctMasseSalariale * massePools(enMars.poolsETP) * 12,
          1,
        )
      } else {
        expect(penalite).toBeUndefined()
      }
    }
    expect(scoresSousLeMin).toBeGreaterThan(0) // le tirage 60-99 passe forcément sous 75 parfois
  })

  it('CAC : honoraires annuels décaissés en juin quand 2 des 3 critères sont atteints', () => {
    const enJuin = auMoisCalendaire(etatMigre(), 6) // tréso ≈ 30 M€ (bilan) + effectif 50 = 2 critères
    const { rapport } = resoudreTour(enJuin, {})
    const cac = ligne(rapport.decaissements, 'Honoraires du commissaire aux comptes')
    expect(cac).toBeDefined()
    const [honMin = 0, honMax = 0] = GROWTH_2026.seuils.cac.honorairesAnnuels
    expect(cac!.montant).toBeGreaterThanOrEqual(honMin)
    expect(cac!.montant).toBeLessThanOrEqual(honMax)
  })
})

// ————————————————————————————————— Participation —————————————————————————————————

describe('participation aux résultats', () => {
  it('bascule d’année à effectif ≥ 50 : RSP calculée sur l’exercice clos (B, C, S, VA)', () => {
    const base = etatMigre()
    const enJanvier: EtatPartie = {
      ...auMoisCalendaire(base, 1),
      compteurs: {
        ...base.compteurs,
        resultatCumuleAnnee: 500_000,
        capitauxPropres: 1_000_000,
        masseSalarialeAnnee: 1_200_000,
        caFactureAnnee: 3_000_000,
        coutsVariablesAnnee: 1_000_000,
      },
    }
    const { etat, rapport } = resoudreTour(enJanvier, {})
    const attendu = calculParticipation({
      beneficeNetFiscal: 500_000,
      capitauxPropres: 1_000_000,
      salaires: 1_200_000,
      valeurAjoutee: 2_000_000,
    }).rsp
    expect(attendu).toBeGreaterThan(0)
    expectClose(etat.participationDueN1 ?? 0, attendu, 1)
    expect(rapport.alertes.some((a) => a.includes('participation'))).toBe(true)
  })

  it('versée en avril avec le forfait social (20 % dès 50 salariés), climat +5, dette soldée', () => {
    const enAvril: EtatPartie = {
      ...auMoisCalendaire(etatMigre(), 4),
      participationDueN1: 100_000,
      climatSocial: 50,
    }
    const { etat, rapport } = resoudreTour(enAvril, {})
    const participation = ligne(rapport.decaissements, 'Participation aux résultats')
    const forfait = ligne(rapport.decaissements, 'Forfait social sur la participation')
    expect(participation).toBeDefined()
    expectClose(participation!.montant, 100_000, 1e-6)
    expect(forfait).toBeDefined()
    expectClose(forfait!.montant, 100_000 * GROWTH_2026.participation.forfaitSocial.defaut, 1e-6)
    expect(etat.participationDueN1).toBe(0)
    expect(rapport.alertes.some((a) => a.includes('Participation aux résultats versée'))).toBe(true)
    expect(etat.climatSocial).toBeGreaterThanOrEqual(55 - 20) // +5 versement, modulo événements du mois
  })
})

// ————————————————————————————————— NAO —————————————————————————————————

function etatAvecNAO(seed = 4242, moisOuvertureOffset = 0): EtatPartie {
  const migre = etatMigre(seed)
  return {
    ...migre,
    climatSocial: 70,
    delegueSyndical: true,
    naoEnCours: {
      bornes: { augmentationMin: 0.012, augmentationMax: 0.05, primeMax: 800 },
      moisOuverture: migre.meta.mois - moisOuvertureOffset,
    },
  }
}

describe('NAO — négociations annuelles obligatoires', () => {
  it('climat social dégradé sous 50+ salariés : délégué syndical désigné et NAO ouvertes', () => {
    const tendu: EtatPartie = { ...etatMigre(), climatSocial: 40 }
    const { etat } = resoudreTour(tendu, {})
    expect(etat.delegueSyndical).toBe(true)
    expect(etat.naoEnCours).toBeDefined()
    expect(etat.naoEnCours!.bornes.augmentationMin).toBeLessThanOrEqual(
      etat.naoEnCours!.bornes.augmentationMax,
    )
  })

  it('proposition généreuse (≥ milieu de fourchette) : accord, bruts moyens × (1 + augmentation), prime décaissée', () => {
    const avant = etatAvecNAO()
    const brutsAvant = (avant.poolsETP ?? []).map((p) => p.brutMoyenMensuel)
    const { etat, rapport } = resoudreTour(avant, {
      propositionNAO: { augmentation: 0.04, prime: 500 },
    })
    etat.poolsETP!.forEach((pool, i) => {
      expectClose(pool.brutMoyenMensuel, brutsAvant[i]! * 1.04, 1e-6)
    })
    const prime = ligne(rapport.decaissements, 'Prime NAO')
    expect(prime).toBeDefined()
    expectClose(prime!.montant, 500 * etpPools(etat.poolsETP), 1e-6)
    expect(etat.naoAnneeFaite).toBe(avant.meta.annee)
    expect(etat.naoEnCours).toBeUndefined()
    expect(etat.climatSocial!).toBeGreaterThan(70)
  })

  it('proposition au rabais (< borne min) : grève — capacité réduite (jours/30) pendant 1 mois, climat dégradé', () => {
    const avant = etatAvecNAO()
    const brutsAvant = (avant.poolsETP ?? []).map((p) => p.brutMoyenMensuel)
    const { etat, rapport } = resoudreTour(avant, {
      propositionNAO: { augmentation: 0.001, prime: 0 },
    })
    const greve = etat.effetsActifs.find((effet) => effet.evenementId === 'nao-greve')
    expect(greve).toBeDefined()
    expect(greve!.type).toBe('CAPACITE_MULT')
    expect(greve!.facteur).toBeGreaterThanOrEqual(1 - 10 / 30 - 1e-9) // 3-10 jours de grève
    expect(greve!.facteur).toBeLessThanOrEqual(1 - 3 / 30 + 1e-9)
    expect(etat.climatSocial!).toBeLessThan(70)
    etat.poolsETP!.forEach((pool, i) => expect(pool.brutMoyenMensuel).toBe(brutsAvant[i]))
    expect(etat.naoAnneeFaite).toBe(avant.meta.annee)
    expect(rapport.alertes.some((a) => a.includes('grève'))).toBe(true)
  })

  it('inaction : la NAO reste ouverte 3 mois, puis résolution FORCÉE à la borne haute', () => {
    // Ouverte depuis moins de 3 mois : rien ne se passe sans proposition.
    const recente = etatAvecNAO(4242, 1)
    const attente = resoudreTour(recente, {})
    expect(attente.etat.naoEnCours).toBeDefined()
    expect(attente.etat.naoAnneeFaite).not.toBe(recente.meta.annee)

    // Ouverte depuis 3 mois : accord imposé au maximum de la fourchette (l'inaction coûte cher).
    const ignoree = etatAvecNAO(4242, 3)
    const brutsAvant = (ignoree.poolsETP ?? []).map((p) => p.brutMoyenMensuel)
    const { etat, rapport } = resoudreTour(ignoree, {})
    etat.poolsETP!.forEach((pool, i) => {
      expectClose(pool.brutMoyenMensuel, brutsAvant[i]! * 1.05, 1e-6)
    })
    const prime = ligne(rapport.decaissements, 'Prime NAO')
    expect(prime).toBeDefined()
    expectClose(prime!.montant, 800 * etpPools(etat.poolsETP), 1e-6)
    expect(etat.naoEnCours).toBeUndefined()
    expect(etat.naoAnneeFaite).toBe(ignoree.meta.annee)
    expect(rapport.alertes.some((a) => a.includes('défaut de réponse'))).toBe(true)
  })
})

// ————————————————————————————————— Levée de fonds —————————————————————————————————

describe('levée de fonds', () => {
  it('série A : cap table diluée (Σ pct = 1), trésorerie créditée, passage en acte 3', () => {
    const avant = partieBase()
    expect(acteCourant(avant)).toBe(1)
    const { etat, rapport } = resoudreTour(avant, {
      leveeDeFonds: { montant: 2_000_000, preMoney: 5_000_000 }, // pré-money clampée à 8 M€ (borne basse série A)
    })
    expect(etat.capTable).toBeDefined()
    const sommePct = etat.capTable!.parts.reduce((somme, p) => somme + p.pct, 0)
    expectClose(sommePct, 1, 1e-9)
    const investisseur = etat.capTable!.parts.find((p) => p.role === 'INVESTISSEUR')
    expect(investisseur).toBeDefined()
    expectClose(investisseur!.pct, 2_000_000 / 10_000_000, 1e-9)
    expect(ligne(rapport.encaissements, 'Levée de fonds (SERIE_A)')!.montant).toBe(2_000_000)
    expect(rapport.alertes.some((a) => a.includes('Term sheet signée'))).toBe(true)
    expect(acteCourant(etat)).toBe(3)
    expect(etat.compteurs.capitauxPropres).toBeGreaterThanOrEqual(2_000_000)
  })

  it('montant hors de tout ticket : refus explicite, cap table intacte', () => {
    const { etat, rapport } = resoudreTour(partieBase(), {
      leveeDeFonds: { montant: 100_000, preMoney: 1_000_000 }, // trou entre love money et seed
    })
    expect(etat.capTable).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('aucun stade de financement'))).toBe(true)
  })
})

// ————————————————————————————————— Délégation & organigramme —————————————————————————————————

const POLITIQUES_TEST = {
  pricing: 'PREMIUM',
  recrutementCibleETP: 55,
  marketingPctCA: 0.05,
  distributionDividendes: 'AUCUNE',
} as const

describe('délégation et énergie du dirigeant', () => {
  it('politiques déléguées : le prix converge vers la cible PREMIUM et le recrutement avance sans décision manuelle', () => {
    const avant: EtatPartie = {
      ...etatMigre(),
      politiques: { ...POLITIQUES_TEST },
      delegationActive: true,
    }
    const prixAvant = avant.entreprise.prixVente
    const { etat } = resoudreTour(avant, {})
    const cible = avant.entreprise.prixReference * 1.1
    expect(Math.abs(etat.entreprise.prixVente - cible)).toBeLessThan(Math.abs(prixAvant - cible))
    expect(effectifTotal(etat)).toBeGreaterThan(effectifTotal(avant)) // embauches ETP déléguées
  })

  it('un override manuel d’une politique coûte 3 points d’énergie de plus', () => {
    const base: EtatPartie = {
      ...etatMigre(),
      politiques: { ...POLITIQUES_TEST },
      delegationActive: true,
      fondateur: { ...etatMigre().fondateur, energie: 50 },
    }
    const sansOverride = resoudreTour(base, {})
    const avecOverride = resoudreTour(base, { prixVente: base.entreprise.prixReference * 2 })
    expectClose(
      sansOverride.etat.fondateur.energie - avecOverride.etat.fondateur.energie,
      3,
      1e-9,
    )
  })

  it('candidats directeurs régénérés chaque mois ; embaucheDirecteur recrute et paie le directeur', () => {
    const migre = etatMigre()
    expect(migre.candidatsDirecteursDuMois).toBeDefined()
    expect(migre.candidatsDirecteursDuMois).toHaveLength(12) // 3 candidats × 4 postes vacants
    // Un candidat hors poste FINANCE : un DAF en poste basculerait le guichet en auto-signature.
    const candidat = migre.candidatsDirecteursDuMois!.find((c) => c.poste !== 'FINANCE')!
    const { etat, rapport } = resoudreTour(migre, {
      embaucheDirecteur: { poste: candidat.poste, candidatId: candidat.id },
      signerToutParapheur: true,
    })
    expect(etat.directeurs).toHaveLength(1)
    expect(etat.directeurs![0]!.id).toBe(candidat.id)
    expect(etat.directeurs![0]!.moisEmbauche).toBe(migre.meta.mois)
    expect(etat.candidatsDirecteursDuMois).toHaveLength(9) // 3 postes restent vacants
    // Salaires nets dès le mois du recrutement ; les charges du directeur rejoignent le pli
    // DSN de la paie du mois, décaissé au tour suivant une fois signé (Guichet réel).
    expect(ligne(rapport.decaissements, 'Salaires nets — directeurs')).toBeDefined()
    const pliDSNAvant = migre.guichet!.declarations.find((d) => d.type === 'DSN')
    const pliDSNApres = etat.guichet!.declarations.find((d) => d.type === 'DSN')
    expect(pliDSNApres).toBeDefined()
    expect(pliDSNApres!.montantPreRempli).toBeGreaterThan(pliDSNAvant?.montantPreRempli ?? 0)
    const tourSuivant = resoudreTour(etat, { signerToutParapheur: true })
    expect(ligne(tourSuivant.rapport.decaissements, 'URSSAF — cotisations DSN')).toBeDefined()
  })

  it('DEPART_DIRECTEUR (événement) : le directeur du poste est retiré de l’organigramme', () => {
    const directeur: Directeur = {
      id: 'dir-test',
      poste: 'COMMERCIAL',
      nom: 'Sonia Verdier',
      brutMensuel: 7_000,
      competence: 0.8,
      moisEmbauche: 1,
    }
    const avecDirecteur: EtatPartie = {
      ...etatMigre(),
      directeurs: [directeur],
      evenementsEnAttente: [{ evenementId: 'depart-bras-droit', moisTirage: 1 }],
    }
    const { etat } = resoudreTour(avecDirecteur, {
      reponsesEvenements: { 'depart-bras-droit': 1 }, // « accepter le départ » ⇒ DEPART_DIRECTEUR
    })
    expect((etat.directeurs ?? []).some((d) => d.id === 'dir-test')).toBe(false)
  })
})

// ————————————————————————————————— Compat sauvegardes —————————————————————————————————

describe('compatibilité des sauvegardes P2/P3', () => {
  it('un état sans aucun champ acte III se charge et se joue 2 mois (réconciliation exacte)', () => {
    // Fixture « ancienne sauvegarde » : état P2/P3 strict, purgé des compteurs P4.
    const fixture = JSON.parse(JSON.stringify(partieBase())) as Record<string, unknown>
    const compteurs = fixture['compteurs'] as Record<string, unknown>
    delete compteurs['capitauxPropres']
    delete compteurs['masseSalarialeAnnee']
    delete compteurs['coutsVariablesAnnee']
    let etat = fixture as unknown as EtatPartie
    expect(etat.poolsETP).toBeUndefined()
    expect(etat.climatSocial).toBeUndefined()
    for (let i = 0; i < 2; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      expectClose(
        rapport.tresoFin,
        rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements,
        1e-6,
      )
      etat = suivant
    }
    expect(etat.meta.mois).toBe(3)
    expect(etat.gameOver).toBeNull()
  })
})
