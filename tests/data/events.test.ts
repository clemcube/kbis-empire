// Tests de complétude du pool d'événements actes I-V (comptage, tags, unicité, imposés).

import { describe, expect, it } from 'vitest'
import {
  EVENTS_ACTES_1_2,
  EVENTS_ACTE_3,
  EVENTS_ACTE_4,
  EVENTS_ACTE_5,
  EVENTS_TOUS,
  TIRAGE_EVENEMENTS,
} from '../../src/data/events'
import { ARCHETYPES } from '../../src/data/archetypes'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { GROWTH_2026 } from '../../src/data/growth2026'
import { COUNTRIES_2026 } from '../../src/data/countries2026'

const EVENEMENTS_IMPOSES = [
  'ctrl-urssaf',
  'client-mauvais-payeur',
  'panne-equipement',
  'avis-google-positif',
  'avis-google-negatif',
  'facturation-electronique',
  'ecom-taxe-colis',
  'denonciation-concurrent',
  'salon-professionnel',
  'canicule',
  'cyber-hameconnage',
  'degat-des-eaux',
  'client-au-black',
  'stagiaire-brillant',
  'article-presse-locale',
  'augmentation-loyer',
  'fournisseur-faillite',
  'maladie-fondateur',
  'remboursement-credit-impot',
  'cadeau-client',
  'vol-materiel',
] as const

function parId(id: string) {
  const def = EVENTS_ACTES_1_2.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool`).toBeDefined()
  return def!
}

describe('EVENTS_ACTES_1_2 — complétude du pool', () => {
  it('contient au moins 50 événements', () => {
    expect(EVENTS_ACTES_1_2.length).toBeGreaterThanOrEqual(50)
  })

  it('a des ids uniques (aucun doublon)', () => {
    const ids = EVENTS_ACTES_1_2.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('a un poids strictement positif pour chaque événement', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.poids, def.id).toBeGreaterThan(0)
    }
  })

  it('a un corps réel (≥ 40 caractères), un titre et un expéditeur non vides — zéro placeholder', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.corps.trim().length, def.id).toBeGreaterThanOrEqual(40)
      expect(def.titre.trim().length, def.id).toBeGreaterThan(0)
      expect(def.expediteur.trim().length, def.id).toBeGreaterThan(0)
      expect(def.corps.toLowerCase(), def.id).not.toContain('lorem')
      expect(def.corps, def.id).not.toContain('TODO')
    }
  })

  it('offre au moins un choix par événement, chacun avec un libellé', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.choix.length, def.id).toBeGreaterThanOrEqual(1)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, def.id).toBeGreaterThan(0)
      }
    }
  })

  it('contient tous les événements imposés par la spec, par id', () => {
    for (const id of EVENEMENTS_IMPOSES) {
      expect(
        EVENTS_ACTES_1_2.some((e) => e.id === id),
        `événement imposé « ${id} » manquant`,
      ).toBe(true)
    }
  })

  it('facturation-electronique : dateExacte 2026-09, unique, tous archétypes', () => {
    const def = parId('facturation-electronique')
    expect(def.tags.dateExacte).toBe('2026-09')
    expect(def.unique).toBe(true)
    expect(def.tags.archetypes).toBeUndefined()
  })

  it('un seul événement porte la dateExacte 2026-09', () => {
    const septembre = EVENTS_ACTES_1_2.filter((e) => e.tags.dateExacte === '2026-09')
    expect(septembre.map((e) => e.id)).toEqual(['facturation-electronique'])
  })

  it('ecom-taxe-colis : dédié e-commerce, unique, POSITIF (DEMANDE_MULT > 1 dans chaque choix)', () => {
    const def = parId('ecom-taxe-colis')
    expect(def.tags.archetypes).toEqual(['e-commerce-niche'])
    expect(def.unique).toBe(true)
    expect(def.negatif).toBe(false)
    for (const choix of def.choix) {
      const boost = choix.effets.find((e) => e.type === 'DEMANDE_MULT')
      expect(boost, `choix « ${choix.libelle} » sans DEMANDE_MULT`).toBeDefined()
      if (boost?.type === 'DEMANDE_MULT') expect(boost.facteur).toBeGreaterThan(1)
    }
  })

  it('denonciation-concurrent : réservé aux scores de légalité ≤ 70', () => {
    expect(parId('denonciation-concurrent').tags.scoreLegaliteMax).toBe(70)
  })

  it('chaque archétype (clés réelles de ARCHETYPES) a au moins un événement dédié', () => {
    for (const archetype of Object.keys(ARCHETYPES)) {
      const dedies = EVENTS_ACTES_1_2.filter((e) => e.tags.archetypes?.includes(archetype))
      expect(dedies.length, `aucun événement dédié pour « ${archetype} »`).toBeGreaterThanOrEqual(1)
    }
  })

  it('ne cible que les actes I-II, avec au moins un acte par événement', () => {
    for (const def of EVENTS_ACTES_1_2) {
      expect(def.tags.actes.length, def.id).toBeGreaterThanOrEqual(1)
      for (const acte of def.tags.actes) {
        expect([1, 2], def.id).toContain(acte)
      }
    }
  })

  it('a des effets bien formés : facteurs > 0, durées ≥ 1, ratios et montants cohérents', () => {
    for (const def of EVENTS_ACTES_1_2) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          switch (effet.type) {
            case 'DEMANDE_MULT':
            case 'COUT_MULT':
            case 'CAPACITE_MULT':
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CLIENT_RETARD':
              expect(effet.ratioFactures, def.id).toBeGreaterThan(0)
              expect(effet.ratioFactures, def.id).toBeLessThanOrEqual(1)
              expect(effet.joursRetard, def.id).toBeGreaterThan(0)
              break
            case 'DEPENSE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              expect(effet.libelle.trim().length, def.id).toBeGreaterThan(0)
              break
            case 'CA_DISSIMULE':
            case 'COTISATIONS_ELUDEES':
            case 'TVA_ELUDEE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              break
            default:
              break
          }
        }
      }
    }
  })

  it('porte les dilemmes de légalité attendus : contrôle, dissimulation, TVA', () => {
    const controleUrssaf = parId('ctrl-urssaf')
    expect(controleUrssaf.choix.some((c) => c.effets.some((e) => e.type === 'CONTROLE_URSSAF'))).toBe(true)

    const clientBlack = parId('client-au-black')
    expect(clientBlack.choix.some((c) => c.effets.some((e) => e.type === 'CA_DISSIMULE'))).toBe(true)

    const tva = parId('ami-comptable-tva')
    expect(tva.tags.regimesTVA).toEqual(['REEL_SIMPLIFIE', 'REEL_NORMAL'])
    expect(tva.choix.some((c) => c.effets.some((e) => e.type === 'TVA_ELUDEE'))).toBe(true)
  })

  it('expose des paramètres de tirage cohérents (distribution de probabilité valide)', () => {
    expect(TIRAGE_EVENEMENTS.probaZero).toBeGreaterThan(0)
    expect(TIRAGE_EVENEMENTS.probaUn).toBeGreaterThan(0)
    expect(TIRAGE_EVENEMENTS.probaZero + TIRAGE_EVENEMENTS.probaUn).toBeLessThanOrEqual(1)
    expect(TIRAGE_EVENEMENTS.maxParMois).toBe(2)
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe2).toBe(10)
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe3).toBe(50)
  })
})

// ————————————————————————————————— Acte III (P4) —————————————————————————————————

const EVENEMENTS_IMPOSES_ACTE_3 = [
  'cse-election-houleuse',
  'prudhommes-convocation',
  'nao-ouverture',
  'greve-transporteurs',
  'audit-cac-surprise',
  'cyber-rancon-groupe',
  'france-2030-subvention',
  'penurie-recrutement',
  'depart-bras-droit',
  'index-egalite-publication',
  'accident-travail',
  'inspection-travail',
  'demission-collective',
  'cse-budget-oeuvres-sociales',
  'incendie-mineur',
  'certification-qualite',
  'salon-international',
] as const

function parIdActe3(id: string) {
  const def = EVENTS_ACTE_3.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool acte III`).toBeDefined()
  return def!
}

