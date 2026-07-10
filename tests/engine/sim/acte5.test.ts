// P6 — Intégration acte V dans la boucle mensuelle : filiales étrangères (cours seedés a5-fx,
// chocs de change, embargos), retenues à la source + crédit conventionnel (butoir), Pilier 2
// à la bascule d'année (TEI par pays, top-up en échéance fiscale), CBAM des archétypes
// importateurs, prix de transfert (assiette cumulée + contrôle flag/a5-pt), IPO (éligibilité,
// flottant, coût de cotation, profit warning), OPA hostile (boss — défenses, seuil de
// contrôle). Les runs des actes I-IV doivent rester identiques à l'octet (aucun champ acte V
// posé, forks a5-* jamais consommés hors acte V).

import { describe, expect, it } from 'vitest'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { resoudreTour } from '../../../src/engine/sim/turnResolver'
import { acteCourant, filialeEtrangerePresente } from '../../../src/engine/sim/acte'
import { calcIS } from '../../../src/engine/fiscal/is'
import { coutCBAM } from '../../../src/engine/intl/cbam'
import { DILUTION_IPO_MAX, partFondateur } from '../../../src/engine/finance/equity'
import { NOM_PART_FLOTTANT } from '../../../src/engine/finance/ipo'
import { COUNTRIES_2026, FX_2026, INTL_2026 } from '../../../src/data/countries2026'
import { GROWTH_2026 } from '../../../src/data/growth2026'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type {
  DecisionsMensuelles,
  EtatPartie,
  FilialeEtat,
  RapportMensuel,
} from '../../../src/engine/sim/state'
import type { EtatEvenements } from '../../../src/engine/events/eventEngine'
import { expectClose } from '../../helpers'

// ————————————————————————————————— Fixtures —————————————————————————————————

// Constantes de DESIGN du turnResolver, dupliquées ici comme ATTENDUS de test.
const FILIALE_ETRANGERE_RENDEMENT_MENSUEL = 0.015
const FX_DEVIATION_MAX = 0.2
const CBAM_PART_QUOTAS_TRANSITION = 0.5
const LIBELLE_HONORAIRES_CAC = 'Honoraires du commissaire aux comptes'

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

/** Partie acte IV/V « légère » : holding posée, filiales injectées, trésorerie confortable. */
function partieGroupe(seed = 4242, filiales: FilialeEtat[] = [], treso = 30_000_000): EtatPartie {
  const base = partieBase(seed)
  return { ...base, treso, groupe: { holdingCreee: true, filiales } }
}

