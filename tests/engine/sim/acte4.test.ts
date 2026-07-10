// P5 — Intégration acte IV dans la boucle mensuelle : consolidation mensuelle de reporting,
// covenant LBO (waiver / perte de contrôle), pipeline M&A spontané seedé, option d'intégration
// fiscale (QPFC 1 %, IS de groupe sur résultat d'ensemble), procédures collectives de la mère
// (RJ → plan / cession / liquidation), déterminisme et réconciliation de trésorerie exacte.
// Les runs des actes I-III doivent rester identiques à l'octet (aucun champ acte IV posé).

import { describe, expect, it } from 'vitest'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { resoudreTour } from '../../../src/engine/sim/turnResolver'
import { acteCourant } from '../../../src/engine/sim/acte'
import { calcIS } from '../../../src/engine/fiscal/is'
import { structurerLBO } from '../../../src/engine/finance/lbo'
import { ARCHETYPES } from '../../../src/data/archetypes'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type {
  DecisionsMensuelles,
  EtatPartie,
  FilialeEtat,
  RapportMensuel,
  Salarie,
} from '../../../src/engine/sim/state'
import type { EtatEvenements } from '../../../src/engine/events/eventEngine'
import { expectClose } from '../../helpers'

// ————————————————————————————————— Fixtures —————————————————————————————————

// Constantes de DESIGN du turnResolver, dupliquées ici comme ATTENDUS de test.
const CIBLE_EBITDA_PLANCHER = 200_000
const PIPELINE_MAX_CIBLES = 3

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
    nomEntreprise: 'Empire SAS',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    apportInitial: 100_000,
    ...patch,
  })
}

function filialeTest(patch?: Partial<FilialeEtat>): FilialeEtat {
  return {
    id: 'fil-test',
    nom: 'Sofidex Industries',
    archetypeId: 'saas-b2b',
    detentionPct: 1,
    ebitdaMensuelMoyen: 100_000,
    ca: 600_000,
    treso: 1_000_000,
    detteFinanciere: 0,
    managementFeesMensuels: 0,
    acquiseAuMois: 1,
    ...patch,
  }
}