describe('EVENTS_ACTE_3 — complétude du pool acte III', () => {
  it('contient au moins 30 événements, et le pool complet en compte au moins 100', () => {
    expect(EVENTS_ACTE_3.length).toBeGreaterThanOrEqual(30)
    expect(EVENTS_TOUS.length).toBeGreaterThanOrEqual(100)
    expect(EVENTS_TOUS.length).toBe(
      EVENTS_ACTES_1_2.length + EVENTS_ACTE_3.length + EVENTS_ACTE_4.length + EVENTS_ACTE_5.length,
    )
  })

  it('a des ids uniques sur le POOL COMPLET (aucune collision actes I-II ↔ acte III)', () => {
    const ids = EVENTS_TOUS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('contient tous les événements imposés par la spec acte III, par id', () => {
    for (const id of EVENEMENTS_IMPOSES_ACTE_3) {
      expect(
        EVENTS_ACTE_3.some((e) => e.id === id),
        `événement imposé « ${id} » manquant`,
      ).toBe(true)
    }
  })

  it("cible l'acte 3 (chaque événement l'inclut, aucun ne descend sous l'acte 2)", () => {
    for (const def of EVENTS_ACTE_3) {
      expect(def.tags.actes, def.id).toContain(3)
      for (const acte of def.tags.actes) {
        expect([2, 3], def.id).toContain(acte)
      }
    }
  })

  it('a un corps réel (≥ 40 caractères), un titre, un expéditeur et un poids > 0 — zéro placeholder', () => {
    for (const def of EVENTS_ACTE_3) {
      expect(def.corps.trim().length, def.id).toBeGreaterThanOrEqual(40)
      expect(def.titre.trim().length, def.id).toBeGreaterThan(0)
      expect(def.expediteur.trim().length, def.id).toBeGreaterThan(0)
      expect(def.corps.toLowerCase(), def.id).not.toContain('lorem')
      expect(def.corps, def.id).not.toContain('TODO')
      expect(def.poids, def.id).toBeGreaterThan(0)
    }
  })

  it('offre 2 à 3 choix réels par événement, chacun avec un libellé et au moins un effet', () => {
    for (const def of EVENTS_ACTE_3) {
      expect(def.choix.length, def.id).toBeGreaterThanOrEqual(2)
      expect(def.choix.length, def.id).toBeLessThanOrEqual(3)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, def.id).toBeGreaterThan(0)
        expect(choix.effets.length, `${def.id} : choix « ${choix.libelle} » sans effet`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it("n'utilise aucune dateExacte (le seul rendez-vous daté du pool reste 2026-09, actes I-II)", () => {
    for (const def of EVENTS_ACTE_3) {
      expect(def.tags.dateExacte, def.id).toBeUndefined()
    }
    const septembre = EVENTS_TOUS.filter((e) => e.tags.dateExacte === '2026-09')
    expect(septembre.map((e) => e.id)).toEqual(['facturation-electronique'])
  })

  it('nao-ouverture : réservé aux effectifs ≥ 50, acte 3 uniquement', () => {
    const def = parIdActe3('nao-ouverture')
    expect(def.tags.effectifMin).toBe(50)
    expect(def.tags.actes).toEqual([3])
  })

  it('cse-election-houleuse : réservé aux effectifs ≥ 11 (le CSE naît en acte II)', () => {
    expect(parIdActe3('cse-election-houleuse').tags.effectifMin).toBe(11)
  })

  it('audit-cac-surprise : chaque choix déclenche la résolution AUDIT_CAC', () => {
    for (const choix of parIdActe3('audit-cac-surprise').choix) {
      expect(
        choix.effets.some((e) => e.type === 'AUDIT_CAC'),
        `choix « ${choix.libelle} » sans AUDIT_CAC`,
      ).toBe(true)
    }
  })

  it('depart-bras-droit : au moins un choix retire le directeur commercial', () => {
    const def = parIdActe3('depart-bras-droit')
    expect(
      def.choix.some((c) => c.effets.some((e) => e.type === 'DEPART_DIRECTEUR' && e.poste === 'COMMERCIAL')),
    ).toBe(true)
  })

  it("france-2030-subvention : la subvention respecte les bornes légales de LEGAL_FR_2026", () => {
    const def = parIdActe3('france-2030-subvention')
    const { subventionMin, subventionMax } = LEGAL_FR_2026.aidesCreateur.france2030
    const subventions = def.choix.flatMap((c) => c.effets.filter((e) => e.type === 'SUBVENTION'))
    expect(subventions.length).toBeGreaterThanOrEqual(1)
    for (const effet of subventions) {
      if (effet.type !== 'SUBVENTION') continue
      expect(effet.montant).toBeGreaterThanOrEqual(subventionMin)
      expect(effet.montant).toBeLessThanOrEqual(subventionMax)
    }
  })

  it('cyber-rancon-groupe : porte le vrai dilemme payer / porter plainte', () => {
    const def = parIdActe3('cyber-rancon-groupe')
    const payer = def.choix.find((c) => c.effets.some((e) => e.type === 'TRESO_DELTA' && e.montant < 0))
    const plainte = def.choix.find((c) => c.effets.some((e) => e.type === 'SCORE_LEGALITE_DELTA' && e.delta > 0))
    expect(payer, 'aucun choix « payer la rançon »').toBeDefined()
    expect(plainte, 'aucun choix « porter plainte »').toBeDefined()
    expect(payer!.effets.some((e) => e.type === 'SCORE_LEGALITE_DELTA' && e.delta < 0)).toBe(true)
  })

  it('a des effets bien formés, nouveaux types compris (GREVE bornée, SUBVENTION > 0, climat borné)', () => {
    for (const def of EVENTS_ACTE_3) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          switch (effet.type) {
            case 'DEMANDE_MULT':
            case 'COUT_MULT':
            case 'CAPACITE_MULT':
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CLIENT_RETARD':
              expect(effet.ratioFactures, def.id).toBeGreaterThan(0)
              expect(effet.ratioFactures, def.id).toBeLessThanOrEqual(1)
              expect(effet.joursRetard, def.id).toBeGreaterThan(0)
              break
            case 'DEPENSE':
            case 'SUBVENTION':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              expect(effet.libelle.trim().length, def.id).toBeGreaterThan(0)
              break
            case 'CLIMAT_SOCIAL_DELTA':
              expect(effet.delta, def.id).not.toBe(0)
              expect(Math.abs(effet.delta), def.id).toBeLessThanOrEqual(30)
              break
            case 'GREVE':
              expect(effet.joursParMois, def.id).toBeGreaterThanOrEqual(1)
              expect(effet.joursParMois, def.id).toBeLessThanOrEqual(30)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CA_DISSIMULE':
            case 'COTISATIONS_ELUDEES':
            case 'TVA_ELUDEE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              break
            default:
              break
          }
        }
      }
    }
  })

  it("mobilise les nouveaux effets acte III : climat social, grève, départ de directeur, subvention, audit CAC", () => {
    const types = new Set(
      EVENTS_ACTE_3.flatMap((def) => def.choix.flatMap((c) => c.effets.map((e) => e.type))),
    )
    for (const attendu of ['CLIMAT_SOCIAL_DELTA', 'GREVE', 'DEPART_DIRECTEUR', 'SUBVENTION', 'AUDIT_CAC'] as const) {
      expect(types.has(attendu), `aucun événement n'utilise ${attendu}`).toBe(true)
    }
  })
})

// ————————————————————————————————— Acte IV (P5) —————————————————————————————————

const EVENEMENTS_IMPOSES_ACTE_4 = [
  'banquier-affaires-cible',
  'gap-passif-revele',
  'bris-covenant-pool',
  'controle-concentrations',
  'guerre-prix-fonds-predateur',
  'incendie-usine',
  'demarchage-fonds-lbo',
  'depart-groupe-concurrent',
  'fraude-dirigeant-filiale',
  'fusion-si-derape',
  'audit-fiscal-groupe',
  'management-fees-contestees',
  'reprise-a-la-barre',
  'comite-groupe-comptes',
  'refinancement-opportun',
] as const

function parIdActe4(id: string) {
  const def = EVENTS_ACTE_4.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool acte IV`).toBeDefined()
  return def!
}

describe('EVENTS_ACTE_4 — complétude du pool acte IV', () => {
  it('contient au moins 25 événements, et le pool complet en compte au moins 128', () => {
    expect(EVENTS_ACTE_4.length).toBeGreaterThanOrEqual(25)
    expect(EVENTS_TOUS.length).toBeGreaterThanOrEqual(128)
  })

  it('a des ids uniques sur le POOL COMPLET (aucune collision entre les trois pools)', () => {
    const ids = EVENTS_TOUS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('contient tous les événements imposés par la spec acte IV, par id', () => {
    for (const id of EVENEMENTS_IMPOSES_ACTE_4) {
      expect(
        EVENTS_ACTE_4.some((e) => e.id === id),
        `événement imposé « ${id} » manquant`,
      ).toBe(true)
    }
  })

  it("cible l'acte 4 (chaque événement l'inclut, aucun ne descend sous l'acte 3)", () => {
    for (const def of EVENTS_ACTE_4) {
      expect(def.tags.actes, def.id).toContain(4)
      for (const acte of def.tags.actes) {
        expect([3, 4], def.id).toContain(acte)
      }
    }
  })

  it('a un corps réel (≥ 40 caractères), un titre, un expéditeur et un poids > 0 — zéro placeholder', () => {
    for (const def of EVENTS_ACTE_4) {
      expect(def.corps.trim().length, def.id).toBeGreaterThanOrEqual(40)
      expect(def.titre.trim().length, def.id).toBeGreaterThan(0)
      expect(def.expediteur.trim().length, def.id).toBeGreaterThan(0)
      expect(def.corps.toLowerCase(), def.id).not.toContain('lorem')
      expect(def.corps, def.id).not.toContain('TODO')
      expect(def.poids, def.id).toBeGreaterThan(0)
    }
  })

  it('offre 2 à 3 choix réels par événement, chacun avec un libellé et au moins un effet', () => {
    for (const def of EVENTS_ACTE_4) {
      expect(def.choix.length, def.id).toBeGreaterThanOrEqual(2)
      expect(def.choix.length, def.id).toBeLessThanOrEqual(3)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, def.id).toBeGreaterThan(0)
        expect(choix.effets.length, `${def.id} : choix « ${choix.libelle} » sans effet`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it("n'utilise aucune dateExacte (le seul rendez-vous daté du pool complet reste 2026-09)", () => {
    for (const def of EVENTS_ACTE_4) {
      expect(def.tags.dateExacte, def.id).toBeUndefined()
    }
    const septembre = EVENTS_TOUS.filter((e) => e.tags.dateExacte === '2026-09')
    expect(septembre.map((e) => e.id)).toEqual(['facturation-electronique'])
  })

  it('les événements de vie de GROUPE portent le tag groupeRequis (GAP, covenant, fisc de groupe…)', () => {
    for (const id of [
      'gap-passif-revele',
      'bris-covenant-pool',
      'controle-concentrations',
      'fraude-dirigeant-filiale',
      'fusion-si-derape',
      'audit-fiscal-groupe',
      'management-fees-contestees',
      'comite-groupe-comptes',
      'refinancement-opportun',
      'earn-out-conteste',
      'harmonisation-statuts-filiale',
      'consolidation-retraitements',
      'integration-fiscale-option',
      'agence-notation-perspective',
    ]) {
      expect(parIdActe4(id).tags.groupeRequis, id).toBe(true)
    }
  })

  it("laisse SANS groupeRequis les événements qui amorcent le groupe (cible M&A, LBO, reprise à la barre…)", () => {
    for (const id of ['banquier-affaires-cible', 'demarchage-fonds-lbo', 'reprise-a-la-barre', 'guerre-prix-fonds-predateur', 'incendie-usine']) {
      expect(parIdActe4(id).tags.groupeRequis, id).toBeUndefined()
    }
  })

  it('banquier-affaires-cible : au moins un choix déclenche CIBLE_MA_SURGIT, et un refus ne le fait pas', () => {
    const def = parIdActe4('banquier-affaires-cible')
    expect(def.choix.some((c) => c.effets.some((e) => e.type === 'CIBLE_MA_SURGIT'))).toBe(true)
    expect(def.choix.some((c) => c.effets.every((e) => e.type !== 'CIBLE_MA_SURGIT'))).toBe(true)
  })

  it('gap-passif-revele : chaque choix active la garantie, passifPct dans ]0 ; 1]', () => {
    const def = parIdActe4('gap-passif-revele')
    for (const choix of def.choix) {
      const gap = choix.effets.find((e) => e.type === 'GAP_ACTIVEE')
      expect(gap, `choix « ${choix.libelle} » sans GAP_ACTIVEE`).toBeDefined()
      if (gap?.type === 'GAP_ACTIVEE') {
        expect(gap.passifPct).toBeGreaterThan(0)
        expect(gap.passifPct).toBeLessThanOrEqual(1)
      }
    }
  })

  it('bris-covenant-pool : chaque choix force le test de covenant (le pool ne lâche rien)', () => {
    for (const choix of parIdActe4('bris-covenant-pool').choix) {
      expect(
        choix.effets.some((e) => e.type === 'BRIS_COVENANT_TEST'),
        `choix « ${choix.libelle} » sans BRIS_COVENANT_TEST`,
      ).toBe(true)
    }
  })

  it('guerre-prix-fonds-predateur : chaque choix subit la guerre des prix (facteur < 1, durée ≥ 1)', () => {
    for (const choix of parIdActe4('guerre-prix-fonds-predateur').choix) {
      const guerre = choix.effets.find((e) => e.type === 'GUERRE_DES_PRIX')
      expect(guerre, `choix « ${choix.libelle} » sans GUERRE_DES_PRIX`).toBeDefined()
      if (guerre?.type === 'GUERRE_DES_PRIX') {
        expect(guerre.facteurPrixConcurrents).toBeGreaterThan(0)
        expect(guerre.facteurPrixConcurrents).toBeLessThan(1)
        expect(guerre.moisDuree).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('incendie-usine : chaque choix coûte cher (DEPENSE) et ampute la capacité (CAPACITE_MULT < 1)', () => {
    for (const choix of parIdActe4('incendie-usine').choix) {
      const depense = choix.effets.find((e) => e.type === 'DEPENSE')
      const capacite = choix.effets.find((e) => e.type === 'CAPACITE_MULT')
      expect(depense, `choix « ${choix.libelle} » sans DEPENSE`).toBeDefined()
      expect(capacite, `choix « ${choix.libelle} » sans CAPACITE_MULT`).toBeDefined()
      if (depense?.type === 'DEPENSE') expect(depense.montant).toBeGreaterThanOrEqual(100_000)
      if (capacite?.type === 'CAPACITE_MULT') expect(capacite.facteur).toBeLessThan(1)
    }
  })

  it('audit-fiscal-groupe : chaque choix déclenche CONTROLE_FISCAL', () => {
    for (const choix of parIdActe4('audit-fiscal-groupe').choix) {
      expect(
        choix.effets.some((e) => e.type === 'CONTROLE_FISCAL'),
        `choix « ${choix.libelle} » sans CONTROLE_FISCAL`,
      ).toBe(true)
    }
  })

  it('management-fees-contestees : mobilise SCORE_LEGALITE_DELTA et DEPENSE, comme imposé', () => {
    const def = parIdActe4('management-fees-contestees')
    const types = new Set(def.choix.flatMap((c) => c.effets.map((e) => e.type)))
    expect(types.has('SCORE_LEGALITE_DELTA')).toBe(true)
    expect(types.has('DEPENSE')).toBe(true)
  })

  it('depart-groupe-concurrent et debauchage-daf : au moins un choix vide le poste de direction', () => {
    expect(
      parIdActe4('depart-groupe-concurrent').choix.some((c) =>
        c.effets.some((e) => e.type === 'DEPART_DIRECTEUR' && e.poste === 'COMMERCIAL'),
      ),
    ).toBe(true)
    expect(
      parIdActe4('debauchage-daf').choix.some((c) =>
        c.effets.some((e) => e.type === 'DEPART_DIRECTEUR' && e.poste === 'FINANCE'),
      ),
    ).toBe(true)
  })

  it('a des effets bien formés, nouveaux types compris (GAP borné, guerre des prix bornée)', () => {
    for (const def of EVENTS_ACTE_4) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          switch (effet.type) {
            case 'DEMANDE_MULT':
            case 'COUT_MULT':
            case 'CAPACITE_MULT':
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CLIENT_RETARD':
              expect(effet.ratioFactures, def.id).toBeGreaterThan(0)
              expect(effet.ratioFactures, def.id).toBeLessThanOrEqual(1)
              expect(effet.joursRetard, def.id).toBeGreaterThan(0)
              break
            case 'DEPENSE':
            case 'SUBVENTION':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              expect(effet.libelle.trim().length, def.id).toBeGreaterThan(0)
              break
            case 'CLIMAT_SOCIAL_DELTA':
              expect(effet.delta, def.id).not.toBe(0)
              expect(Math.abs(effet.delta), def.id).toBeLessThanOrEqual(30)
              break
            case 'GREVE':
              expect(effet.joursParMois, def.id).toBeGreaterThanOrEqual(1)
              expect(effet.joursParMois, def.id).toBeLessThanOrEqual(30)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'GAP_ACTIVEE':
              expect(effet.passifPct, def.id).toBeGreaterThan(0)
              expect(effet.passifPct, def.id).toBeLessThanOrEqual(1)
              break
            case 'GUERRE_DES_PRIX':
              expect(effet.facteurPrixConcurrents, def.id).toBeGreaterThan(0)
              expect(effet.facteurPrixConcurrents, def.id).toBeLessThan(1)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CA_DISSIMULE':
            case 'COTISATIONS_ELUDEES':
            case 'TVA_ELUDEE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              break
            default:
              break
          }
        }
      }
    }
  })

  it('mobilise les quatre nouveaux effets acte IV : cible M&A, GAP, bris de covenant, guerre des prix', () => {
    const types = new Set(
      EVENTS_ACTE_4.flatMap((def) => def.choix.flatMap((c) => c.effets.map((e) => e.type))),
    )
    for (const attendu of ['CIBLE_MA_SURGIT', 'GAP_ACTIVEE', 'BRIS_COVENANT_TEST', 'GUERRE_DES_PRIX'] as const) {
      expect(types.has(attendu), `aucun événement n'utilise ${attendu}`).toBe(true)
    }
  })

  it("le seuil d'acte 4 du tirage est aligné sur le jalon ETI (250) et exporté", () => {
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe4).toBe(250)
    expect(GROWTH_2026.seuils.s250.eti).toBe(true)
  })
})