/** Rapport mensuel minimal portant un paiement d'honoraires CAC (historique de comptes certifiés). */
function rapportCAC(mois: number): RapportMensuel {
  return {
    mois,
    moisCalendaire: 6,
    annee: 2020 + mois,
    caFacture: 0,
    ventesUnites: 0,
    encaissements: [],
    decaissements: [{ libelle: LIBELLE_HONORAIRES_CAC, montant: 20_000 }],
    totalEncaissements: 0,
    totalDecaissements: 20_000,
    tresoDebut: 0,
    tresoFin: 0,
    partMarche: 0,
    carnetCommandesUnites: 0,
    bfr: 0,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
  }
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

function sommeParts(etat: EtatPartie): number {
  return (etat.capTable?.parts ?? []).reduce((somme, p) => somme + p.pct, 0)
}

const CHAMPS_ACTE_5 = [
  'coursDevises',
  'bourse',
  'opaEnCours',
  'topUpPilier2Du',
  'cbamTonnesAnnee',
  'cbamCoutRegleAnnee',
  'assiettePrixTransfert',
  'creditsImpotConventionnels',
] as const

function expectAucunChampActe5(etat: EtatPartie): void {
  for (const champ of CHAMPS_ACTE_5) {
    expect(etat[champ], `champ acte V « ${champ} » posé à tort`).toBeUndefined()
  }
}

// ————————————————————————————————— Garde-fou actes I-IV —————————————————————————————————

describe('actes I-IV inchangés (aucun champ acte V posé)', () => {
  it('12 mois sans groupe : aucun champ acte V sur aucun état intermédiaire', () => {
    let etat = partieBase(1234)
    for (let i = 0; i < 12; i++) {
      etat = resoudreTour(etat, {}).etat
      expectAucunChampActe5(etat)
    }
    expect(acteCourant(etat)).toBeLessThan(5)
  })

  it('12 mois acte IV (filiale FRANÇAISE avec fees) : aucun champ acte V, filiale sans pays', () => {
    let etat = partieGroupe(4242, [filialeTest({ managementFeesMensuels: 25_000 })])
    for (let i = 0; i < 12; i++) {
      etat = resoudreTour(etat, {}).etat
      expectAucunChampActe5(etat)
    }
    expect(etat.groupe!.filiales[0]!.pays).toBeUndefined()
    expect(filialeEtrangerePresente(etat)).toBe(false)
  })

  it('creerFilialeEtrangere est inerte sans holding (aucun décaissement, aucun champ)', () => {
    const etat = partieBase(77)
    const { etat: apres, rapport } = resoudreTour(etat, {
      creerFilialeEtrangere: { pays: 'US', capital: 1_000_000 },
    })
    expect(apres.groupe).toBeUndefined()
    expect(ligne(rapport.decaissements, 'Dotation en capital')).toBeUndefined()
    expectAucunChampActe5(apres)
  })

  it('entrerEnBourse est inerte hors acte IV+', () => {
    const etat = partieBase(77)
    const { etat: apres } = resoudreTour(etat, { entrerEnBourse: { montantLeve: 50_000_000 } })
    expect(apres.bourse).toBeUndefined()
  })
})

// ————————————————————————————————— Acte V — jalons d'entrée —————————————————————————————————

describe("acteCourant : jalons d'entrée en acte V", () => {
  it('effectif ≥ 1000 (pools ETP) → acte 5', () => {
    const etat = {
      ...partieBase(1),
      poolsETP: [{ service: 'PRODUCTION' as const, etp: 1_000, brutMoyenMensuel: 2_500 }],
    }
    expect(acteCourant(etat)).toBe(5)
  })

  it('filiale hors de France → acte 5 ; filiale FR seule → acte 4', () => {
    const fr = partieGroupe(1, [filialeTest()])
    expect(acteCourant(fr)).toBe(4)
    const us = partieGroupe(1, [filialeTest({ pays: 'US' })])
    expect(acteCourant(us)).toBe(5)
    expect(filialeEtrangerePresente(us)).toBe(true)
  })

  it('société cotée → acte 5', () => {
    const etat: EtatPartie = {
      ...partieBase(1),
      bourse: { coteeDepuisMois: 1, moisCalendaireIntroduction: 1, flottantPct: 0.3 },
    }
    expect(acteCourant(etat)).toBe(5)
  })
})

// ————————————————————————————————— 1. Filiales étrangères —————————————————————————————————

describe('filiales étrangères : création, cours seedés, chocs, embargo', () => {
  it('création US : capital + coût d’implantation décaissés, EBITDA à l’indice du pays', () => {
    const capital = 10_000_000
    const { etat, rapport } = resoudreTour(partieGroupe(11), {
      creerFilialeEtrangere: { pays: 'US', capital },
    })
    const dotation = ligne(rapport.decaissements, 'Dotation en capital — filiale États-Unis')
    const implantation = ligne(rapport.decaissements, 'Implantation — États-Unis')
    expect(dotation?.montant).toBe(capital)
    expect(implantation?.montant).toBe(COUNTRIES_2026.US.coutImplantationFiliale)
    const filiale = etat.groupe!.filiales[0]!
    expect(filiale.pays).toBe('US')
    expect(filiale.treso).toBe(capital)
    expectClose(
      filiale.ebitdaMensuelMoyen,
      capital * FILIALE_ETRANGERE_RENDEMENT_MENSUEL * (100 / COUNTRIES_2026.US.indiceCoutSalarial),
      1e-6,
    )
    // Créée après le bloc des flux : aucune production le mois même, pas encore de cours.
    expect(etat.coursDevises).toBeUndefined()
    expect(acteCourant(etat)).toBe(5)
  })

  it('production convertie au cours seedé du mois (fork a5-fx), cours borné ±20 %', () => {
    const filiale = filialeTest({ pays: 'US', treso: 0, ebitdaMensuelMoyen: 100_000 })
    const { etat } = resoudreTour(partieGroupe(4242, [filiale]), {})
    const cours = etat.coursDevises?.USD
    expect(cours).toBeDefined()
    const reference = FX_2026.coursDepart.USD
    expect(cours!).toBeGreaterThanOrEqual(reference * (1 - FX_DEVIATION_MAX))
    expect(cours!).toBeLessThanOrEqual(reference * (1 + FX_DEVIATION_MAX))
    // Un pas de marche ne dévie jamais de plus que la volatilité mensuelle de la donnée.
    expect(Math.abs(cours! / reference - 1)).toBeLessThanOrEqual(FX_2026.volatiliteMensuelle.USD + 1e-9)
    // La trésorerie accumulée = EBITDA tiré × (cours de départ / cours du mois) : conversion réelle.
    const tresoFiliale = etat.groupe!.filiales[0]!.treso
    expect(tresoFiliale).toBeGreaterThan(0)
    // EBITDA tiré ∈ [85 k, 115 k] et conversion bornée par la volatilité : encadrement large.
    expect(tresoFiliale).toBeGreaterThan(100_000 * 0.85 * 0.97)
    expect(tresoFiliale).toBeLessThan(100_000 * 1.15 * 1.03)
  })

  it('même seed ⇒ mêmes cours et mêmes flux convertis (R6)', () => {
    const a = resoudreTour(partieGroupe(777, [filialeTest({ pays: 'CN', treso: 0 })]), {})
    const b = resoudreTour(partieGroupe(777, [filialeTest({ pays: 'CN', treso: 0 })]), {})
    expect(JSON.stringify(a.etat)).toBe(JSON.stringify(b.etat))
    expect(JSON.stringify(a.rapport)).toBe(JSON.stringify(b.rapport))
  })

  it('choc de change événementiel : facteurChocChange multiplie le flux converti', () => {
    const sansChoc = resoudreTour(
      partieGroupe(4242, [filialeTest({ pays: 'US', treso: 0 })]),
      {},
    )
    const etatChoc = partieGroupe(4242, [filialeTest({ pays: 'US', treso: 0 })]) as EtatEvenements
    etatChoc.chocsChange = [{ pays: 'US', facteur: 0.5, moisFin: 10 }]
    const avecChoc = resoudreTour(etatChoc, {})
    expectClose(
      avecChoc.etat.groupe!.filiales[0]!.treso,
      sansChoc.etat.groupe!.filiales[0]!.treso * 0.5,
      1e-6,
    )
  })

  it('embargo : CA et EBITDA de la filiale du pays gelés, consolidation à zéro, alerte', () => {
    const etatEmbargo = partieGroupe(4242, [filialeTest({ pays: 'CN', treso: 5_000 })]) as EtatEvenements
    etatEmbargo.embargos = [{ pays: 'CN', moisFin: 10 }]
    const { etat, rapport } = resoudreTour(etatEmbargo, {})
    expect(etat.groupe!.filiales[0]!.treso).toBe(5_000)
    expect(rapport.alertes.some((a) => a.includes('Embargo — Chine'))).toBe(true)
    expectClose(rapport.consolidation!.caConsolide, rapport.caFacture, 1e-6)
  })

  it('la croissance du marché local (donnée pays) compose l’EBITDA moyen des étrangères seulement', () => {
    const { etat } = resoudreTour(
      partieGroupe(4242, [
        filialeTest({ id: 'us', pays: 'US', ebitdaMensuelMoyen: 100_000 }),
        filialeTest({ id: 'fr', ebitdaMensuelMoyen: 100_000 }),
      ]),
      {},
    )
    const us = etat.groupe!.filiales.find((f) => f.id === 'us')!
    const fr = etat.groupe!.filiales.find((f) => f.id === 'fr')!
    expectClose(us.ebitdaMensuelMoyen, 100_000 * (1 + COUNTRIES_2026.US.croissanceMarcheAnnuelle / 12), 1e-6)
    expect(fr.ebitdaMensuelMoyen).toBe(100_000)
  })

  it('refus : pays FR, capital nul, embargo sur le pays cible', () => {
    const base = partieGroupe(11)
    const fr = resoudreTour(base, { creerFilialeEtrangere: { pays: 'FR', capital: 1_000_000 } })
    expect(fr.etat.groupe!.filiales).toHaveLength(0)
    const nul = resoudreTour(base, { creerFilialeEtrangere: { pays: 'US', capital: 0 } })
    expect(nul.etat.groupe!.filiales).toHaveLength(0)
    const sousEmbargo = partieGroupe(11) as EtatEvenements
    sousEmbargo.embargos = [{ pays: 'CN', moisFin: 10 }]
    const cn = resoudreTour(sousEmbargo, { creerFilialeEtrangere: { pays: 'CN', capital: 1_000_000 } })
    expect(cn.etat.groupe!.filiales).toHaveLength(0)
    expect(cn.rapport.alertes.some((a) => a.includes('Implantation refusée'))).toBe(true)
  })
})

// ————————————————————————————————— 2. Retenues à la source —————————————————————————————————

describe('retenues à la source sur dividendes remontés (withholding.ts)', () => {
  it('filiale US en droit commun : retenue 5 %, net encaissé, crédit plein (butoir non atteint)', () => {
    // Détention < 24 mois → droit commun : base imposable = dividende entier.
    const filiale = filialeTest({ pays: 'US', treso: 1_000_000, acquiseAuMois: 1 })
    const { etat, rapport } = resoudreTour(partieGroupe(4242, [filiale]), {
      remonterDividende: { filialeId: 'fil-test', montant: 100_000 },
    })
    const taux = COUNTRIES_2026.US.retenueSourceDividendesVersFR
    const net = ligne(rapport.encaissements, 'Dividende remonté — Sofidex Industries (net de retenue')
    expect(net).toBeDefined()
    expectClose(net!.montant, 100_000 * (1 - taux), 1e-6)
    // Impôt français (droit commun) = 100 000 × 25 % > retenue → crédit = retenue entière.
    expectClose(etat.creditsImpotConventionnels ?? 0, 100_000 * taux, 1e-6)
  })

  it('filiale US mère-fille (≥ 24 mois) : crédit plafonné au butoir (QPFC 5 % × taux normal)', () => {
    const filiale = filialeTest({ pays: 'US', treso: 1_000_000, acquiseAuMois: 1 })
    const base = { ...partieGroupe(4242, [filiale]) }
    base.meta = { ...base.meta, mois: 30, moisCalendaire: 6, annee: 2028 }
    const { etat, rapport } = resoudreTour(base, {
      remonterDividende: { filialeId: 'fil-test', montant: 100_000 },
    })
    const taux = COUNTRIES_2026.US.retenueSourceDividendesVersFR
    const retenue = 100_000 * taux
    const impotFrancais = 100_000 * GROWTH_2026.holdings.mereFille.qpfc * LEGAL_FR_2026.is.tauxNormal
    expectClose(etat.creditsImpotConventionnels ?? 0, Math.min(retenue, impotFrancais), 1e-6)
    expect(
      rapport.alertes.some((a) => a.includes('définitivement perdus (butoir)')),
    ).toBe(true)
  })

  it('crédit conventionnel imputé sur l’IS de la mère à la bascule d’année (plancher 0)', () => {
    const etat = partieGroupe(4242, [filialeTest({ pays: 'US' })])
    etat.meta = { ...etat.meta, mois: 13, moisCalendaire: 1, annee: 2027 }
    etat.compteurs.resultatCumuleAnnee = 1_000_000
    etat.creditsImpotConventionnels = 5_000
    const { etat: apres, rapport } = resoudreTour(etat, {})
    const isAttendu = calcIS({ benefice: 1_000_000, pmeEligible: true }).impot - 5_000
    expectClose(apres.compteurs.isN1, isAttendu, 1)
    expect(apres.creditsImpotConventionnels).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes("Crédits d'impôt conventionnels imputés"))).toBe(true)
  })

  it('dividende d’une filiale FRANÇAISE : aucun champ de crédit, libellé P5 inchangé', () => {
    const { etat, rapport } = resoudreTour(partieGroupe(4242, [filialeTest()]), {
      remonterDividende: { filialeId: 'fil-test', montant: 100_000 },
    })
    const div = ligne(rapport.encaissements, 'Dividende remonté — Sofidex Industries')
    expect(div?.libelle).toBe('Dividende remonté — Sofidex Industries')
    expect(div?.montant).toBe(100_000)
    expect(etat.creditsImpotConventionnels).toBeUndefined()
  })
})