/** Partie acte IV « légère » : holding posée, aucune filiale/salarié, trésorerie confortable. */
function partieGroupe(seed = 4242, filiales: FilialeEtat[] = [], treso = 30_000_000): EtatPartie {
  const base = partieBase(seed)
  return { ...base, treso, groupe: { holdingCreee: true, filiales } }
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

function totalPenalites(etat: EtatPartie): number {
  return etat.compteurs.penalitesEnAttente.reduce((somme, l) => somme + l.montant, 0)
}

// ————————————————————————————————— Garde-fou actes I-III —————————————————————————————————

describe('actes I-III inchangés (aucun champ acte IV posé)', () => {
  it('12 mois sans groupe : ni ciblesMA, ni procedure, ni planApurement, ni consolidation', () => {
    let etat = partieBase(1234)
    for (let i = 0; i < 12; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      expect(rapport.consolidation).toBeUndefined()
      etat = suivant
    }
    expect(etat.groupe).toBeUndefined()
    expect(etat.lboEnCours).toBeUndefined()
    expect(etat.ciblesMA).toBeUndefined()
    expect(etat.procedure).toBeUndefined()
    expect(etat.planApurement).toBeUndefined()
    expect((etat as EtatEvenements).cibleMASignalee).toBeUndefined()
  })

  it('ouvrirProcedure est ignoré hors acte IV (le chemin assignation → LJ reste intact)', () => {
    const etat = {
      ...partieBase(77),
      cessation: { active: true, moisDebut: 1 as const },
    }
    expect(acteCourant(etat)).toBeLessThan(4)
    const { etat: apres } = resoudreTour(etat, { ouvrirProcedure: true })
    expect(apres.procedure).toBeUndefined()
  })
})

// ————————————————————————————————— 1. Consolidation mensuelle —————————————————————————————————

describe('consolidation mensuelle (reporting, aucun flux)', () => {
  it('rapport.consolidation présent dès que le groupe existe, absent sinon', () => {
    const sansGroupe = resoudreTour(partieBase(), {}).rapport
    expect(sansGroupe.consolidation).toBeUndefined()
    const avecGroupe = resoudreTour(partieGroupe(), {}).rapport
    expect(avecGroupe.consolidation).toBeDefined()
  })

  it('CA consolidé = CA mère + CA des filiales intégrées (fees éliminés), exclusion ≤ 50 %', () => {
    const filiales = [
      filialeTest({ id: 'a', detentionPct: 1, ca: 600_000, managementFeesMensuels: 20_000 }),
      filialeTest({ id: 'b', detentionPct: 0.8, ca: 300_000, ebitdaMensuelMoyen: 50_000 }),
      filialeTest({ id: 'c', detentionPct: 0.5, ca: 999_999 }),
    ]
    const { rapport } = resoudreTour(partieGroupe(4242, filiales), {})
    const conso = rapport.consolidation!
    expectClose(conso.caConsolide, rapport.caFacture + 600_000 + 300_000, 1e-6)
    expect(conso.exclusionsMiseEnEquivalence).toEqual(['c'])
    // Les fees encaissés par la mère sont bien éliminés : ils n'apparaissent que dans
    // eliminationsIntragroupe, jamais dans le CA consolidé.
    expect(conso.eliminationsIntragroupe).toBeGreaterThan(0)
  })

  it('dette nette et trésorerie consolidées = photo exacte de clôture (mère + filiales)', () => {
    const filiales = [filialeTest({ id: 'a', detteFinanciere: 2_000_000, treso: 1_000_000 })]
    const { etat, rapport } = resoudreTour(partieGroupe(4242, filiales), {})
    const conso = rapport.consolidation!
    const tresoFiliale = etat.groupe!.filiales[0]!.treso
    expectClose(conso.tresoConsolidee, rapport.tresoFin + tresoFiliale, 1e-6)
    expectClose(conso.detteNetteConsolidee, 2_000_000 - (rapport.tresoFin + tresoFiliale), 1e-6)
  })

  it('intérêts minoritaires = résultat de la filiale × (1 − détention), bornés par la dispersion', () => {
    const filiales = [filialeTest({ id: 'b', detentionPct: 0.8, ebitdaMensuelMoyen: 50_000 })]
    const { rapport } = resoudreTour(partieGroupe(4242, filiales), {})
    const minoritaires = rapport.consolidation!.interetsMinoritaires
    // Résultat filiale ≈ EBITDA tiré ∈ [50 k × 0,85 ; 50 k × 1,15] → minoritaires × 0,2.
    expect(minoritaires).toBeGreaterThanOrEqual(50_000 * 0.85 * 0.2 - 1)
    expect(minoritaires).toBeLessThanOrEqual(50_000 * 1.15 * 0.2 + 1)
  })

  it('la consolidation est un agrégat : le CA consolidé ne dépend pas du niveau de fees', () => {
    const sansFees = resoudreTour(
      partieGroupe(4242, [filialeTest({ managementFeesMensuels: 0 })]),
      {},
    ).rapport
    const avecFees = resoudreTour(
      partieGroupe(4242, [filialeTest({ managementFeesMensuels: 30_000 })]),
      {},
    ).rapport
    expectClose(sansFees.consolidation!.caConsolide, avecFees.consolidation!.caConsolide, 1e-6)
  })
})

// ————————————————————————————————— 2. Covenant LBO —————————————————————————————————

/** LBO en bris certain : dette nette 20 M€ contre un EBITDA consolidé négatif (mère jeune). */
function partieLboEnBris(seed = 4242): EtatPartie {
  return {
    ...partieGroupe(seed),
    lboEnCours: {
      detteRestante: 50_000_000,
      mensualite: 100_000,
      tauxAnnuel: 0.06,
      covenantSeuil: GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax,
      waiversUtilises: 0,
      brisConsecutifs: 0,
    },
  }
}

describe('covenant LBO à la clôture', () => {
  it('premier bris : alerte au rapport, compteur à 1, la partie continue', () => {
    const { etat, rapport } = resoudreTour(partieLboEnBris(), {})
    expect(rapport.alertes.some((a) => a.includes('BRIS DE COVENANT'))).toBe(true)
    expect(etat.lboEnCours!.brisConsecutifs).toBe(1)
    expect(etat.gameOver).toBeNull()
  })

  it('deuxième bris consécutif sans waiver : PERTE_CONTROLE_FONDS', () => {
    const t1 = resoudreTour(partieLboEnBris(), {})
    const t2 = resoudreTour(t1.etat, {})
    expect(t2.etat.gameOver).toBe('PERTE_CONTROLE_FONDS')
    expect(t2.rapport.alertes.some((a) => a.includes('perd') || a.includes('contrôle'))).toBe(true)
    // La partie est terminée : le tour suivant est inerte.
    const t3 = resoudreTour(t2.etat, {})
    expect(t3.rapport.alertes[0]).toContain('Partie terminée')
  })

  it('waiver négocié : coût décaissé (0,5-1 % de la dette), compteur remis à zéro', () => {
    const t1 = resoudreTour(partieLboEnBris(), {})
    const t2 = resoudreTour(t1.etat, { demanderWaiver: true })
    const waiver = ligne(t2.rapport.decaissements, 'Waiver de covenant')
    expect(waiver).toBeDefined()
    const dette = t2.etat.lboEnCours!.detteRestante
    expect(waiver!.montant).toBeGreaterThanOrEqual(dette * 0.005 - 1)
    expect(waiver!.montant).toBeLessThanOrEqual(dette * 0.01 + 1)
    // Ratio à l'infini (EBITDA ≤ 0) → gravité pleine → coût au plafond : 1 % de la dette.
    expectClose(waiver!.montant, dette * 0.01, 1)
    expect(t2.etat.lboEnCours!.brisConsecutifs).toBe(0)
    expect(t2.etat.lboEnCours!.waiversUtilises).toBe(1)
    expect(t2.etat.gameOver).toBeNull()
  })

  it('covenant respecté : le compteur de bris consécutifs retombe à zéro', () => {
    // Une filiale à 1 M€/mois d'EBITDA rend le ratio ≈ 20 M / 12 M ≈ 1,6 ≤ 4,5.
    const etat: EtatPartie = {
      ...partieGroupe(4242, [filialeTest({ ebitdaMensuelMoyen: 1_000_000, treso: 0 })]),
      lboEnCours: {
        detteRestante: 50_000_000,
        mensualite: 100_000,
        tauxAnnuel: 0.06,
        covenantSeuil: GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax,
        waiversUtilises: 0,
        brisConsecutifs: 1,
      },
    }
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(apres.lboEnCours!.brisConsecutifs).toBe(0)
    expect(rapport.alertes.some((a) => a.includes('BRIS DE COVENANT'))).toBe(false)
  })

  it('BRIS_COVENANT_TEST : le flag force un retour même dans les clous, puis est consommé', () => {
    const etat: EtatPartie = {
      ...partieGroupe(4242, [filialeTest({ ebitdaMensuelMoyen: 1_000_000, treso: 0 })]),
      lboEnCours: {
        detteRestante: 50_000_000,
        mensualite: 100_000,
        tauxAnnuel: 0.06,
        covenantSeuil: GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax,
        waiversUtilises: 0,
        brisConsecutifs: 0,
      },
    }
    ;(etat as EtatEvenements).covenantTestForce = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(rapport.alertes.some((a) => a.includes('dans les clous'))).toBe(true)
    expect((apres as EtatEvenements).covenantTestForce).toBeUndefined()
  })
})

// ———————————————————— 2 bis. Dette senior LBO plafonnée au closing (anti-exploit) ————————————————————

describe('dette senior LBO plafonnée au décaissement du closing', () => {
  // Constantes de DESIGN du turnResolver, dupliquées ici comme ATTENDUS de test.
  const LBO_DUREE_ANNEES = 7
  const [tauxMin = 0, tauxMax = 0] = GROWTH_2026.lbo.tauxDetteSenior
  const tauxLBO = (tauxMin + tauxMax) / 2

  function cibleBonMarche(prixDemande: number) {
    return {
      id: 'c-lbo',
      nom: 'Cible bon marché',
      archetypeId: 'saas-b2b',
      ebitdaAnnuel: 1_000_000,
      prixDemande,
      squelettesCaches: {},
    }
  }

  it('levier > multiple payé : la dette tirée est clampée au cash du closing (zéro cash gratuit)', () => {
    // EBITDA 1 M€ × levier 5 = 5 M€ structurés, mais le closing ne décaisse que 3 M€.
    const etat = partieGroupe(4242)
    etat.ciblesMA = [cibleBonMarche(3_000_000)]
    const { etat: apres, rapport } = resoudreTour(etat, {
      faireOffre: { cibleId: 'c-lbo', montant: 3_000_000 },
      monterLBO: { cibleId: 'c-lbo', levier: 5 },
    })
    const tirage = ligne(rapport.encaissements, 'Dette senior LBO')
    expect(tirage).toBeDefined()
    expectClose(tirage!.montant, 3_000_000, 1e-6)
    expectClose(ligne(rapport.decaissements, 'Acquisition')!.montant, 3_000_000, 1e-6)
    // La mensualité suit le prorata du tirage (l'annuité constante est linéaire au principal).
    const lboRef = structurerLBO({
      ebitdaCible: 1_000_000,
      levier: 5,
      tauxAnnuel: tauxLBO,
      dureeAnnees: LBO_DUREE_ANNEES,
    })
    const mensualiteAttendue = lboRef.mensualite * (3_000_000 / lboRef.detteSenior)
    expectClose(apres.lboEnCours!.mensualite, mensualiteAttendue, 1e-9)
    // La mensualité du mois du closing est décaissée et amortie dès ce tour (échéancier
    // jour 10) : la dette restante = tirage − principal du premier mois.
    const principalMois1 = mensualiteAttendue - 3_000_000 * (tauxLBO / 12)
    expectClose(apres.lboEnCours!.detteRestante, 3_000_000 - principalMois1, 1e-6)
    expect(rapport.alertes.some((a) => a.includes('limite le tirage'))).toBe(true)
    expect(apres.groupe!.filiales).toHaveLength(1)
  })

  it("l'earn-out (différé de prix) n'est pas préfinancé : clamp au cashUpfront", () => {
    const etat = partieGroupe(4242)
    etat.ciblesMA = [cibleBonMarche(3_000_000)]
    const { etat: apres, rapport } = resoudreTour(etat, {
      faireOffre: { cibleId: 'c-lbo', montant: 3_000_000, earnOutPct: 0.5 },
      monterLBO: { cibleId: 'c-lbo', levier: 5 },
    })
    // cashUpfront = 3 M€ × (1 − 0,5) = 1,5 M€ : la dette tirée s'y arrête.
    expectClose(ligne(rapport.encaissements, 'Dette senior LBO')!.montant, 1_500_000, 1e-6)
    // Dette restante = tirage − principal du premier mois (mensualité payée au closing).
    const lboRef = structurerLBO({
      ebitdaCible: 1_000_000,
      levier: 5,
      tauxAnnuel: tauxLBO,
      dureeAnnees: LBO_DUREE_ANNEES,
    })
    const mensualiteAttendue = lboRef.mensualite * (1_500_000 / lboRef.detteSenior)
    const principalMois1 = mensualiteAttendue - 1_500_000 * (tauxLBO / 12)
    expectClose(apres.lboEnCours!.detteRestante, 1_500_000 - principalMois1, 1e-6)
  })

  it('levier inférieur au multiple payé : aucun clamp, la dette structurée est tirée en entier', () => {
    const etat = partieGroupe(4242)
    etat.ciblesMA = [cibleBonMarche(8_000_000)]
    const { etat: apres, rapport } = resoudreTour(etat, {
      faireOffre: { cibleId: 'c-lbo', montant: 8_000_000 },
      monterLBO: { cibleId: 'c-lbo', levier: 3 },
    })
    const lboRef = structurerLBO({
      ebitdaCible: 1_000_000,
      levier: 3,
      tauxAnnuel: tauxLBO,
      dureeAnnees: LBO_DUREE_ANNEES,
    })
    expectClose(ligne(rapport.encaissements, 'Dette senior LBO')!.montant, lboRef.detteSenior, 1e-6)
    expectClose(apres.lboEnCours!.mensualite, lboRef.mensualite, 1e-9)
    // Dette restante = dette structurée − principal du premier mois (mensualité du closing).
    const principalMois1 = lboRef.mensualite - lboRef.detteSenior * (tauxLBO / 12)
    expectClose(apres.lboEnCours!.detteRestante, lboRef.detteSenior - principalMois1, 1e-6)
    expect(rapport.alertes.some((a) => a.includes('limite le tirage'))).toBe(false)
  })
})

// ————————————————————————————————— 3. Pipeline M&A spontané —————————————————————————————————

describe('pipeline M&A spontané (fork rng dédié)', () => {
  it('des cibles se présentent au fil des mois, jamais plus de 3 vivantes', () => {
    let etat = partieGroupe(4242)
    let maxObserve = 0
    for (let i = 0; i < 36; i++) {
      etat = resoudreTour(etat, {}).etat
      const vivantes = (etat.ciblesMA ?? []).length
      expect(vivantes).toBeLessThanOrEqual(PIPELINE_MAX_CIBLES)
      maxObserve = Math.max(maxObserve, vivantes)
    }
    expect(maxObserve).toBeGreaterThanOrEqual(1)
    for (const cible of etat.ciblesMA ?? []) {
      expect(cible.ebitdaAnnuel).toBeGreaterThanOrEqual(CIBLE_EBITDA_PLANCHER)
      expect(cible.prixDemande).toBeGreaterThan(0)
    }
  })

  it('cibleMASignalee force la génération du dossier ce mois-là et le flag est consommé', () => {
    const etat = partieGroupe(31)
    ;(etat as EtatEvenements).cibleMASignalee = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect((apres.ciblesMA ?? []).length).toBe(1)
    expect((apres as EtatEvenements).cibleMASignalee).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('Dossier de cible'))).toBe(true)
  })

  it('pipeline plein : le flag est consommé sans génération, avec un mot du banquier', () => {
    const etat = partieGroupe(31)
    etat.ciblesMA = [
      { id: 'c1', nom: 'A', archetypeId: 'saas-b2b', ebitdaAnnuel: 1, prixDemande: 1, squelettesCaches: {} },
      { id: 'c2', nom: 'B', archetypeId: 'saas-b2b', ebitdaAnnuel: 1, prixDemande: 1, squelettesCaches: {} },
      { id: 'c3', nom: 'C', archetypeId: 'saas-b2b', ebitdaAnnuel: 1, prixDemande: 1, squelettesCaches: {} },
    ]
    ;(etat as EtatEvenements).cibleMASignalee = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect((apres.ciblesMA ?? []).length).toBe(PIPELINE_MAX_CIBLES)
    expect((apres as EtatEvenements).cibleMASignalee).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('pipeline est déjà plein'))).toBe(true)
  })

  it("l'EBITDA des cibles d'un joueur riche est borné par la fraction de design de son EBITDA", () => {
    const base = partieGroupe(4242)
    const etat: EtatPartie = {
      ...base,
      compteurs: { ...base.compteurs, caN1: 24_000_000 },
    }
    // EBITDA annuel approché de la mère, recalculé avec la formule du moteur : caN1 (24 M€)
    // domine largement le CA annualisé de l'exercice en cours (jeune partie), pas de masse
    // salariale : caN1 × marge − structure × 12.
    const structure = etat.entreprise.loyerMensuel + etat.entreprise.coutsFixesMensuels
    const ebitdaJoueur = 24_000_000 * etat.entreprise.margeBrute - structure * 12
    let courant = etat
    const observees: number[] = []
    for (let i = 0; i < 24 && observees.length < 3; i++) {
      const avant = (courant.ciblesMA ?? []).length
      courant = resoudreTour(courant, {}).etat
      const cibles = courant.ciblesMA ?? []
      for (const cible of cibles.slice(avant)) observees.push(cible.ebitdaAnnuel)
      // caN1 est remis à zéro à la bascule d'année : on reste dans l'exercice.
      if (courant.meta.moisCalendaire === 12) break
    }
    expect(observees.length).toBeGreaterThanOrEqual(1)
    for (const ebitda of observees) {
      expect(ebitda).toBeGreaterThanOrEqual(Math.max(CIBLE_EBITDA_PLANCHER, ebitdaJoueur * 0.2) - 1)
      expect(ebitda).toBeLessThanOrEqual(Math.max(CIBLE_EBITDA_PLANCHER, ebitdaJoueur * 0.8) + 1)
    }
  })

  it("l'annualisation à la clôture compte le mois courant (février : CA cumulé × 12/2, pas × 12)", () => {
    // Sans exercice clos de référence (caN1 = 0), le CA annualisé porte l'EBITDA approché :
    // à la clôture de février, le cumul couvre 2 mois — un diviseur d'un seul mois (l'ancien
    // off-by-one) doublerait l'EBITDA et ferait sortir la cible générée des bornes de design
    // (seed 11 : fraction tirée 0,788 — un doublement dépasserait la borne haute de 0,8).
    const base = partieGroupe(11)
    const etat: EtatPartie = {
      ...base,
      meta: { ...base.meta, mois: 14, moisCalendaire: 2, annee: 2027 },
      compteurs: { ...base.compteurs, caN1: 0, caFactureAnnee: 20_000_000 },
    }
    ;(etat as EtatEvenements).cibleMASignalee = true
    const { etat: apres } = resoudreTour(etat, {})
    const cible = (apres.ciblesMA ?? [])[0]
    expect(cible).toBeDefined()
    // caFactureAnnee de l'état APRÈS le tour = exactement le cumul vu par la clôture.
    const caAnnualise = apres.compteurs.caFactureAnnee * (12 / 2)
    const structure =
      (etat.entreprise.loyerMensuel + etat.entreprise.coutsFixesMensuels) * 12
    const ebitdaJoueur = caAnnualise * etat.entreprise.margeBrute - structure
    expect(cible!.ebitdaAnnuel).toBeGreaterThanOrEqual(ebitdaJoueur * 0.2 - 1)
    expect(cible!.ebitdaAnnuel).toBeLessThanOrEqual(ebitdaJoueur * 0.8 + 1)
  })
})