// ————————————————————————————————— Acte V (P8) —————————————————————————————————

const EVENEMENTS_IMPOSES_ACTE_5 = [
  'opa-hostile-concurrent',
  'profit-warning-board',
  'controle-pilier2',
  'cbam-fin-quotas-gratuits',
  'enquete-journalistique-internationale',
  'choc-change-dollar',
  'controle-prix-transfert',
  'embargo-export',
  'greve-filiale-etrangere',
  'convocation-amf-communication',
  'delit-initie-cadre',
  'activiste-spin-off',
  'fondation-sommee-expliquer',
  'notation-esg-degradee',
  'data-center-souverainete',
  'taxe-gafa-pays-tiers',
  'rappel-produit-mondial',
] as const

const CODES_PAYS = Object.keys(COUNTRIES_2026)

function parIdActe5(id: string) {
  const def = EVENTS_ACTE_5.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool acte V`).toBeDefined()
  return def!
}

describe('EVENTS_ACTE_5 — complétude du pool acte V', () => {
  it('contient au moins 32 événements, et le pool complet en compte au moins 162', () => {
    expect(EVENTS_ACTE_5.length).toBeGreaterThanOrEqual(32)
    expect(EVENTS_TOUS.length).toBeGreaterThanOrEqual(162)
  })

  it('a des ids uniques sur le POOL COMPLET (aucune collision entre les quatre pools)', () => {
    const ids = EVENTS_TOUS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('contient tous les événements imposés par la spec acte V, par id', () => {
    for (const id of EVENEMENTS_IMPOSES_ACTE_5) {
      expect(
        EVENTS_ACTE_5.some((e) => e.id === id),
        `événement imposé « ${id} » manquant`,
      ).toBe(true)
    }
  })

  it("cible l'acte 5 (chaque événement l'inclut, aucun ne descend sous l'acte 4)", () => {
    for (const def of EVENTS_ACTE_5) {
      expect(def.tags.actes, def.id).toContain(5)
      for (const acte of def.tags.actes) {
        expect([4, 5], def.id).toContain(acte)
      }
    }
  })

  it('a un corps réel (≥ 40 caractères), un titre, un expéditeur et un poids > 0 — zéro placeholder', () => {
    for (const def of EVENTS_ACTE_5) {
      expect(def.corps.trim().length, def.id).toBeGreaterThanOrEqual(40)
      expect(def.titre.trim().length, def.id).toBeGreaterThan(0)
      expect(def.expediteur.trim().length, def.id).toBeGreaterThan(0)
      expect(def.corps.toLowerCase(), def.id).not.toContain('lorem')
      expect(def.corps, def.id).not.toContain('TODO')
      expect(def.poids, def.id).toBeGreaterThan(0)
    }
  })

  it('offre 2 à 3 choix réels par événement, chacun avec un libellé et au moins un effet', () => {
    for (const def of EVENTS_ACTE_5) {
      expect(def.choix.length, def.id).toBeGreaterThanOrEqual(2)
      expect(def.choix.length, def.id).toBeLessThanOrEqual(3)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, def.id).toBeGreaterThan(0)
        expect(choix.effets.length, `${def.id} : choix « ${choix.libelle} » sans effet`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it("n'utilise aucune dateExacte (le seul rendez-vous daté du pool complet reste 2026-09)", () => {
    for (const def of EVENTS_ACTE_5) {
      expect(def.tags.dateExacte, def.id).toBeUndefined()
    }
    const septembre = EVENTS_TOUS.filter((e) => e.tags.dateExacte === '2026-09')
    expect(septembre.map((e) => e.id)).toEqual(['facturation-electronique'])
  })

  it('les événements de vie INTERNATIONALE portent le tag filialesEtrangeresRequises', () => {
    for (const id of [
      'controle-pilier2',
      'controle-prix-transfert',
      'documentation-prix-transfert',
      'retenue-source-dividendes',
      'choc-change-dollar',
      'choc-change-zloty',
      'embargo-export',
      'greve-filiale-etrangere',
      'couverture-change-comite',
      'comite-entreprise-europeen',
    ]) {
      expect(parIdActe5(id).tags.filialesEtrangeresRequises, id).toBe(true)
    }
  })

  it('laisse SANS filialesEtrangeresRequises les événements de place et de marché domestique', () => {
    for (const id of [
      'opa-hostile-concurrent',
      'convocation-amf-communication',
      'profit-warning-board',
      'activiste-spin-off',
      'delit-initie-cadre',
      'enquete-journalistique-internationale',
      'rappel-produit-mondial',
      'cbam-fin-quotas-gratuits',
    ]) {
      expect(parIdActe5(id).tags.filialesEtrangeresRequises, id).toBeUndefined()
    }
  })

  it("opa-hostile-concurrent : chaque choix pose le flag OPA_HOSTILE_LANCEE (l'offre est déposée quoi qu'on fasse)", () => {
    for (const choix of parIdActe5('opa-hostile-concurrent').choix) {
      expect(
        choix.effets.some((e) => e.type === 'OPA_HOSTILE_LANCEE'),
        `choix « ${choix.libelle} » sans OPA_HOSTILE_LANCEE`,
      ).toBe(true)
    }
  })

  it("opa-hostile-concurrent : le corps désigne le seuil d'offre obligatoire SANS le chiffrer (absent des données — R8)", () => {
    const def = parIdActe5('opa-hostile-concurrent')
    expect(def.corps).toContain('seuil')
    expect(def.corps).not.toContain('30')
  })

  it('profit-warning-board : chaque choix pose PROFIT_WARNING_EXIGE (le board ne lâche rien)', () => {
    for (const choix of parIdActe5('profit-warning-board').choix) {
      expect(
        choix.effets.some((e) => e.type === 'PROFIT_WARNING_EXIGE'),
        `choix « ${choix.libelle} » sans PROFIT_WARNING_EXIGE`,
      ).toBe(true)
    }
  })

  it('controle-pilier2 et controle-prix-transfert : chaque choix déclenche le contrôle correspondant', () => {
    for (const choix of parIdActe5('controle-pilier2').choix) {
      expect(
        choix.effets.some((e) => e.type === 'CONTROLE_PILIER2'),
        `choix « ${choix.libelle} » sans CONTROLE_PILIER2`,
      ).toBe(true)
    }
    for (const choix of parIdActe5('controle-prix-transfert').choix) {
      expect(
        choix.effets.some((e) => e.type === 'CONTROLE_PRIX_TRANSFERT'),
        `choix « ${choix.libelle} » sans CONTROLE_PRIX_TRANSFERT`,
      ).toBe(true)
    }
  })

  it('chocs de change : chaque choix porte un CHOC_CHANGE borné, sur un des 9 pays des données', () => {
    for (const id of ['choc-change-dollar', 'choc-change-zloty']) {
      for (const choix of parIdActe5(id).choix) {
        const choc = choix.effets.find((e) => e.type === 'CHOC_CHANGE')
        expect(choc, `${id} : choix « ${choix.libelle} » sans CHOC_CHANGE`).toBeDefined()
        if (choc?.type === 'CHOC_CHANGE') {
          expect(CODES_PAYS, id).toContain(choc.pays)
          expect(choc.facteur, id).toBeGreaterThan(0)
          expect(choc.facteur, id).toBeLessThanOrEqual(2)
          expect(choc.facteur, id).not.toBe(1)
          expect(choc.moisDuree, id).toBeGreaterThanOrEqual(1)
        }
      }
    }
  })

  it("embargo-export : chaque choix pose l'EMBARGO_PAYS (pays valide, durée ≥ 1) et le contournement coûte cher en légalité", () => {
    const def = parIdActe5('embargo-export')
    for (const choix of def.choix) {
      const embargo = choix.effets.find((e) => e.type === 'EMBARGO_PAYS')
      expect(embargo, `choix « ${choix.libelle} » sans EMBARGO_PAYS`).toBeDefined()
      if (embargo?.type === 'EMBARGO_PAYS') {
        expect(CODES_PAYS).toContain(embargo.pays)
        expect(embargo.moisDuree).toBeGreaterThanOrEqual(1)
      }
    }
    const contournement = def.choix.find((c) =>
      c.effets.some((e) => e.type === 'SCORE_LEGALITE_DELTA' && e.delta <= -10),
    )
    expect(contournement, 'aucun choix de contournement lourdement pénalisé').toBeDefined()
    expect(contournement!.effets.some((e) => e.type === 'TRESO_DELTA' && e.montant > 0)).toBe(true)
  })

  it('greve-filiale-etrangere : au moins un choix déclenche une GREVE réelle', () => {
    expect(
      parIdActe5('greve-filiale-etrangere').choix.some((c) => c.effets.some((e) => e.type === 'GREVE')),
    ).toBe(true)
  })

  it('delit-initie-cadre : au moins un choix vide le poste FINANCE', () => {
    expect(
      parIdActe5('delit-initie-cadre').choix.some((c) =>
        c.effets.some((e) => e.type === 'DEPART_DIRECTEUR' && e.poste === 'FINANCE'),
      ),
    ).toBe(true)
  })

  it("rappel-produit-mondial : chaque choix ampute la demande, et l'attentisme coûte la légalité", () => {
    const def = parIdActe5('rappel-produit-mondial')
    for (const choix of def.choix) {
      const demande = choix.effets.find((e) => e.type === 'DEMANDE_MULT')
      expect(demande, `choix « ${choix.libelle} » sans DEMANDE_MULT`).toBeDefined()
      if (demande?.type === 'DEMANDE_MULT') expect(demande.facteur).toBeLessThan(1)
    }
    expect(
      def.choix.some((c) => c.effets.some((e) => e.type === 'SCORE_LEGALITE_DELTA' && e.delta <= -10)),
    ).toBe(true)
  })

  it('retenue-source-dividendes : le dividende encaissé est NET de la retenue conventionnelle (COUNTRIES_2026.MA)', () => {
    const def = parIdActe5('retenue-source-dividendes')
    const encaissement = def.choix.flatMap((c) => c.effets).find((e) => e.type === 'TRESO_DELTA')
    expect(encaissement).toBeDefined()
    if (encaissement?.type === 'TRESO_DELTA') {
      const retenue = COUNTRIES_2026.MA.retenueSourceDividendesVersFR
      expect(retenue).toBeGreaterThan(0)
      // brut reconstitué = net / (1 − retenue) : le net doit correspondre à un brut entier de design
      const brutReconstitue = encaissement.montant / (1 - retenue)
      expect(Math.abs(brutReconstitue - Math.round(brutReconstitue))).toBeLessThanOrEqual(1)
      expect(encaissement.montant).toBeLessThan(brutReconstitue)
    }
  })

  it('relocalisation-subventionnee : la subvention respecte les bornes France 2030 de LEGAL_FR_2026', () => {
    const def = parIdActe5('relocalisation-subventionnee')
    const { subventionMin, subventionMax } = LEGAL_FR_2026.aidesCreateur.france2030
    const subventions = def.choix.flatMap((c) => c.effets.filter((e) => e.type === 'SUBVENTION'))
    expect(subventions.length).toBeGreaterThanOrEqual(1)
    for (const effet of subventions) {
      if (effet.type !== 'SUBVENTION') continue
      expect(effet.montant).toBeGreaterThanOrEqual(subventionMin)
      expect(effet.montant).toBeLessThanOrEqual(subventionMax)
    }
  })

  it('a des effets bien formés, nouveaux types compris (chocs bornés, embargos datés)', () => {
    for (const def of EVENTS_ACTE_5) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          switch (effet.type) {
            case 'DEMANDE_MULT':
            case 'COUT_MULT':
            case 'CAPACITE_MULT':
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CLIENT_RETARD':
              expect(effet.ratioFactures, def.id).toBeGreaterThan(0)
              expect(effet.ratioFactures, def.id).toBeLessThanOrEqual(1)
              expect(effet.joursRetard, def.id).toBeGreaterThan(0)
              break
            case 'DEPENSE':
            case 'SUBVENTION':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              expect(effet.libelle.trim().length, def.id).toBeGreaterThan(0)
              break
            case 'CLIMAT_SOCIAL_DELTA':
              expect(effet.delta, def.id).not.toBe(0)
              expect(Math.abs(effet.delta), def.id).toBeLessThanOrEqual(30)
              break
            case 'GREVE':
              expect(effet.joursParMois, def.id).toBeGreaterThanOrEqual(1)
              expect(effet.joursParMois, def.id).toBeLessThanOrEqual(30)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'GAP_ACTIVEE':
              expect(effet.passifPct, def.id).toBeGreaterThan(0)
              expect(effet.passifPct, def.id).toBeLessThanOrEqual(1)
              break
            case 'GUERRE_DES_PRIX':
              expect(effet.facteurPrixConcurrents, def.id).toBeGreaterThan(0)
              expect(effet.facteurPrixConcurrents, def.id).toBeLessThan(1)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CHOC_CHANGE':
              expect(CODES_PAYS, def.id).toContain(effet.pays)
              expect(effet.facteur, def.id).toBeGreaterThan(0)
              expect(effet.facteur, def.id).toBeLessThanOrEqual(2)
              expect(effet.facteur, def.id).not.toBe(1)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'EMBARGO_PAYS':
              expect(CODES_PAYS, def.id).toContain(effet.pays)
              expect(effet.moisDuree, def.id).toBeGreaterThanOrEqual(1)
              break
            case 'CA_DISSIMULE':
            case 'COTISATIONS_ELUDEES':
            case 'TVA_ELUDEE':
              expect(effet.montant, def.id).toBeGreaterThan(0)
              break
            default:
              break
          }
        }
      }
    }
  })

  it('mobilise les six nouveaux effets acte V : OPA, profit warning, Pilier 2, prix de transfert, choc de change, embargo', () => {
    const types = new Set(
      EVENTS_ACTE_5.flatMap((def) => def.choix.flatMap((c) => c.effets.map((e) => e.type))),
    )
    for (const attendu of [
      'OPA_HOSTILE_LANCEE',
      'PROFIT_WARNING_EXIGE',
      'CONTROLE_PILIER2',
      'CONTROLE_PRIX_TRANSFERT',
      'CHOC_CHANGE',
      'EMBARGO_PAYS',
    ] as const) {
      expect(types.has(attendu), `aucun événement n'utilise ${attendu}`).toBe(true)
    }
  })

  it("le seuil d'acte 5 du tirage est aligné sur le critère d'effectif CSRD / jalon s1000, et exporté", () => {
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe5).toBe(GROWTH_2026.seuils.csrd.employes)
    expect(TIRAGE_EVENEMENTS.seuilEffectifActe5).toBe(1000)
  })
})