// ————————————————————————————————— 3. Pilier 2 —————————————————————————————————

describe('Pilier 2 à la bascule d’année (topUpGroupe, TEI par pays)', () => {
  /** Groupe au seuil, filiale polonaise au taux réduit local (9 %) avec 10 M de profit. */
  function partiePilier2(patch?: Partial<FilialeEtat>): EtatPartie {
    const filiale = filialeTest({
      id: 'fil-pl',
      pays: 'PL',
      treso: 20_000_000,
      resultatFiscalAnnee: 10_000_000,
      ...patch,
    })
    const etat = partieGroupe(4242, [filiale])
    etat.meta = { ...etat.meta, mois: 13, moisCalendaire: 1, annee: 2027 }
    etat.compteurs.caFactureAnnee = INTL_2026.pilier2.seuilCAConsolide // ≥ seuil après annualisation
    return etat
  }

  it('groupe assujetti : IS local au taux réduit du pays, top-up = (15 % − TEI) × profit (golden T20 en situation)', () => {
    const { etat, rapport } = resoudreTour(partiePilier2(), {})
    const tauxLocal = COUNTRIES_2026.PL.is.reduit!
    const isLocal = 10_000_000 * tauxLocal
    // IS local décaissé sur la trésorerie de la filiale (avant l'EBITDA du mois de janvier).
    const filiale = etat.groupe!.filiales[0]!
    const fluxJanvier = filiale.resultatFiscalAnnee ?? 0
    expectClose(filiale.treso, 20_000_000 - isLocal + fluxJanvier, 1)
    // Top-up = (teiMinimum − 9 %) × 10 M = 600 000 — armé en échéance fiscale du tour suivant.
    const topUpAttendu = (INTL_2026.pilier2.teiMinimum - tauxLocal) * 10_000_000
    expectClose(etat.topUpPilier2Du ?? 0, topUpAttendu, 1)
    expect(rapport.alertes.some((a) => a.includes('PILIER 2'))).toBe(true)
    // Décaissement au tour suivant, type fiscal.
    const suivant = resoudreTour(etat, {})
    const echeance = ligne(suivant.rapport.decaissements, 'Impôt complémentaire Pilier 2')
    expectClose(echeance?.montant ?? 0, topUpAttendu, 1)
    expect(suivant.etat.topUpPilier2Du).toBeUndefined()
  })

  it('juridiction au TEI ≥ 15 % : aucun top-up (filiale US au taux de la donnée)', () => {
    const etat = partiePilier2({ id: 'fil-us', pays: 'US' })
    const { etat: apres } = resoudreTour(etat, {})
    expect(apres.topUpPilier2Du).toBeUndefined()
  })

  it('sous le seuil sans flag : aucune vérification, aucun champ posé', () => {
    const etat = partiePilier2()
    etat.compteurs.caFactureAnnee = 1_000_000
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(apres.topUpPilier2Du).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('Pilier 2'))).toBe(false)
  })

  it('flag CONTROLE_PILIER2 sous le seuil : contrôle blanc à la bascule, flag consommé', () => {
    const etat = partiePilier2() as EtatEvenements
    etat.compteurs.caFactureAnnee = 1_000_000
    etat.controlePilier2 = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(rapport.alertes.some((a) => a.includes('hors du champ'))).toBe(true)
    expect((apres as EtatEvenements).controlePilier2).toBeUndefined()
    expect(apres.topUpPilier2Du).toBeUndefined()
  })
})

// ————————————————————————————————— 4. CBAM —————————————————————————————————