// ———————————————————— 3 bis. Reprise à la barre : fenêtre consommable (anti-exploit) ————————————————————

describe('reprise à la barre — fenêtre ouverte par l’événement, consommée par la décision', () => {
  it('sans fenêtre ouverte, la décision est inerte — même si l’événement a déjà été vu', () => {
    const base = partieGroupe(4242)
    const etat: EtatPartie = {
      ...base,
      evenementsVus: [...base.evenementsVus, 'reprise-a-la-barre'],
    }
    const { etat: apres, rapport } = resoudreTour(etat, { reprendreALaBarre: true })
    expect(apres.groupe!.filiales).toHaveLength(0)
    expect(ligne(rapport.decaissements, 'Reprise à la barre')).toBeUndefined()
  })

  it('fenêtre ouverte : une reprise (prix + passif social décaissés), puis le flag est consommé', () => {
    const etat = partieGroupe(4242)
    ;(etat as EtatEvenements).repriseALaBarreDisponible = true
    const t1 = resoudreTour(etat, { reprendreALaBarre: true })
    expect(t1.etat.groupe!.filiales).toHaveLength(1)
    expect(ligne(t1.rapport.decaissements, 'Reprise à la barre — prix de cession')).toBeDefined()
    expect(ligne(t1.rapport.decaissements, 'Reprise à la barre — passif social repris')).toBeDefined()
    expect((t1.etat as EtatEvenements).repriseALaBarreDisponible).toBeUndefined()
    // Reposer la même décision au tour suivant n'empile PAS une deuxième filiale :
    // il faudrait un NOUVEAU tirage de l'événement (un nouveau jugement du tribunal).
    const t2 = resoudreTour(t1.etat, { reprendreALaBarre: true })
    expect(t2.etat.groupe!.filiales).toHaveLength(1)
    expect(ligne(t2.rapport.decaissements, 'Reprise à la barre')).toBeUndefined()
  })
})