// ————————————————————————————————— P8 — pool 200+ —————————————————————————————————

const NOUVEAUX_P8 = [
  // Actes I-II — la vie déclarative (écho du Guichet réel)
  'urssaf-relance-bienveillante',
  'dgfip-coherence-train-vie',
  'urssaf-felicitations-annee-modele',
  'dgfip-degrevement-inattendu',
  'teleservice-nouvelle-interface',
  'guichet-unique-maintenance',
  'mediateur-urssaf-dossier',
  'donneur-ordre-attestations-express',
  // Actes I-II — saisonnalité & vie locale
  'braderie-annuelle',
  'canicule-episode-tardif',
  'greve-interpro-nationale',
  'reseau-chaleur-centre-ville',
  'fete-musique-terrasses',
  'rentree-scolaire-budget',
  'festival-friche-voisine',
  'coupure-electricite-programmee',
  // Actes I-II — rééquilibrage des archétypes sous-dotés
  'laser-certification-aero',
  'plombier-vague-de-gel',
  'marketplace-faux-avis',
  'green-agrement-eco-organisme',
  'agro-gel-tardif',
  'jeuvideo-selection-festival',
  // Acte III — vie sociale
  'medecine-travail-rattrapage',
  'formation-securite-obligatoire',
  'ergonome-rapport-tms',
  'semaine-quatre-jours-pilote',
  'barometre-social-restitution',
  'signalement-alerte-interne',
  // Acte III — vie commerciale
  'appel-offres-departement',
  'grand-compte-plan-progres',
  'salon-regional-pavillon',
  'centrale-achat-referencement',
  'client-historique-rachete',
  'trophee-entreprise-annee',
  'cgv-obsoletes-litige',
  // Acte IV — vie de groupe
  'comite-groupe-constitution',
  'centrale-achats-interne',
  'filiale-debauche-siege',
  'universite-interne-groupe',
  'marque-ombrelle-groupe',
  'politique-voyages-groupe',
  'filiales-reporting-suffocant',
] as const