describe('CBAM — archétypes importateurs (coutCBAM sur le cumul annuel)', () => {
  /** Atelier laser en acte V (filiale étrangère), année ≥ entrée en vigueur des certificats. */
  function partieCBAM(seed = 4242): EtatPartie {
    const etat = creerPartie({
      seed,
      archetypeId: 'atelier-laser',
      nomEntreprise: 'Laser Empire',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
      apportInitial: 100_000,
    })
    etat.meta = { ...etat.meta, mois: 25, moisCalendaire: 1, annee: INTL_2026.cbam.achatCertificatsApartirDe }
    etat.treso = 10_000_000
    etat.groupe = { holdingCreee: true, filiales: [filialeTest({ pays: 'DE', treso: 0 })] }
    return etat
  }

  it('coût mensuel = delta du coût annuel recalculé sur le cumul (part transition des quotas)', () => {
    const etat = partieCBAM()
    // Cumul déjà au-delà du minimis : le mois paie exactement l'incrément.
    etat.cbamTonnesAnnee = 60
    etat.cbamCoutRegleAnnee = coutCBAM({
      produit: 'acier',
      tonnesImportees: 60,
      partCouverteQuotasGratuits: CBAM_PART_QUOTAS_TRANSITION,
    }).cout
    // La bascule d'année du tour remet les compteurs à zéro AVANT les coûts variables ?
    // Non : la bascule est en clôture, le CBAM en phase marché — pour isoler, on se place
    // hors janvier.
    etat.meta = { ...etat.meta, mois: 26, moisCalendaire: 2 }
    const regleAvant = etat.cbamCoutRegleAnnee
    const { etat: apres, rapport } = resoudreTour(etat, {})
    const ligneCBAM = ligne(rapport.decaissements, 'Certificats CBAM — imports acier')
    expect(ligneCBAM).toBeDefined()
    expect(apres.cbamTonnesAnnee!).toBeGreaterThan(60)
    const coutAnnuelApres = coutCBAM({
      produit: 'acier',
      tonnesImportees: apres.cbamTonnesAnnee!,
      partCouverteQuotasGratuits: CBAM_PART_QUOTAS_TRANSITION,
    }).cout
    expectClose(ligneCBAM!.montant, coutAnnuelApres - regleAvant, 1e-6)
    expectClose(apres.cbamCoutRegleAnnee!, coutAnnuelApres, 1e-6)
  })

  it('l’événement de fin des quotas gratuits fait tomber la part couverte à la donnée', () => {
    const avecQuotas = partieCBAM()
    avecQuotas.cbamTonnesAnnee = 60
    avecQuotas.meta = { ...avecQuotas.meta, mois: 26, moisCalendaire: 2 }
    const sansQuotas = partieCBAM()
    sansQuotas.cbamTonnesAnnee = 60
    sansQuotas.meta = { ...sansQuotas.meta, mois: 26, moisCalendaire: 2 }
    sansQuotas.evenementsVus = [...sansQuotas.evenementsVus, 'cbam-fin-quotas-gratuits']
    const ligneAvec = ligne(
      resoudreTour(avecQuotas, {}).rapport.decaissements,
      'Certificats CBAM',
    )!
    const ligneSans = ligne(
      resoudreTour(sansQuotas, {}).rapport.decaissements,
      'Certificats CBAM',
    )!
    // Part transition 0,5 → coût doublé quand les quotas gratuits tombent (donnée = 0).
    expectClose(ligneSans.montant, ligneAvec.montant / (1 - CBAM_PART_QUOTAS_TRANSITION), 1e-6)
  })

  it('archétype non importateur (saas) : jamais de CBAM même en acte V', () => {
    const etat = partieGroupe(4242, [filialeTest({ pays: 'US' })])
    etat.meta = { ...etat.meta, mois: 25, moisCalendaire: 2, annee: 2027 }
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(apres.cbamTonnesAnnee).toBeUndefined()
    expect(ligne(rapport.decaissements, 'Certificats CBAM')).toBeUndefined()
  })

  it('atelier-laser HORS acte V : aucun CBAM (garde-fou)', () => {
    const etat = creerPartie({
      seed: 4242,
      archetypeId: 'atelier-laser',
      nomEntreprise: 'Laser PME',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
      apportInitial: 100_000,
    })
    etat.meta = { ...etat.meta, mois: 25, moisCalendaire: 2, annee: 2027 }
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(apres.cbamTonnesAnnee).toBeUndefined()
    expect(ligne(rapport.decaissements, 'Certificats CBAM')).toBeUndefined()
  })
})

// ————————————————————————————————— 5. Prix de transfert —————————————————————————————————

describe('prix de transfert — fees vers filiales étrangères (transferPricing.ts)', () => {
  it('fees hors bornes : l’écart du mois s’accumule en assiette par pays', () => {
    // Fees = 200 k pour un CA converti ≈ 600 k × conversion : marge >> borne haute (10 %).
    const filiale = filialeTest({ pays: 'US', treso: 1_000_000, managementFeesMensuels: 200_000 })
    const { etat } = resoudreTour(partieGroupe(4242, [filiale]), {})
    const assiette = etat.assiettePrixTransfert?.US ?? 0
    expect(assiette).toBeGreaterThan(0)
    // Reconstruction exacte : assiette = fees − borneMax × caConverti.
    const conversion = FX_2026.coursDepart.USD / etat.coursDevises!.USD!
    const caConverti = 600_000 * conversion
    const [, borneMax = 0] = INTL_2026.prixTransfert.bornesPleineConcurrence.services
    expectClose(assiette, 200_000 - borneMax * caConverti, 1e-6)
  })

  it('fees dans les bornes de pleine concurrence : aucune assiette', () => {
    // 5-10 % du CA : 30 k pour ~600 k de CA converti reste dans l'intervalle.
    const filiale = filialeTest({ pays: 'US', treso: 1_000_000, managementFeesMensuels: 30_000 })
    const { etat } = resoudreTour(partieGroupe(4242, [filiale]), {})
    expect(etat.assiettePrixTransfert).toBeUndefined()
  })

  it('fees vers une filiale FRANÇAISE : jamais d’assiette (le contrôle P5 des fees demeure)', () => {
    const filiale = filialeTest({ treso: 1_000_000, managementFeesMensuels: 200_000 })
    const { etat } = resoudreTour(partieGroupe(4242, [filiale]), {})
    expect(etat.assiettePrixTransfert).toBeUndefined()
  })

  it('flag CONTROLE_PRIX_TRANSFERT : redressement immédiat multi-pays (rappel IS local + majoration), assiette purgée', () => {
    const etat = partieGroupe(4242, [filialeTest({ pays: 'US' })]) as EtatEvenements
    etat.assiettePrixTransfert = { US: 1_000_000, CN: 500_000 }
    etat.controlePrixTransfert = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    const majoration = LEGAL_FR_2026.controles.majorations.manquementDelibere
    const attenduUS = 1_000_000 * COUNTRIES_2026.US.is.standard * (1 + majoration)
    const attenduCN = 500_000 * COUNTRIES_2026.CN.is.standard * (1 + majoration)
    expectClose(ligne(rapport.decaissements, 'Redressement prix de transfert — États-Unis')!.montant, attenduUS, 1)
    expectClose(ligne(rapport.decaissements, 'Redressement prix de transfert — Chine')!.montant, attenduCN, 1)
    expect(apres.assiettePrixTransfert).toBeUndefined()
    expect((apres as EtatEvenements).controlePrixTransfert).toBeUndefined()
  })

  it('flag sans écart : contrôle blanc (classé sans suite)', () => {
    const etat = partieGroupe(4242, [filialeTest({ pays: 'US' })]) as EtatEvenements
    etat.controlePrixTransfert = true
    const { rapport } = resoudreTour(etat, {})
    expect(rapport.alertes.some((a) => a.includes('classé sans suite'))).toBe(true)
  })

  it('contrôle domestique des fees (a4-fees-controle) : filiale ÉTRANGÈRE exclue — son canal est le prix de transfert', () => {
    // Même partition que le test acte IV (seed 77, bascule au mois 13 : le fork
    // a4-fees-controle TIRE le contrôle — fork nommé, indépendant du pays), mais la filiale
    // surfacturée est américaine : AUCUNE réintégration AAG au rappel d'IS français, aucune
    // majoration — l'écart nourrit l'assiette PT (couverte plus haut), pas la double peine.
    const filiale = filialeTest({
      pays: 'US',
      ca: 100_000,
      ebitdaMensuelMoyen: 0,
      resultatFiscalAnnee: 100_000,
      treso: 1_000_000,
      managementFeesMensuels: 20_000,
    })
    const base = partieGroupe(77, [filiale])
    const etat = { ...base, meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: 2027 } }
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect(
      rapport.alertes.some((a) => a.includes('Contrôle fiscal des conventions intragroupes')),
    ).toBe(false)
    const apresFiliale = apres.groupe!.filiales[0]!
    // Trésorerie : 1 M€ − fees de janvier − IS LOCAL sur l'exercice clos NON gonflé (100 k€),
    // sans rappel français ni majoration pour manquement délibéré.
    const tauxUS = COUNTRIES_2026.US.is.reduit ?? COUNTRIES_2026.US.is.standard
    expectClose(apresFiliale.treso, 1_000_000 - 20_000 - 100_000 * tauxUS, 1e-6)
    // Les fees de janvier ouvrent le nouvel exercice, sans excédent réintégré.
    expectClose(apresFiliale.resultatFiscalAnnee ?? 0, -20_000, 1e-6)
    // Le canal PT, lui, reste actif : l'écart de janvier nourrit l'assiette américaine.
    expect(apres.assiettePrixTransfert?.US ?? 0).toBeGreaterThan(0)
  })

  it('tirage annuel a5-pt (bascule, documentation requise) : déterministe — un seed contrôle, l’autre pas', () => {
    const fabrique = (seed: number): EtatPartie => {
      const etat = partieGroupe(seed, [filialeTest({ pays: 'US' })])
      etat.meta = { ...etat.meta, mois: 13, moisCalendaire: 1, annee: 2027 }
      etat.compteurs.caFactureAnnee = INTL_2026.prixTransfert.seuilDocumentationCA
      etat.assiettePrixTransfert = { US: 1_000_000 }
      return etat
    }
    const verdictParSeed = new Map<number, boolean>()
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
      const { rapport } = resoudreTour(fabrique(seed), {})
      verdictParSeed.set(seed, ligne(rapport.decaissements, 'Redressement prix de transfert') !== undefined)
      // Déterminisme : le même seed rejoue le même verdict.
      const { rapport: bis } = resoudreTour(fabrique(seed), {})
      expect(ligne(bis.decaissements, 'Redressement prix de transfert') !== undefined).toBe(
        verdictParSeed.get(seed),
      )
    }
    const controles = [...verdictParSeed.values()].filter(Boolean).length
    expect(controles).toBeGreaterThan(0) // ~20 % de 20 seeds
    expect(controles).toBeLessThan(20)
  })
})