// ————————————————————————————————— 4. Option d'intégration fiscale —————————————————————————————————

describe('option d’intégration fiscale', () => {
  it('refusée sans filiale détenue à 95 % ou plus', () => {
    const { etat, rapport } = resoudreTour(
      partieGroupe(4242, [filialeTest({ detentionPct: 0.8 })]),
      { opterIntegrationFiscale: true },
    )
    expect(etat.groupe!.integrationFiscaleActive).not.toBe(true)
    expect(rapport.alertes.some((a) => a.includes('sans objet'))).toBe(true)
  })

  it('exercée avec une filiale intégrable : flag posé, année d’option mémorisée', () => {
    const { etat, rapport } = resoudreTour(partieGroupe(4242, [filialeTest()]), {
      opterIntegrationFiscale: true,
    })
    expect(etat.groupe!.integrationFiscaleActive).toBe(true)
    expect(etat.groupe!.anneeOptionIF).toBe(etat.historique[0]!.annee)
    expect(rapport.alertes.some((a) => a.includes('intégration fiscale exercée'))).toBe(true)
  })

  it('dividende : QPFC 1 % sous intégration contre 5 % en mère-fille (même seed)', () => {
    const dividende = 100_000
    const run = (integration: boolean): EtatPartie => {
      const base = partieGroupe(4242, [filialeTest({ treso: 500_000, acquiseAuMois: 1 })])
      const etat: EtatPartie = {
        ...base,
        meta: { ...base.meta, mois: 40, moisCalendaire: 4, annee: 2029 },
        groupe: {
          ...base.groupe!,
          // Option 2028 : la filiale (acquise en 2026) est membre du groupe intégré depuis
          // l'exercice 2028, ANTÉRIEUR à 2029 — la QPFC de 1 % s'applique (art. 223 B).
          ...(integration ? { integrationFiscaleActive: true, anneeOptionIF: 2028 } : {}),
        },
      }
      return resoudreTour(etat, { remonterDividende: { filialeId: 'fil-test', montant: dividende } })
        .etat
    }
    const sans = run(false)
    const avec = run(true)
    // Détention 100 % depuis 39 mois : mère-fille (5 %) sans option, intégration (1 %) avec.
    // Même seed ⇒ seule la QPFC réintégrée diffère : 4 % du dividende.
    expectClose(
      sans.compteurs.resultatCumuleAnnee - avec.compteurs.resultatCumuleAnnee,
      dividende * (GROWTH_2026.holdings.mereFille.qpfc - GROWTH_2026.holdings.integrationFiscale.qpfcDividendesIntragroupe),
      1e-6,
    )
  })

  it('premier exercice d’appartenance au groupe : QPFC mère-fille 5 % malgré l’option (art. 223 B)', () => {
    const dividende = 100_000
    const run = (integration: boolean): { etat: EtatPartie; rapport: RapportMensuel } => {
      const base = partieGroupe(4242, [filialeTest({ treso: 500_000, acquiseAuMois: 1 })])
      const etat: EtatPartie = {
        ...base,
        meta: { ...base.meta, mois: 40, moisCalendaire: 4, annee: 2029 },
        groupe: {
          ...base.groupe!,
          // Option exercée en 2029 : premier exercice d'appartenance — la QPFC de 1 %
          // (« depuis plus d'un exercice ») est refusée, repli sur le régime mère-fille.
          ...(integration ? { integrationFiscaleActive: true, anneeOptionIF: 2029 } : {}),
        },
      }
      return resoudreTour(etat, { remonterDividende: { filialeId: 'fil-test', montant: dividende } })
    }
    const sans = run(false)
    const avec = run(true)
    expectClose(
      sans.etat.compteurs.resultatCumuleAnnee,
      avec.etat.compteurs.resultatCumuleAnnee,
      1e-6,
    )
    expect(avec.rapport.alertes.some((a) => a.includes('mère-fille'))).toBe(true)
  })

  it('bascule d’année : IS de groupe sur le résultat d’ensemble (déficit de filiale imputé)', () => {
    const run = (integration: boolean): EtatPartie => {
      const base = partieGroupe(
        4242,
        [filialeTest({ ebitdaMensuelMoyen: 0, resultatFiscalAnnee: -200_000 })],
      )
      const etat: EtatPartie = {
        ...base,
        meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 },
        compteurs: { ...base.compteurs, resultatCumuleAnnee: 500_000 },
        groupe: {
          ...base.groupe!,
          ...(integration ? { integrationFiscaleActive: true, anneeOptionIF: 2026 } : {}),
        },
      }
      return resoudreTour(etat, {}).etat
    }
    const avec = run(true)
    expectClose(avec.compteurs.isN1, calcIS({ benefice: 300_000, pmeEligible: true }).impot, 1)
    const sans = run(false)
    expectClose(sans.compteurs.isN1, calcIS({ benefice: 500_000, pmeEligible: true }).impot, 1)
    // Le compteur annuel de la filiale repart à zéro dans les deux régimes (EBITDA nul en janvier).
    expectClose(avec.groupe!.filiales[0]!.resultatFiscalAnnee ?? 0, 0, 1e-6)
  })

  it('filiale intégrée : plus d’IS individuel ; filiale hors option : IS payé sur sa trésorerie', () => {
    const run = (integration: boolean): EtatPartie => {
      const base = partieGroupe(
        4242,
        [filialeTest({ ebitdaMensuelMoyen: 0, resultatFiscalAnnee: 400_000, treso: 1_000_000 })],
      )
      const etat: EtatPartie = {
        ...base,
        meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 },
        groupe: {
          ...base.groupe!,
          ...(integration ? { integrationFiscaleActive: true, anneeOptionIF: 2026 } : {}),
        },
      }
      return resoudreTour(etat, {}).etat
    }
    const isFilialeAttendu = calcIS({ benefice: 400_000, pmeEligible: false }).impot
    const sans = run(false)
    expectClose(sans.groupe!.filiales[0]!.treso, 1_000_000 - isFilialeAttendu, 1e-6)
    const avec = run(true)
    expectClose(avec.groupe!.filiales[0]!.treso, 1_000_000, 1e-6)
  })

  it('option au terme des 5 exercices : dernier exercice couvert puis retour au droit commun', () => {
    const base = partieGroupe(4242, [filialeTest({ ebitdaMensuelMoyen: 0, resultatFiscalAnnee: 100_000 })])
    const etat: EtatPartie = {
      ...base,
      meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 },
      compteurs: { ...base.compteurs, resultatCumuleAnnee: 100_000 },
      groupe: { ...base.groupe!, integrationFiscaleActive: true, anneeOptionIF: 2022 },
    }
    const { etat: apres, rapport } = resoudreTour(etat, {})
    // Exercice clos 2026 : 2026 − 2022 = 4 < 5 → encore couvert (IS d'ensemble 200 k€)…
    expectClose(apres.compteurs.isN1, calcIS({ benefice: 200_000, pmeEligible: true }).impot, 1)
    // … mais l'exercice 2027 ne l'est plus : l'option expire.
    expect(apres.groupe!.integrationFiscaleActive).toBe(false)
    expect(apres.groupe!.anneeOptionIF).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('terme'))).toBe(true)
  })
})