/** Types d'effets EXISTANTS du moteur (union EffetEvenement de eventEngine) — le lot P8 est
 * 100 % data : aucun événement ne doit mobiliser un effet inventé. */
const TYPES_EFFETS_CONNUS = new Set([
  'TRESO_DELTA',
  'TRESO_DELTA_PCT_CA_ANNUEL',
  'REPUTATION_DELTA',
  'ENERGIE_DELTA',
  'SCORE_LEGALITE_DELTA',
  'DEMANDE_MULT',
  'COUT_MULT',
  'CAPACITE_MULT',
  'CLIENT_RETARD',
  'DEPENSE',
  'CA_DISSIMULE',
  'COTISATIONS_ELUDEES',
  'TVA_ELUDEE',
  'CONTROLE_URSSAF',
  'CONTROLE_FISCAL',
  'CLIMAT_SOCIAL_DELTA',
  'GREVE',
  'DEPART_DIRECTEUR',
  'SUBVENTION',
  'AUDIT_CAC',
  'CIBLE_MA_SURGIT',
  'GAP_ACTIVEE',
  'BRIS_COVENANT_TEST',
  'GUERRE_DES_PRIX',
  'OPA_HOSTILE_LANCEE',
  'PROFIT_WARNING_EXIGE',
  'CONTROLE_PILIER2',
  'CONTROLE_PRIX_TRANSFERT',
  'CHOC_CHANGE',
  'EMBARGO_PAYS',
])