// ————————————————————————————————— 6. IPO —————————————————————————————————

describe('IPO — entrerEnBourse (eligibleIPO + structurerIPO + montantLeveMaxIPO)', () => {
  /** Groupe acte IV, EBITDA consolidé solide, 3 exercices de comptes certifiés à l'historique.
   * EBITDA calibré pour que la profondeur de marché (montantLeveMaxIPO, flottant ≤ 49 %)
   * absorbe les 50 M€ du test nominal : ~8,4 M€/an × multiple SaaS 8 ≈ 67 M€ de juste valeur. */
  function partiePreIPO(seed = 4242): EtatPartie {
    const etat = partieGroupe(seed, [filialeTest({ ebitdaMensuelMoyen: 700_000, treso: 0 })])
    etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
    return etat
  }

  it('refus si comptes certifiés insuffisants ou montant sous le ticket minimal', () => {
    const sansCAC = partieGroupe(4242, [filialeTest()])
    const r1 = resoudreTour(sansCAC, { entrerEnBourse: { montantLeve: 50_000_000 } })
    expect(r1.etat.bourse).toBeUndefined()
    expect(r1.rapport.alertes.some((a) => a.includes('comptes certifiés'))).toBe(true)
    const r2 = resoudreTour(partiePreIPO(), {
      entrerEnBourse: { montantLeve: GROWTH_2026.financement.ipo.montantMin - 1 },
    })
    expect(r2.etat.bourse).toBeUndefined()
    expect(r2.rapport.alertes.some((a) => a.includes('ticket minimal'))).toBe(true)
  })

  it('IPO réalisée : produit brut encaissé, frais décaissés, flottant conforme, Σ des parts = 1, acte V', () => {
    const montant = 50_000_000
    const { etat, rapport } = resoudreTour(partiePreIPO(), { entrerEnBourse: { montantLeve: montant } })
    expect(etat.bourse).toBeDefined()
    expect(etat.bourse!.coteeDepuisMois).toBe(1)
    const brut = ligne(rapport.encaissements, 'Introduction en bourse — produit brut')
    const frais = ligne(rapport.decaissements, "Frais d'introduction en bourse")
    expect(brut?.montant).toBe(montant)
    const [cMin = 0, cMax = 0] = GROWTH_2026.financement.ipo.coutsPctMontant
    expectClose(frais!.montant, montant * ((cMin + cMax) / 2), 1)
    const flottant = etat.capTable!.parts.find((p) => p.nom === NOM_PART_FLOTTANT)
    expect(flottant).toBeDefined()
    expectClose(flottant!.pct, etat.bourse!.flottantPct, 1e-9)
    expect(etat.bourse!.flottantPct).toBeGreaterThanOrEqual(GROWTH_2026.financement.ipo.flottantMinPctEuronext)
    expectClose(sommeParts(etat), 1, 1e-9)
    expect(acteCourant(etat)).toBe(5)
  })

  it('montant délirant (10 Md€) : placement clampé à la profondeur de marché, flottant = dilution max, majorité conservée', () => {
    const demande = 10_000_000_000
    const { etat, rapport } = resoudreTour(partiePreIPO(), { entrerEnBourse: { montantLeve: demande } })
    expect(etat.bourse).toBeDefined()
    expect(rapport.alertes.some((a) => a.includes('Placement réduit par le syndicat bancaire'))).toBe(true)
    // Le flottant sature exactement à la dilution IPO maximale de design : le fondateur garde 51 %.
    expectClose(etat.bourse!.flottantPct, DILUTION_IPO_MAX, 1e-9)
    expect(partFondateur(etat.capTable!)).toBeGreaterThan(0.5)
    const brut = ligne(rapport.encaissements, 'Introduction en bourse — produit brut')
    expect(brut).toBeDefined()
    expect(brut!.montant).toBeLessThan(demande / 100)
    expectClose(sommeParts(etat), 1, 1e-9)
  })

  it('valorisation trop faible (EBITDA ≤ 0) : refus — la profondeur de marché ne porte pas le ticket minimal', () => {
    // Avant la borne R2 : valo 0 ⇒ flottant 100 % « conforme » et trésorerie créditée sans limite.
    const etat = partieGroupe(4242, [filialeTest({ ebitdaMensuelMoyen: 0, treso: 0 })])
    etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
    const { etat: apres, rapport } = resoudreTour(etat, { entrerEnBourse: { montantLeve: 50_000_000 } })
    expect(apres.bourse).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('ne peut absorber'))).toBe(true)
    expect(ligne(rapport.encaissements, 'Introduction en bourse')).toBeUndefined()
  })

  it('leveeDeFonds au-delà du plafond série B/C (stade IPO) : refusée — le guichet privé renvoie vers la bourse', () => {
    // 100 M€ tombaient dans le ticket IPO [10 M€, +∞) et créditaient la trésorerie sans borne.
    const refus = resoudreTour(partieBase(4242), {
      leveeDeFonds: { montant: 100_000_000, preMoney: 100_000_000 },
    })
    expect(refus.etat.capTable).toBeUndefined()
    expect(ligne(refus.rapport.encaissements, 'Levée de fonds')).toBeUndefined()
    expect(refus.rapport.alertes.some((a) => a.includes('introduction en bourse'))).toBe(true)
    // À la borne (50 M€) : le stade SERIE_BC absorbe toujours le ticket — la levée passe.
    const borne = resoudreTour(partieBase(4242), {
      leveeDeFonds: { montant: 50_000_000, preMoney: 100_000_000 },
    })
    expect(ligne(borne.rapport.encaissements, 'Levée de fonds (SERIE_BC)')).toBeDefined()
    expectClose(sommeParts(borne.etat), 1, 1e-9)
  })

  it('flottant sous le minimum Euronext : placement refusé, rien ne bouge', () => {
    // Une méga-filiale gonfle la valorisation : 10 M € levés font un flottant < 25 %.
    const etat = partieGroupe(4242, [filialeTest({ ebitdaMensuelMoyen: 3_000_000, treso: 0 })])
    etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
    const { etat: apres, rapport } = resoudreTour(etat, {
      entrerEnBourse: { montantLeve: GROWTH_2026.financement.ipo.montantMin },
    })
    expect(apres.bourse).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('refusée par Euronext'))).toBe(true)
    expect(ligne(rapport.encaissements, 'Introduction en bourse')).toBeUndefined()
  })

  it('coût annuel de cotation décaissé à chaque anniversaire calendaire de l’introduction', () => {
    let etat = resoudreTour(partiePreIPO(), { entrerEnBourse: { montantLeve: 50_000_000 } }).etat
    const [cotMin = 0, cotMax = 0] = GROWTH_2026.financement.ipo.coutAnnuelCotation
    const attendu = (cotMin + cotMax) / 2
    let vue = 0
    for (let i = 0; i < 12; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, {})
      const cotation = ligne(rapport.decaissements, 'Frais annuels de cotation')
      if (cotation !== undefined) {
        vue += 1
        expectClose(cotation.montant, attendu, 1)
        expect(rapport.moisCalendaire).toBe(etat.bourse!.moisCalendaireIntroduction)
      }
      etat = suivant
    }
    expect(vue).toBe(1)
  })
})