// ———————————————————— 4 bis. Exercice fiscal des filiales aligné sur l'année civile ————————————————————

describe('exercice fiscal des filiales : les flux de janvier ouvrent le NOUVEL exercice', () => {
  it('bascule d’année : IS individuel sur l’exercice clos SEUL, EBITDA de janvier au nouvel exercice', () => {
    const base = partieGroupe(4242, [
      filialeTest({ ebitdaMensuelMoyen: 100_000, resultatFiscalAnnee: 400_000, treso: 1_000_000 }),
    ])
    const etat: EtatPartie = {
      ...base,
      meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 },
    }
    const { etat: apres } = resoudreTour(etat, {})
    const filiale = apres.groupe!.filiales[0]!
    // Le nouvel exercice porte exactement le flux de janvier (EBITDA tiré ± 15 %, zéro fees).
    expect(filiale.resultatFiscalAnnee).toBeGreaterThanOrEqual(100_000 * 0.85 - 1)
    expect(filiale.resultatFiscalAnnee).toBeLessThanOrEqual(100_000 * 1.15 + 1)
    // L'IS individuel de l'exercice clos porte sur 400 000 € SEULS :
    // treso = 1 M€ + EBITDA de janvier − IS(400 k€), à l'identité près.
    const isExerciceClos = calcIS({ benefice: 400_000, pmeEligible: false }).impot
    expectClose(filiale.treso, 1_000_000 + (filiale.resultatFiscalAnnee ?? 0) - isExerciceClos, 1e-6)
  })

  it('intégration : les fees de janvier restent dans le nouvel exercice (neutralité de l’ensemble)', () => {
    const base = partieGroupe(4242, [
      filialeTest({
        ebitdaMensuelMoyen: 0,
        resultatFiscalAnnee: -200_000,
        treso: 1_000_000,
        managementFeesMensuels: 20_000,
      }),
    ])
    const etat: EtatPartie = {
      ...base,
      meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 },
      compteurs: { ...base.compteurs, resultatCumuleAnnee: 500_000 },
      groupe: { ...base.groupe!, integrationFiscaleActive: true, anneeOptionIF: 2026 },
    }
    const { etat: apres } = resoudreTour(etat, {})
    // IS d'ensemble de l'exercice clos : 500 k€ − 200 k€ — les fees de janvier n'y entrent PAS
    // (ils réduiraient le résultat d'ensemble N pendant que le produit miroir de la mère
    // serait taxé en N+1 : rupture de neutralité corrigée).
    expectClose(apres.compteurs.isN1, calcIS({ benefice: 300_000, pmeEligible: true }).impot, 1)
    // La charge de fees de janvier ouvre le nouvel exercice de la filiale.
    expectClose(apres.groupe!.filiales[0]!.resultatFiscalAnnee ?? 0, -20_000, 1e-6)
    // Filiale intégrée : pas d'IS individuel — seuls les fees de janvier sortent de sa trésorerie.
    expectClose(apres.groupe!.filiales[0]!.treso, 1_000_000 - 20_000, 1e-6)
  })
})