function parIdTous(id: string) {
  const def = EVENTS_TOUS.find((e) => e.id === id)
  expect(def, `événement « ${id} » absent du pool complet`).toBeDefined()
  return def!
}

describe('P8 — pool 200+ et rééquilibrage', () => {
  it('le pool complet compte au moins 204 événements (objectif spec 200+)', () => {
    expect(EVENTS_TOUS.length).toBeGreaterThanOrEqual(204)
  })

  it('a des ids uniques sur le POOL COMPLET (aucune collision entre les cinq pools)', () => {
    const ids = EVENTS_TOUS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('les 42 nouveaux événements P8 sont présents, avec 2 à 3 choix portant chacun au moins un effet', () => {
    expect(NOUVEAUX_P8.length).toBeGreaterThanOrEqual(40)
    for (const id of NOUVEAUX_P8) {
      const def = parIdTous(id)
      expect(def.choix.length, id).toBeGreaterThanOrEqual(2)
      expect(def.choix.length, id).toBeLessThanOrEqual(3)
      for (const choix of def.choix) {
        expect(choix.libelle.trim().length, id).toBeGreaterThan(0)
        expect(choix.effets.length, `${id} : choix « ${choix.libelle} » sans effet`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it("n'utilise que des types d'effets EXISTANTS du moteur (le lot P8 est 100 % data)", () => {
    for (const def of EVENTS_TOUS) {
      for (const choix of def.choix) {
        for (const effet of choix.effets) {
          expect(TYPES_EFFETS_CONNUS.has(effet.type), `${def.id} : effet inconnu « ${effet.type} »`).toBe(true)
        }
      }
    }
  })

  it('chaque archétype (clés réelles de ARCHETYPES) a au moins DEUX événements dédiés', () => {
    for (const archetype of Object.keys(ARCHETYPES)) {
      const dedies = EVENTS_TOUS.filter((e) => e.tags.archetypes?.includes(archetype))
      expect(dedies.length, `moins de 2 événements dédiés pour « ${archetype} »`).toBeGreaterThanOrEqual(2)
    }
  })

  it('dgfip-coherence-train-vie : réservé aux scores de légalité ≤ 60 (le train de vie ne trahit que les fraudeurs)', () => {
    const def = parIdTous('dgfip-coherence-train-vie')
    expect(def.tags.scoreLegaliteMax).toBe(60)
    expect(def.choix.every((c) => c.effets.some((e) => e.type === 'CONTROLE_FISCAL'))).toBe(true)
  })

  it('urssaf-felicitations-annee-modele : unique, positif, et chaque choix récompense la légalité', () => {
    const def = parIdTous('urssaf-felicitations-annee-modele')
    expect(def.unique).toBe(true)
    expect(def.negatif).toBe(false)
    for (const choix of def.choix) {
      expect(
        choix.effets.some((e) => e.type === 'SCORE_LEGALITE_DELTA' && e.delta > 0),
        `choix « ${choix.libelle} » sans bonus de légalité`,
      ).toBe(true)
    }
  })

  it('les nouveaux événements de vie de GROUPE portent le tag groupeRequis', () => {
    for (const id of [
      'comite-groupe-constitution',
      'centrale-achats-interne',
      'filiale-debauche-siege',
      'marque-ombrelle-groupe',
      'filiales-reporting-suffocant',
    ]) {
      expect(parIdTous(id).tags.groupeRequis, id).toBe(true)
    }
  })

  it('filiale-debauche-siege : au moins un choix vide le poste PRODUCTION (la filiale recrute le siège)', () => {
    expect(
      parIdTous('filiale-debauche-siege').choix.some((c) =>
        c.effets.some((e) => e.type === 'DEPART_DIRECTEUR' && e.poste === 'PRODUCTION'),
      ),
    ).toBe(true)
  })

  it("aucune nouvelle dateExacte : le seul rendez-vous de septembre reste la facturation électronique", () => {
    for (const id of NOUVEAUX_P8) {
      expect(parIdTous(id).tags.dateExacte, id).toBeUndefined()
    }
  })
})