// ————————————————————————————————— 7. Profit warning —————————————————————————————————

describe('profit warning (société cotée) — décision bornée moteur', () => {
  function partieCotee(seed = 4242): EtatEvenements {
    const etat = partieGroupe(seed, [filialeTest()]) as EtatEvenements
    etat.bourse = { coteeDepuisMois: 1, moisCalendaireIntroduction: 1, flottantPct: 0.3 }
    etat.profitWarningExige = true
    return etat
  }

  it('COMMUNIQUER : demande refroidie (effet actif borné), légalité +2, flag consommé', () => {
    const avant = partieCotee()
    const legaliteAvant = avant.scoreLegalite
    const { etat } = resoudreTour(avant, { reponseProfitWarning: 'COMMUNIQUER' })
    expect((etat as EtatEvenements).profitWarningExige).toBeUndefined()
    expect(etat.scoreLegalite).toBe(Math.min(100, legaliteAvant + 2))
    const effet = etat.effetsActifs.find((e) => e.evenementId === 'profit-warning-communique')
    expect(effet?.type).toBe('DEMANDE_MULT')
    expect(effet!.facteur).toBeLessThan(1)
  })

  it('TAIRE : réputation et légalité en baisse, flag consommé', () => {
    const avant = partieCotee()
    const reputationAvant = avant.entreprise.reputation
    const legaliteAvant = avant.scoreLegalite
    const { etat } = resoudreTour(avant, { reponseProfitWarning: 'TAIRE' })
    expect((etat as EtatEvenements).profitWarningExige).toBeUndefined()
    expectClose(etat.entreprise.reputation, Math.max(0, reputationAvant - 0.3), 1e-9)
    expect(etat.scoreLegalite).toBe(Math.max(0, legaliteAvant - 8))
  })

  it('silence prolongé : TAIRE forcé après le délai de design', () => {
    let etat: EtatPartie = partieCotee()
    const t1 = resoudreTour(etat, {})
    expect((t1.etat as EtatEvenements).profitWarningExige).toBe(true)
    expect(t1.etat.bourse!.profitWarningDepuis).toBe(1)
    const t2 = resoudreTour(t1.etat, {})
    expect((t2.etat as EtatEvenements).profitWarningExige).toBe(true)
    const t3 = resoudreTour(t2.etat, {})
    expect((t3.etat as EtatEvenements).profitWarningExige).toBeUndefined()
    expect(t3.etat.bourse!.profitWarningDepuis).toBeUndefined()
    expect(t3.rapport.alertes.some((a) => a.includes('votre silence EST'))).toBe(true)
  })

  it('société non cotée : flag classé sans effet boursier', () => {
    const etat = partieGroupe(4242, [filialeTest()]) as EtatEvenements
    etat.profitWarningExige = true
    const { etat: apres, rapport } = resoudreTour(etat, {})
    expect((apres as EtatEvenements).profitWarningExige).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('sans objet'))).toBe(true)
  })
})

// ————————————————————————————————— 8. OPA hostile (boss) —————————————————————————————————