// ———————————————————— 4 ter. GAP événementielle (GAP_ACTIVEE) consommée à la clôture ————————————————————

describe('GAP événementielle (effet GAP_ACTIVEE) résolue à la clôture', () => {
  const gapProtocole = { plafondPctPrix: 0.2, prixAcquisition: 2_000_000, dureeMois: 36 }

  it('dans la fenêtre : passif décaissé chez la mère, indemnisation encaissée, flag consommé', () => {
    const etat = partieGroupe(4242, [filialeTest({ acquiseAuMois: 1, gap: gapProtocole })])
    ;(etat as EtatEvenements).acquisitions = [{ id: 'fil-test', passifRevelePct: 0.15 }]
    const { etat: apres, rapport } = resoudreTour(etat, {})
    const passif = ligne(rapport.decaissements, 'Passif antérieur à la cession')
    expect(passif).toBeDefined()
    expectClose(passif!.montant, 0.15 * 2_000_000, 1e-6)
    // 15 % du prix < plafond de 20 % : indemnisation intégrale par le cédant.
    const indemnisation = ligne(rapport.encaissements, 'Indemnisation GAP')
    expect(indemnisation).toBeDefined()
    expectClose(indemnisation!.montant, 0.15 * 2_000_000, 1e-6)
    expect((apres as EtatEvenements).acquisitions![0]!.passifRevelePct).toBeUndefined()
    // Le tour suivant ne rejoue rien : le flag a bien été consommé.
    const { rapport: suivant } = resoudreTour(apres, {})
    expect(ligne(suivant.decaissements, 'Passif antérieur à la cession')).toBeUndefined()
  })

  it('passif cumulé au-delà du plafond : indemnisation plafonnée au protocole', () => {
    const etat = partieGroupe(4242, [filialeTest({ acquiseAuMois: 1, gap: gapProtocole })])
    ;(etat as EtatEvenements).acquisitions = [{ id: 'fil-test', passifRevelePct: 0.3 }]
    const { rapport } = resoudreTour(etat, {})
    expectClose(ligne(rapport.decaissements, 'Passif antérieur à la cession')!.montant, 600_000, 1e-6)
    expectClose(ligne(rapport.encaissements, 'Indemnisation GAP')!.montant, 0.2 * 2_000_000, 1e-6)
  })

  it('hors fenêtre de garantie : perte sèche (aucune indemnisation), flag consommé', () => {
    const base = partieGroupe(4242, [filialeTest({ acquiseAuMois: 1, gap: gapProtocole })])
    const etat: EtatPartie = {
      ...base,
      meta: { ...base.meta, mois: 60, moisCalendaire: 12, annee: 2030 },
    }
    ;(etat as EtatEvenements).acquisitions = [{ id: 'fil-test', passifRevelePct: 0.15 }]
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(ligne(rapport.decaissements, 'Passif antérieur à la cession')).toBeDefined()
    expect(ligne(rapport.encaissements, 'Indemnisation GAP')).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('perte sèche'))).toBe(true)
    expect((apres as EtatEvenements).acquisitions![0]!.passifRevelePct).toBeUndefined()
  })
})

// ———————————————————— 4 quater. Contrôle des management fees (tirage annuel seedé) ————————————————————