describe('OPA hostile — ouverture, rafle seedée, défenses, seuil de contrôle', () => {
  /** Société cotée avec un flottant confortable — le gisement de l'initiateur. */
  function partieSousOPA(seed = 4242, flottantPct = 0.45): EtatEvenements {
    const etat = partieGroupe(seed, [filialeTest({ ebitdaMensuelMoyen: 500_000 })]) as EtatEvenements
    etat.bourse = { coteeDepuisMois: 1, moisCalendaireIntroduction: 1, flottantPct }
    etat.capTable = {
      parts: [
        { id: 'fondateur', nom: 'Empire SAS', role: 'FONDATEUR', pct: 1 - flottantPct },
        { id: 'flottant', nom: NOM_PART_FLOTTANT, role: 'INVESTISSEUR', pct: flottantPct },
      ],
    }
    etat.opaHostileEnCours = true
    return etat
  }

  it('ouverture sur le flottant : prime seedée dans les bornes, aucune rafle le mois même', () => {
    const { etat } = resoudreTour(partieSousOPA(), {})
    expect(etat.opaEnCours).toBeDefined()
    const [pMin = 0, pMax = 0] = GROWTH_2026.opa.primeOffre
    expect(etat.opaEnCours!.primePct).toBeGreaterThanOrEqual(pMin)
    expect(etat.opaEnCours!.primePct).toBeLessThanOrEqual(pMax)
    expect(etat.opaEnCours!.titresAcquisPct).toBe(0)
    expect((etat as EtatEvenements).opaHostileEnCours).toBeUndefined()
  })

  it('rafle mensuelle : l’initiateur monte au capital, Σ des parts reste 1', () => {
    const t1 = resoudreTour(partieSousOPA(), {})
    const t2 = resoudreTour(t1.etat, {})
    const acquis = t2.etat.opaEnCours?.titresAcquisPct ?? t2.etat.capTable!.parts.find((p) => p.nom.includes('Initiateur'))?.pct ?? 0
    expect(acquis).toBeGreaterThan(0)
    expectClose(sommeParts(t2.etat), 1, 1e-9)
    // Rafle bornée : 15-35 % du gisement de 45 %.
    expect(acquis).toBeGreaterThanOrEqual(0.45 * 0.15 - 1e-9)
    expect(acquis).toBeLessThanOrEqual(0.45 * 0.35 + 1e-9)
  })

  it('sans défense, l’initiateur franchit le seuil de contrôle → PERTE_CONTROLE_OPA', () => {
    let etat: EtatPartie = partieSousOPA(4242, 0.6)
    let cause: string | null = null
    for (let i = 0; i < 12 && cause === null; i++) {
      const { etat: suivant } = resoudreTour(etat, {})
      etat = suivant
      cause = etat.gameOver
    }
    expect(cause).toBe('PERTE_CONTROLE_OPA')
    expect(etat.opaEnCours!.titresAcquisPct).toBeGreaterThanOrEqual(GROWTH_2026.opa.seuilControle)
  })

  it('seuil de contrôle inatteignable : OPA échouée, la partie continue', () => {
    // Flottant de 25 % < seuil de contrôle 30 % : l'initiateur ne peut jamais l'atteindre.
    let etat: EtatPartie = partieSousOPA(4242, 0.25)
    let echouee = false
    for (let i = 0; i < 6 && !echouee; i++) {
      const { etat: suivant, rapport } = resoudreTour(etat, { signerToutParapheur: true })
      etat = suivant
      echouee = rapport.alertes.some((a) => a.includes('OPA hostile ÉCHOUÉE'))
      expect(etat.gameOver).toBeNull()
    }
    expect(echouee).toBe(true)
    expect(etat.opaEnCours).toBeUndefined()
  })

  it('chevalier blanc : réputation suffisante → gisement repris en bloc, OPA repoussée ; sinon refus', () => {
    const t1 = resoudreTour(partieSousOPA(), {})
    // Réputation basse : pas d'allié.
    const basse = structuredClone(t1.etat)
    basse.entreprise.reputation = 2
    const refus = resoudreTour(basse, { chevalierBlanc: true })
    expect(refus.etat.opaEnCours).toBeDefined()
    expect(refus.rapport.alertes.some((a) => a.includes('Aucun chevalier blanc'))).toBe(true)
    // Réputation haute : l'allié reprend tout, l'offre tombe.
    const haute = structuredClone(t1.etat)
    haute.entreprise.reputation = 4.5
    const sauvee = resoudreTour(haute, { chevalierBlanc: true })
    expect(sauvee.etat.opaEnCours).toBeUndefined()
    expect(sauvee.etat.gameOver).toBeNull()
    const chevalier = sauvee.etat.capTable!.parts.find((p) => p.nom === 'Chevalier blanc')
    expect(chevalier).toBeDefined()
    expectClose(sommeParts(sauvee.etat), 1, 1e-9)
  })

  it('rachat d’actions : décaissement au prix d’offre, gisement réduit, titres relués au fondateur', () => {
    const t1 = resoudreTour(partieSousOPA(), {})
    const fondateurAvant = t1.etat.capTable!.parts.find((p) => p.role === 'FONDATEUR')!.pct
    const { etat, rapport } = resoudreTour(t1.etat, {
      rachatActionsDefense: { montant: 5_000_000 },
    })
    const rachat = ligne(rapport.decaissements, "Rachat d'actions — défense anti-OPA")
    expect(rachat).toBeDefined()
    expect(rachat!.montant).toBeGreaterThan(0)
    expect(rachat!.montant).toBeLessThanOrEqual(5_000_000 + 1e-6)
    const fondateurApres = etat.capTable!.parts.find((p) => p.role === 'FONDATEUR')!.pct
    expect(fondateurApres).toBeGreaterThan(fondateurAvant)
    expectClose(sommeParts(etat), 1, 1e-9)
  })

  it('société non cotée : l’offre vise les parts des FONDS ; sans investisseur, elle fait long feu', () => {
    // Avec un fonds au capital : l'OPA s'ouvre.
    const avecFonds = partieGroupe(4242, [filialeTest()]) as EtatEvenements
    avecFonds.capTable = {
      parts: [
        { id: 'fondateur', nom: 'Empire SAS', role: 'FONDATEUR', pct: 0.6 },
        { id: 'inv-1', nom: 'Fonds SERIE_A', role: 'INVESTISSEUR', pct: 0.4 },
      ],
    }
    avecFonds.opaHostileEnCours = true
    const ouverte = resoudreTour(avecFonds, {})
    expect(ouverte.etat.opaEnCours).toBeDefined()
    // Fondateur seul au capital : aucun gisement.
    const sansFonds = partieGroupe(4242, [filialeTest()]) as EtatEvenements
    sansFonds.capTable = {
      parts: [{ id: 'fondateur', nom: 'Empire SAS', role: 'FONDATEUR', pct: 1 }],
    }
    sansFonds.opaHostileEnCours = true
    const retiree = resoudreTour(sansFonds, {})
    expect(retiree.etat.opaEnCours).toBeUndefined()
    expect(retiree.rapport.alertes.some((a) => a.includes('fait long feu'))).toBe(true)
  })
})

// ————————————————————————————————— 9. Scénario intégré 12 tours —————————————————————————————————

describe('scénario intégré acte V (12 tours) — le tour du monde du boss', () => {
  /** Partie novembre 2026, holding, 3 exercices certifiés, réputation d'IPO. */
  function partieDepart(seed: number): EtatPartie {
    const etat = partieGroupe(seed, [], 200_000_000)
    etat.meta = { ...etat.meta, mois: 11, moisCalendaire: 11, annee: 2026 }
    etat.historique = [rapportCAC(1), rapportCAC(2), rapportCAC(3)]
    etat.entreprise.reputation = 4.5
    return etat
  }

  /** Rejoue la même partition : retourne les états et rapports des 12 tours. */
  function jouerScenario(seed: number): { etats: EtatPartie[]; rapports: RapportMensuel[] } {
    const etats: EtatPartie[] = []
    const rapports: RapportMensuel[] = []
    let etat = partieDepart(seed)
    const idUS = 'fil-us-m11'
    const idPL = 'fil-pl-m12'
    for (let tour = 1; tour <= 12; tour++) {
      const decisions: DecisionsMensuelles = { signerToutParapheur: true }
      if (tour === 1) decisions.creerFilialeEtrangere = { pays: 'US', capital: 10_000_000 }
      if (tour === 2) {
        decisions.creerFilialeEtrangere = { pays: 'PL', capital: 10_000_000 }
        decisions.verserManagementFees = { filialeId: idUS, montant: 200_000 }
        decisions.remonterDividende = { filialeId: idUS, montant: 100_000 }
      }
      if (tour === 3) {
        // Conventions de test (VIA L'ÉTAT) : l'exercice polonais est réputé avoir dégagé
        // 10 M € au taux réduit local, et le groupe franchit le seuil Pilier 2.
        const pl = etat.groupe!.filiales.find((f) => f.id === idPL)!
        pl.resultatFiscalAnnee = 10_000_000
        pl.treso = 20_000_000
        etat.compteurs.caFactureAnnee = INTL_2026.pilier2.seuilCAConsolide
      }
      if (tour === 4) {
        // Le vérificateur sonne (comme l'événement l'aurait posé) — et l'exercice du CA
        // redevient raisonnable pour la valorisation d'introduction.
        ;(etat as EtatEvenements).controlePrixTransfert = true
        etat.compteurs.caN1 = 10_000_000
      }
      if (tour === 5) decisions.entrerEnBourse = { montantLeve: 50_000_000 }
      if (tour === 6) {
        ;(etat as EtatEvenements).profitWarningExige = true
        decisions.reponseProfitWarning = 'COMMUNIQUER'
      }
      if (tour === 7) (etat as EtatEvenements).opaHostileEnCours = true
      if (tour === 8) {
        etat.entreprise.reputation = 4.5
        decisions.chevalierBlanc = true
      }
      const { etat: suivant, rapport } = resoudreTour(etat, decisions)
      etats.push(suivant)
      rapports.push(rapport)
      etat = suivant
    }
    return { etats, rapports }
  }

  const seed = 20260711
  const { etats, rapports } = jouerScenario(seed)

  it('t1-t2 : filiales US et PL constituées, dividende US net de retenue, crédit conventionnel posé', () => {
    expect(etats[0]!.groupe!.filiales.map((f) => f.pays)).toEqual(['US'])
    expect(etats[1]!.groupe!.filiales.map((f) => f.pays)).toEqual(['US', 'PL'])
    const net = ligne(rapports[1]!.encaissements, 'Dividende remonté')
    expectClose(net!.montant, 100_000 * (1 - COUNTRIES_2026.US.retenueSourceDividendesVersFR), 1e-6)
    expect(etats[1]!.creditsImpotConventionnels).toBeGreaterThan(0)
    expect(acteCourant(etats[0]!)).toBe(5)
  })

  it('t3 (bascule) : crédit imputé, IS local polonais au taux réduit, top-up Pilier 2 = 600 000', () => {
    const rapport = rapports[2]!
    expect(rapport.alertes.some((a) => a.includes("Crédits d'impôt conventionnels imputés"))).toBe(true)
    expect(rapport.alertes.some((a) => a.includes('PILIER 2'))).toBe(true)
    const tauxPL = COUNTRIES_2026.PL.is.reduit!
    expectClose(
      etats[2]!.topUpPilier2Du ?? 0,
      (INTL_2026.pilier2.teiMinimum - tauxPL) * 10_000_000,
      1,
    )
    expect(etats[2]!.creditsImpotConventionnels).toBeUndefined()
  })

  it('t4 : top-up décaissé en échéance fiscale + redressement prix de transfert US', () => {
    const rapport = rapports[3]!
    expect(ligne(rapport.decaissements, 'Impôt complémentaire Pilier 2')).toBeDefined()
    expect(ligne(rapport.decaissements, 'Redressement prix de transfert — États-Unis')).toBeDefined()
    expect(etats[3]!.assiettePrixTransfert).toBeUndefined()
    expect(etats[3]!.topUpPilier2Du).toBeUndefined()
  })

  it('t5 : IPO réalisée (flottant conforme, produit net encaissé, Σ des parts = 1)', () => {
    expect(etats[4]!.bourse).toBeDefined()
    expect(ligne(rapports[4]!.encaissements, 'Introduction en bourse — produit brut')?.montant).toBe(50_000_000)
    expect(ligne(rapports[4]!.decaissements, "Frais d'introduction en bourse")).toBeDefined()
    expectClose(sommeParts(etats[4]!), 1, 1e-9)
  })

  it('t6 : profit warning communiqué (flag consommé, demande refroidie)', () => {
    expect((etats[5]! as EtatEvenements).profitWarningExige).toBeUndefined()
    expect(
      etats[5]!.effetsActifs.some((e) => e.evenementId === 'profit-warning-communique'),
    ).toBe(true)
  })

  it('t7-t8 : OPA hostile ouverte sur le flottant puis repoussée par le chevalier blanc', () => {
    expect(etats[6]!.opaEnCours).toBeDefined()
    expect(etats[7]!.opaEnCours).toBeUndefined()
    expect(etats[7]!.capTable!.parts.some((p) => p.nom === 'Chevalier blanc')).toBe(true)
    expect(rapports[7]!.alertes.some((a) => a.includes('repoussée'))).toBe(true)
  })

  it('t12 : la partie vit toujours — acte V, cotée, pas de game over, Σ des parts = 1', () => {
    const final = etats[11]!
    expect(final.gameOver).toBeNull()
    expect(acteCourant(final)).toBe(5)
    expect(final.bourse).toBeDefined()
    expectClose(sommeParts(final), 1, 1e-9)
  })

  it('réconciliation de trésorerie EXACTE et chaînée sur les 12 tours', () => {
    for (const [i, rapport] of rapports.entries()) {
      const attendu = rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements
      expect(
        Math.abs(rapport.tresoFin - attendu),
        `tour ${i + 1} : tresoFin ${rapport.tresoFin} ≠ ${attendu}`,
      ).toBeLessThanOrEqual(1e-6)
      if (i > 0) expect(rapport.tresoDebut).toBe(rapports[i - 1]!.tresoFin)
    }
  })

  it('zéro NaN/Infinity dans l’état final et les 12 rapports', () => {
    const json = JSON.stringify({ etat: etats[11], rapports })
    expect(json.includes('null,null')).toBe(false)
    const verifier = (valeur: unknown): void => {
      if (typeof valeur === 'number') {
        expect(Number.isFinite(valeur)).toBe(true)
      } else if (Array.isArray(valeur)) {
        valeur.forEach(verifier)
      } else if (valeur !== null && typeof valeur === 'object') {
        Object.values(valeur).forEach(verifier)
      }
    }
    verifier(etats[11])
    rapports.forEach(verifier)
  })

  it('déterminisme R6 : deux runs même seed ⇒ états et rapports identiques à l’octet', () => {
    const bis = jouerScenario(seed)
    expect(JSON.stringify(bis.etats[11])).toBe(JSON.stringify(etats[11]))
    expect(JSON.stringify(bis.rapports)).toBe(JSON.stringify(rapports))
  })
})