describe('contrôle des management fees à la clôture annuelle (fork a4-fees-controle)', () => {
  /** Filiale surfacturée : fees 240 k€/an contre un prix de marché toléré de 90 k€/an
   * (ca 100 k€/mois × 12 × 5 % × 1,5) → excédent réintégrable de 150 k€, risque 0,7. */
  function partieFeesJanvier(seed: number, feesMensuels: number): EtatPartie {
    const base = partieGroupe(seed, [
      filialeTest({
        ca: 100_000,
        ebitdaMensuelMoyen: 0,
        resultatFiscalAnnee: 100_000,
        treso: 1_000_000,
        managementFeesMensuels: feesMensuels,
      }),
    ])
    return { ...base, meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 } }
  }

  it('redressement tiré (seed 77) : excédent réintégré à l’exercice clos, majoration décaissée', () => {
    const { etat, rapport } = resoudreTour(partieFeesJanvier(77, 20_000), {})
    const filiale = etat.groupe!.filiales[0]!
    // Excédent 150 k€ réintégré : IS de l'exercice clos sur 250 k€ (au lieu de 100 k€).
    const isRedresse = calcIS({ benefice: 250_000, pmeEligible: false }).impot
    const rappel = isRedresse - calcIS({ benefice: 100_000, pmeEligible: false }).impot
    const majoration = rappel * LEGAL_FR_2026.controles.majorations.manquementDelibere
    // treso = 1 M€ − fees de janvier versés − majoration − IS redressé de l'exercice clos.
    expectClose(filiale.treso, 1_000_000 - 20_000 - majoration - isRedresse, 1e-6)
    // Les fees de janvier ouvrent le nouvel exercice (réintégration soldée par la bascule).
    expectClose(filiale.resultatFiscalAnnee ?? 0, -20_000, 1e-6)
    expect(rapport.alertes.some((a) => a.includes('Contrôle fiscal des conventions intragroupes'))).toBe(true)
  })

  it('contrôle non tiré (seed 4242) : fees intégralement déduits, seule l’alerte narrative subsiste', () => {
    const { etat, rapport } = resoudreTour(partieFeesJanvier(4242, 20_000), {})
    const filiale = etat.groupe!.filiales[0]!
    expectClose(
      filiale.treso,
      1_000_000 - 20_000 - calcIS({ benefice: 100_000, pmeEligible: false }).impot,
      1e-6,
    )
    expect(rapport.alertes.some((a) => a.includes('Contrôle fiscal des conventions intragroupes'))).toBe(false)
  })

  it('fees au prix de marché : jamais redressés, quel que soit le tirage', () => {
    // 4 k€/mois = 48 k€/an < 90 k€ tolérés : aucun excédent — seed « redressante » ou pas.
    const { etat, rapport } = resoudreTour(partieFeesJanvier(77, 4_000), {})
    const filiale = etat.groupe!.filiales[0]!
    expectClose(
      filiale.treso,
      1_000_000 - 4_000 - calcIS({ benefice: 100_000, pmeEligible: false }).impot,
      1e-6,
    )
    expect(rapport.alertes.some((a) => a.includes('Contrôle fiscal des conventions intragroupes'))).toBe(false)
  })
})

// ————————————————————————————————— 5. Procédures collectives de la mère —————————————————————————————————

/** Partie acte IV en cessation des paiements, passif gelable posé (dette fiscale reportée). */
function partieEnCessation(
  seed = 4242,
  filiales: FilialeEtat[] = [],
  dette = 5_000_000,
): EtatPartie {
  const base = partieGroupe(seed, filiales)
  return {
    ...base,
    meta: { ...base.meta, mois: 3, moisCalendaire: 3 },
    cessation: { active: true, moisDebut: 1 },
    compteurs: {
      ...base.compteurs,
      penalitesEnAttente: [{ libelle: 'Dette fiscale reportée — URSSAF', montant: dette }],
    },
  }
}

describe('procédures collectives (acte IV)', () => {
  it('ouvrirProcedure hors cessation des paiements : dépôt de bilan sans objet', () => {
    const { etat, rapport } = resoudreTour(partieGroupe(4242), { ouvrirProcedure: true })
    expect(etat.procedure).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('sans objet'))).toBe(true)
  })

  it('ouverture du RJ : observation seedée dans la fourchette légale, sanction du retard > 45 j', () => {
    const [obsMin, obsMax] = LEGAL_FR_2026.procedures.observationRJMois
    const { etat, rapport } = resoudreTour(partieEnCessation(), { ouvrirProcedure: true })
    expect(etat.procedure).toBeDefined()
    expect(etat.procedure!.etape).toBe('REDRESSEMENT_JUDICIAIRE')
    expect(etat.procedure!.observationMoisTotal).toBeGreaterThanOrEqual(obsMin)
    expect(etat.procedure!.observationMoisTotal).toBeLessThanOrEqual(obsMax)
    // La période s'écoule dès la clôture du tour d'ouverture.
    expect(etat.procedure!.moisRestants).toBe(etat.procedure!.observationMoisTotal - 1)
    // Cessation depuis 2 mois de jeu (60 jours > 45) : la déclaration tardive coûte en légalité.
    expect(rapport.alertes.some((a) => a.includes('faute de gestion'))).toBe(true)
    expect(etat.scoreLegalite).toBeLessThan(100)
  })

  it('observation : dettes antérieures gelées sans majoration, liquidation automatique suspendue', () => {
    let etat = resoudreTour(partieEnCessation(), { ouvrirProcedure: true }).etat
    const geleApresOuverture = totalPenalites(etat)
    expectClose(geleApresOuverture, 5_000_000, 1e-6)
    // On traverse plusieurs mois d'observation : passif écrasant + cessation ancienne,
    // mais AUCUNE liquidation tant que le tribunal a la main — et l'encours reste figé.
    for (let i = 0; i < 3; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      expect(rapport.decaissements.some((d) => d.libelle.includes('URSSAF — Dette fiscale'))).toBe(false)
      expect(suivant.gameOver).toBeNull()
      expectClose(totalPenalites(suivant), geleApresOuverture, 1e-6)
      etat = suivant
    }
    expect(etat.procedure).toBeDefined()
  })

  it('jugement PLAN_CONTINUATION : passif gelé converti en échéancier mensuel, cessation levée', () => {
    // EBITDA consolidé fort (filiale 1 M€/mois) : la dette de 5 M€ est soutenable → plan.
    let etat = resoudreTour(
      partieEnCessation(4242, [filialeTest({ ebitdaMensuelMoyen: 1_000_000, treso: 0 })]),
      { ouvrirProcedure: true },
    ).etat
    let jugementRapport: RapportMensuel | null = null
    for (let i = 0; i < 20 && etat.procedure !== undefined; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      etat = suivant
      if (etat.procedure === undefined) jugementRapport = rapport
    }
    expect(etat.gameOver).toBeNull()
    expect(jugementRapport!.alertes.some((a) => a.includes('PLAN DE CONTINUATION'))).toBe(true)
    expect(etat.planApurement).toBeDefined()
    expect(etat.compteurs.penalitesEnAttente).toEqual([])
    expect(etat.cessation.active).toBe(false)
    // Mensualité × mois restants = passif gelé au jugement (5 M€, rien d'impayé en chemin).
    expectClose(
      etat.planApurement!.mensualite * etat.planApurement!.moisRestants,
      5_000_000,
      1,
    )
    // Le tour suivant décaisse la première échéance du plan.
    const { etat: apresPlan, rapport: rapportPlan } = resoudreTour(etat, {})
    const echeancePlan = ligne(rapportPlan.decaissements, 'Plan de continuation')
    expect(echeancePlan).toBeDefined()
    expectClose(echeancePlan!.montant, etat.planApurement!.mensualite, 1e-6)
    expect(apresPlan.planApurement!.moisRestants).toBe(etat.planApurement!.moisRestants - 1)
  })

  it('jugement LIQUIDATION : EBITDA consolidé négatif → game over LIQUIDATION_JUDICIAIRE', () => {
    // Une filiale structurellement déficitaire coule l'EBITDA consolidé — rien à continuer.
    let etat = resoudreTour(
      partieEnCessation(4242, [filialeTest({ ebitdaMensuelMoyen: -500_000, treso: 0 })]),
      { ouvrirProcedure: true },
    ).etat
    for (let i = 0; i < 20 && etat.procedure !== undefined && etat.gameOver === null; i++) {
      etat = resoudreTour(etat, {}).etat
    }
    expect(etat.gameOver).toBe('LIQUIDATION_JUDICIAIRE')
  })

  it('jugement CESSION : dette insoutenable mais EBITDA positif → abandon partiel de créances', () => {
    // Filiale 100 k€/mois : EBITDA consolidé positif, mais 100 M€ de dette gelée → cession.
    let etat = resoudreTour(
      partieEnCessation(4242, [filialeTest({ ebitdaMensuelMoyen: 100_000, treso: 0 })], 100_000_000),
      { ouvrirProcedure: true },
    ).etat
    let jugementRapport: RapportMensuel | null = null
    for (let i = 0; i < 20 && etat.procedure !== undefined; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      etat = suivant
      if (etat.procedure === undefined) jugementRapport = rapport
    }
    expect(etat.gameOver).toBeNull()
    expect(jugementRapport!.alertes.some((a) => a.includes('CESSION'))).toBe(true)
    const encoursApres = totalPenalites(etat)
    expect(encoursApres).toBeGreaterThan(0)
    expect(encoursApres).toBeLessThan(100_000_000 * 0.2)
    expect(etat.cessation.active).toBe(false)
  })
})

// ————————————————————————————————— 6. Scénario intégré + déterminisme —————————————————————————————————

/** Holding → cible signalée → due diligence → offre LBO → fees/dividende → bris de covenant
 * forcé (trésorerie asséchée) → waiver — huit tours pilotés, tout en décisions moteur. */
function scenarioIntegre(seed = 9999): { etat: EtatPartie; rapports: RapportMensuel[] } {
  let etat: EtatPartie = { ...partieBase(seed), treso: 30_000_000, salaries: salaries50() }
  const rapports: RapportMensuel[] = []
  const tour = (decisions: DecisionsMensuelles): void => {
    const resultat = resoudreTour(etat, decisions)
    etat = resultat.etat
    rapports.push(resultat.rapport)
  }
  tour({ creerHolding: true }) // T1 — apport-cession, le groupe naît
  ;(etat as EtatEvenements).cibleMASignalee = true // le banquier d'affaires signale une cible
  tour({}) // T2 — dossier de cible généré à la clôture
  const cible = etat.ciblesMA![0]!
  tour({ lancerDueDiligence: { cibleId: cible.id, budget: cible.prixDemande * 0.015 } }) // T3
  tour({ faireOffre: { cibleId: cible.id, montant: cible.prixDemande }, monterLBO: { cibleId: cible.id, levier: 4 } }) // T4 — closing
  const filialeId = etat.groupe!.filiales[0]!.id
  tour({ verserManagementFees: { filialeId, montant: 5_000 } }) // T5
  tour({ remonterDividende: { filialeId, montant: 50_000 } }) // T6
  // Trésorerie asséchée (convention de test) + test de covenant forcé par le pool bancaire.
  etat = { ...etat, treso: 500_000 }
  ;(etat as EtatEvenements).covenantTestForce = true
  tour({}) // T7 — bris de covenant
  tour({ demanderWaiver: true }) // T8 — waiver négocié
  return { etat, rapports }
}

describe('scénario intégré acte IV (8 tours pilotés)', () => {
  const { etat, rapports } = scenarioIntegre()

  it('holding créée par apport-cession : PV en report, immatriculation décaissée, acte IV', () => {
    expect(etat.groupe).toBeDefined()
    expect(etat.groupe!.plusValueEnReport).toBeGreaterThanOrEqual(0)
    expect(ligne(rapports[0]!.decaissements, 'Immatriculation de la holding')).toBeDefined()
    expect(acteCourant(etat)).toBe(4)
  })

  it('cible signalée → due diligence décaissée → closing LBO : dette tirée, filiale au groupe', () => {
    expect(ligne(rapports[2]!.decaissements, 'Due diligence')).toBeDefined()
    expect(ligne(rapports[3]!.encaissements, 'Dette senior LBO')).toBeDefined()
    expect(ligne(rapports[3]!.decaissements, 'Acquisition')).toBeDefined()
    expect(etat.groupe!.filiales).toHaveLength(1)
  })

  it('management fees et dividende remontés (flux réels, produits imposables réintégrés)', () => {
    expect(ligne(rapports[4]!.encaissements, 'Management fees')).toBeDefined()
    const dividende = ligne(rapports[5]!.encaissements, 'Dividende remonté')
    expect(dividende).toBeDefined()
    expect(dividende!.montant).toBeGreaterThan(0)
  })

  it('bris de covenant forcé puis waiver : alerte, coût décaissé, compteur soldé', () => {
    expect(rapports[6]!.alertes.some((a) => a.includes('BRIS DE COVENANT'))).toBe(true)
    expect(ligne(rapports[7]!.decaissements, 'Waiver de covenant')).toBeDefined()
    expect(etat.lboEnCours!.brisConsecutifs).toBe(0)
    expect(etat.lboEnCours!.waiversUtilises).toBe(1)
    expect(etat.gameOver).toBeNull()
  })

  it('la consolidation accompagne chaque rapport du groupe (CA consolidé ≥ CA mère)', () => {
    for (const rapport of rapports) {
      expect(rapport.consolidation).toBeDefined()
      expect(rapport.consolidation!.caConsolide).toBeGreaterThanOrEqual(rapport.caFacture - 1e-6)
    }
  })

  it('réconciliation de trésorerie EXACTE sur les 8 tours, chaînée hors patch de test', () => {
    rapports.forEach((rapport, i) => {
      expect(
        Math.abs(
          rapport.tresoFin - (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
        ),
      ).toBeLessThanOrEqual(1e-6)
      // Chaînage strict, sauf entre T6 et T7 (trésorerie patchée par le scénario).
      if (i > 0 && i !== 6) {
        expect(rapport.tresoDebut).toBe(rapports[i - 1]!.tresoFin)
      }
    })
  })

  it('déterminisme : deux exécutions du scénario ⇒ états finaux identiques à l’octet (R6)', () => {
    expect(JSON.stringify(scenarioIntegre())).toBe(JSON.stringify(scenarioIntegre()))
  })
})
