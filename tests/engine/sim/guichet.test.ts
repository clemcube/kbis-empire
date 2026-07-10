// P5bis — GUICHET RÉEL (docs/GUICHET-REEL.md §7.6, partie moteur) : périodicités micro
// équivalentes, première déclaration à 90 jours, CA nul, escalade MANQUANTE → MISE EN
// DEMEURE → TAXATION D'OFFICE aux montants exacts, sous-déclarations → irrégularités,
// solde IS et CA12 exacts (excédents remboursés), avis de CFE (payer ≠ déclarer), 1447-C,
// périodicité changée en décembre, déterminisme R6 (pièges CAUCHEMAR uniquement),
// réconciliation de trésorerie EXACTE sous signatures partielles (fast-check), compat
// sauvegardes P4 (migration douce), mandat EC (déblocage, auto-signature, résiliation), DAF.

import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { avancerNMois, resoudreTour } from '../../../src/engine/sim/turnResolver'
import { consequencesSiManquante, signaturesAuPreRempli } from '../../../src/engine/sim/guichet'
import { calcMicroSocial, penaliteDeclarationManquante } from '../../../src/engine/fiscal/microSocial'
import { appliquerEffets } from '../../../src/engine/events/eventEngine'
import { createRng } from '../../../src/engine/rng'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { GUICHET_DESIGN } from '../../../src/data/guichetDesign'
import type {
  DeclarationDue,
  DecisionsMensuelles,
  EtatPartie,
  Salarie,
} from '../../../src/engine/sim/state'
import { expectClose } from '../../helpers'

function partie(patch?: Partial<CreerPartieInput>): EtatPartie {
  return creerPartie({
    seed: 42,
    archetypeId: 'food-truck',
    nomEntreprise: 'Guichet & Fils',
    statut: 'MICRO',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    ...patch,
  })
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

function pli(etat: EtatPartie, type: DeclarationDue['type']): DeclarationDue | undefined {
  return etat.guichet?.declarations.find((d) => d.type === type)
}

function salarieTest(brut = 2_500): Salarie {
  return {
    id: 'sal-guichet',
    poste: 'Équipier',
    brutMensuel: brut,
    contrat: 'CDI',
    anneeContratApprenti: null,
    moisEmbauche: 1,
    productiviteUnitesMois: 0,
  }
}

// ————————————————————————— Périodicités micro (§2.1) —————————————————————————

describe('micro — mensuel vs trimestriel', () => {
  it('cotisations annuelles identiques à CA identique (± 1 €) : seul le rythme change', () => {
    const jouer = (periodicite: 'MENSUELLE' | 'TRIMESTRIELLE') => {
      let e = partie({ periodiciteUrssaf: periodicite })
      let cotisations = 0
      let nbPlis = 0
      const caParPeriode: number[] = []
      // Les tours 1 à 13 couvrent exactement l'année civile 1 dans les deux périodicités
      // (premier pli au tour 4 — 90 jours — dernier pli au tour 13 pour décembre / le T4).
      for (let tour = 1; tour <= 13; tour++) {
        const p = pli(e, 'URSSAF_MICRO')
        if (p !== undefined) {
          cotisations += p.montantDuPreRempli
          caParPeriode.push(p.montantPreRempli)
          nbPlis += 1
        }
        e = resoudreTour(e, { signerToutParapheur: true }).etat
      }
      return { cotisations, nbPlis, caAnnuel: caParPeriode.reduce((s, ca) => s + ca, 0) }
    }
    const mensuel = jouer('MENSUELLE')
    const trimestriel = jouer('TRIMESTRIELLE')
    expect(mensuel.nbPlis).toBe(10) // première déclaration (3 mois) + 9 mensuelles
    expect(trimestriel.nbPlis).toBe(4) // T1 à T4 — 3× moins de paperasse
    expectClose(mensuel.caAnnuel, trimestriel.caAnnuel, 1e-6) // même seed ⇒ même CA (R6)
    expectClose(mensuel.cotisations, trimestriel.cotisations, 1)
  })

  it('première déclaration au bon tour (90 jours légaux), CA cumulé exact — trimestriel : le T1 entier', () => {
    let e = partie({ periodiciteUrssaf: 'TRIMESTRIELLE' })
    let caCumule = 0
    for (let tour = 1; tour <= 3; tour++) {
      expect(pli(e, 'URSSAF_MICRO')).toBeUndefined()
      const r = resoudreTour(e, { signerToutParapheur: true })
      caCumule += r.etat.compteurs.caEncaisseMoisPrecedent
      e = r.etat
    }
    const premier = pli(e, 'URSSAF_MICRO')
    expect(premier).toBeDefined()
    expect(premier!.moisLimite).toBe(4)
    expect(premier!.moisCouverts).toBe(3)
    expect(premier!.jourLimite).toBe(LEGAL_FR_2026.micro.declarationCA.jourLimiteTrimestrielle)
    expectClose(premier!.montantPreRempli, caCumule, 1e-6)
    // Trimestriel : pas de pli en mai/juin, le suivant couvre le T2 (juillet).
    e = resoudreTour(e, { signerToutParapheur: true }).etat
    expect(pli(e, 'URSSAF_MICRO')).toBeUndefined()
  })

  it('changement de périodicité : accepté en décembre (effet au 1er janvier), refusé hors décembre', () => {
    let e = partie()
    const refus = resoudreTour(e, { changerPeriodiciteUrssaf: 'TRIMESTRIELLE', signerToutParapheur: true })
    expect(refus.rapport.alertes.some((a) => a.includes('refusé'))).toBe(true)
    expect(refus.etat.guichet!.periodiciteUrssaf).toBe('MENSUELLE')
    // Avancer jusqu'au tour de décembre (mois 12) puis demander le changement.
    e = avancerNMois(refus.etat, 10).etat
    expect(e.meta.moisCalendaire).toBe(12)
    const decembre = resoudreTour(e, { changerPeriodiciteUrssaf: 'TRIMESTRIELLE', signerToutParapheur: true })
    expect(decembre.rapport.alertes.some((a) => a.includes('enregistré'))).toBe(true)
    expect(decembre.etat.guichet!.periodiciteUrssaf).toBe('TRIMESTRIELLE')
    // Le pli de janvier couvre décembre seul (dernier mois mensuel) ; ensuite, plus aucun pli
    // avant avril (T1) — le rythme trimestriel est en place.
    const janvier = resoudreTour(decembre.etat, { signerToutParapheur: true })
    expect(pli(decembre.etat, 'URSSAF_MICRO')?.moisCouverts).toBe(1)
    expect(pli(janvier.etat, 'URSSAF_MICRO')).toBeUndefined()
  })
})

// ————————————————————————— CA nul (§2.1) —————————————————————————

describe('micro — déclaration de CA nul', () => {
  /** Sans demande (segments vides) mais avec un matelas : on isole la MÉCANIQUE du CA nul
   * des impayés de loyer (le bruit d'une entreprise à l'agonie n'est pas l'objet du test). */
  function partieSansCA(): EtatPartie {
    const base = partie({ apportInitial: 100_000 })
    return { ...base, segments: [] }
  }

  it('pli présent même à 0 €, signable à 0 € sans échéance ni pénalité', () => {
    const e = avancerNMois(partieSansCA(), 3, () => ({ declarationsSignees: {} })).etat
    const p = pli(e, 'URSSAF_MICRO')
    expect(p).toBeDefined()
    expect(p!.montantPreRempli).toBe(0)
    const { etat, rapport } = resoudreTour(e, { declarationsSignees: { [p!.id]: 0 } })
    expect(ligne(rapport.decaissements, 'URSSAF')).toBeUndefined()
    expect(etat.compteurs.penalitesEnAttente).toHaveLength(0)
    expect(etat.guichet!.moisCANulConsecutifs).toBe(3) // première déclaration = 3 mois nuls
    expect(etat.guichet!.releve.URSSAF_MICRO?.aLHeure).toBe(1)
  })

  it('pli à 0 € ignoré : pénalité forfaitaire exacte quand même (à déclarer quand même)', () => {
    const e = avancerNMois(partieSansCA(), 3, () => ({ declarationsSignees: {} })).etat
    const clot = resoudreTour(e, { declarationsSignees: {} })
    expect(clot.rapport.guichet?.manquantes.length).toBe(1)
    const suivant = resoudreTour(clot.etat, { declarationsSignees: {} })
    const penalite = ligne(suivant.rapport.decaissements, 'Pénalité — déclaration URSSAF non souscrite')
    expect(penalite).toBeDefined()
    expectClose(penalite!.montant, penaliteDeclarationManquante(), 1e-9)
  })

  it('au seuil légal de mois de CA nul déclarés : radiation du régime micro (bascule EI réel)', () => {
    // 4 tours signés : la première déclaration (3 mois nuls) est déposée, le pli d'avril attend.
    const e = avancerNMois(partieSansCA(), 4).etat
    expect(e.guichet!.moisCANulConsecutifs).toBe(3)
    const p = pli(e, 'URSSAF_MICRO')! // pli mensuel d'avril (1 mois couvert)
    expect(p.moisCouverts).toBe(1)
    e.guichet!.moisCANulConsecutifs = LEGAL_FR_2026.micro.sortieRegimeApresMoisCANulConsecutifs - 1
    const { etat, rapport } = resoudreTour(e, { declarationsSignees: { [p.id]: 0 } })
    expect(etat.guichet!.moisCANulConsecutifs).toBe(
      LEGAL_FR_2026.micro.sortieRegimeApresMoisCANulConsecutifs,
    )
    expect(etat.entreprise.statut).toBe('EI_REEL')
    expect(etat.entreprise.regimeImposition).toBe('IR_REEL')
    expect(rapport.alertes.some((a) => a.includes('Radiation du régime micro'))).toBe(true)
    expect(etat.gameOver).toBeNull() // ce n'est PAS un game over : la vraie conséquence
  })
})

// ————————————————————————— Escalade (§4) —————————————————————————

describe('escalade — MANQUANTE, relance régularisable, TAXATION D’OFFICE', () => {
  /** Trois tours signés à blanc (aucun pli encore dû), le pli « première déclaration » attend. */
  function auPremierPli(): EtatPartie {
    return avancerNMois(partie(), 3, () => ({ declarationsSignees: {} })).etat
  }

  it('clôture M : la déclaration passe MANQUANTE — pénalité forfaitaire, légalité −3, rien ne se décaisse', () => {
    const e = auPremierPli()
    const { etat, rapport } = resoudreTour(e, { declarationsSignees: {} })
    expect(ligne(rapport.decaissements, 'URSSAF')).toBeUndefined() // c'est le piège : rien ne part
    const p = pli(etat, 'URSSAF_MICRO')
    expect(p?.statut).toBe('MANQUANTE')
    expect(rapport.guichet?.manquantes).toHaveLength(1)
    expect(etat.scoreLegalite).toBe(100 - GUICHET_DESIGN.legaliteParDeclarationManquante)
    const penalite = etat.compteurs.penalitesEnAttente.find((l) =>
      l.libelle.startsWith('Pénalité — déclaration URSSAF non souscrite'),
    )
    expect(penalite).toBeDefined()
    expectClose(penalite!.montant, penaliteDeclarationManquante(), 1e-9)
    expect(etat.guichet!.manquantes12Mois).toBe(1)
    expect(etat.guichet!.moisConsecutifsSansManquement).toBe(0)
  })

  it('tour M+1 : la relance reste signable — dû + majoration de retard déclaratif + intérêts + pénalité déjà notifiée', () => {
    const manque = resoudreTour(auPremierPli(), { declarationsSignees: {} }).etat
    const p = pli(manque, 'URSSAF_MICRO')!
    expect(p.statut).toBe('MANQUANTE')
    const { etat, rapport } = resoudreTour(manque, {
      declarationsSignees: { [p.id]: p.montantPreRempli },
    })
    const du = p.montantDuPreRempli
    const urssaf = ligne(rapport.decaissements, 'URSSAF — micro-social')
    expect(urssaf).toBeDefined()
    expectClose(urssaf!.montant, du, 1e-9)
    const majoration = ligne(rapport.decaissements, 'Majoration de retard déclaratif')
    expect(majoration).toBeDefined()
    expectClose(
      majoration!.montant,
      du * LEGAL_FR_2026.controles.majorationRetardDeclaratif +
        du * LEGAL_FR_2026.controles.interetRetardMensuel,
      1e-9,
    )
    const forfaitaire = ligne(rapport.decaissements, 'Pénalité — déclaration URSSAF non souscrite')
    expect(forfaitaire).toBeDefined()
    expectClose(forfaitaire!.montant, penaliteDeclarationManquante(), 1e-9)
    expect(etat.guichet!.releve.URSSAF_MICRO?.tardives).toBe(1)
    expect(rapport.alertes.some((a) => a.includes('régularisée hors délai'))).toBe(true)
  })

  it('clôtures M+1 puis M+2 : MISE EN DEMEURE puis TAXATION D’OFFICE micro sur la base R613-10 exacte (fraction des seuils majorés 293 B), légalité −8', () => {
    const m = resoudreTour(auPremierPli(), { declarationsSignees: {} }) // clôture M : MANQUANTE
    const m1 = resoudreTour(m.etat, { declarationsSignees: {} }) // clôture M+1 : MISE EN DEMEURE
    expect(
      m1.etat.guichet!.declarations.find((d) => d.moisLimite === 4)?.statut,
    ).toBe('MISE_EN_DEMEURE')
    expect(m1.rapport.alertes.some((a) => a.includes('MISE EN DEMEURE'))).toBe(true)
    const legaliteAvant = m1.etat.scoreLegalite
    const m2 = resoudreTour(m1.etat, { declarationsSignees: {} }) // clôture M+2 : TAXÉE D'OFFICE
    expect(m2.rapport.guichet?.taxeesOffice).toHaveLength(1)
    expect(m2.etat.guichet!.releve.URSSAF_MICRO?.taxeesOffice).toBe(1)
    // −8 (taxation) −3 (le pli suivant passe manquant à la même clôture).
    expect(m2.etat.scoreLegalite).toBe(
      legaliteAvant -
        GUICHET_DESIGN.legaliteTaxationOffice -
        GUICHET_DESIGN.legaliteParDeclarationManquante,
    )
    // Première taxation d'office de la partie : carte « Le saviez-vous ? » dédiée.
    expect(m2.rapport.leSaviezVous).toContain('R613-10')
    // Base légale : seuil majoré 293 B (VENTES) × 1/12 × 3 mois couverts × (1 + 5 % × 2
    // manquantes de l'année déjà actées au moment de la taxation) — cotisations ACRE de la période.
    const { micro, tva } = LEGAL_FR_2026
    const baseAttendue =
      tva.franchise.VENTES.majore *
      micro.taxationOffice.fraction.MENSUELLE *
      3 *
      (1 + micro.taxationOffice.majorationParDeclarationManquante.MENSUELLE * 2)
    const cotisationsAttendues = calcMicroSocial({
      categorie: 'VENTES',
      ca: baseAttendue,
      acre: true,
      versementLiberatoire: false,
    }).totalPrelevements
    // Le principal taxé est émis dans l'échéancier du TOUR SUIVANT, au type URSSAF.
    const enAttente = m2.etat.guichet!.echeancesEnAttente
    expect(enAttente).toHaveLength(1)
    expect(enAttente![0]!.type).toBe('URSSAF')
    expectClose(enAttente![0]!.montant, cotisationsAttendues, 1e-6)
    const m3 = resoudreTour(m2.etat, { declarationsSignees: {} })
    const taxation = ligne(m3.rapport.decaissements, "Taxation d'office URSSAF")
    expect(taxation).toBeDefined()
    expectClose(taxation!.montant, cotisationsAttendues, 1e-6)
  })

  it('TVA (CA3) taxée d’office : dû réel émis au type TVA + majoration post-mise en demeure + intérêts courus', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.entreprise.regimeTVA = 'REEL_NORMAL'
    // Deux tours signés à blanc : le B2B encaisse à 30 jours, la première CA3 non néante
    // arrive pour le 3e tour (TVA collectée sur les factures encaissées au tour 2).
    const amorce = avancerNMois(base, 2).etat
    const ca3 = pli(amorce, 'CA3')!
    expect(ca3.montantPreRempli).toBeGreaterThan(0)
    const du = ca3.montantDuPreRempli
    let e = amorce
    for (let i = 0; i < 3; i++) e = resoudreTour(e, { declarationsSignees: {} }).etat
    // Taxée à la clôture M+2 : principal au type TVA (tour suivant), majoration en pénalités.
    const principal = e.guichet!.echeancesEnAttente?.find((ech) => ech.type === 'TVA')
    expect(principal).toBeDefined()
    expectClose(principal!.montant, du, 1e-9)
    const majoration = e.compteurs.penalitesEnAttente.find((l) =>
      l.libelle.startsWith('Majoration après mise en demeure'),
    )
    expect(majoration).toBeDefined()
    expectClose(
      majoration!.montant,
      du * LEGAL_FR_2026.controles.majorationApresMiseEnDemeure30j +
        du * LEGAL_FR_2026.controles.interetRetardMensuel * 2,
      1e-9,
    )
  })

  it('DSN manquante : pénalité par salarié plafonnée (PMSS), puis taxation au dû réel', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.salaries = [salarieTest()]
    const tour1 = resoudreTour(base, { declarationsSignees: {} })
    const dsn = pli(tour1.etat, 'DSN')!
    expect(dsn.montantPreRempli).toBeGreaterThan(0)
    const clot = resoudreTour(tour1.etat, { declarationsSignees: {} })
    const { salaries } = LEGAL_FR_2026
    const attendu = Math.min(
      salaries.dsn.penaliteParSalariePctPMSS * salaries.pass.mensuel * 1,
      salaries.dsn.plafondPenaliteMensuelPctPMSS * salaries.pass.mensuel,
    )
    const penalite = clot.etat.compteurs.penalitesEnAttente.find((l) =>
      l.libelle.startsWith('Pénalité — DSN non transmise'),
    )
    expect(penalite).toBeDefined()
    expectClose(penalite!.montant, attendu, 1e-9)
  })
})

// ————————————————————————— Sous-déclarations (§3.3) —————————————————————————

describe('sous-déclaration — la fraude alimente les compteurs existants, sans malus immédiat', () => {
  it('micro : écart de CA → caDissimule + cotisations éludées (taux plein), légalité intacte à la signature', () => {
    const e = avancerNMois(partie(), 3, () => ({ declarationsSignees: {} })).etat
    const p = pli(e, 'URSSAF_MICRO')!
    const declare = p.montantPreRempli * 0.5
    const { etat, rapport } = resoudreTour(e, { declarationsSignees: { [p.id]: declare } })
    const ecart = p.montantPreRempli - declare
    expectClose(etat.irregularites.caDissimule, ecart, 1e-9)
    expectClose(etat.irregularites.cotisationsEludees, ecart * LEGAL_FR_2026.micro.cotisations.VENTES, 1e-9)
    expect(etat.irregularites.tvaEludee).toBe(0) // franchise en base
    expect(etat.scoreLegalite).toBe(100) // aucun malus à la signature : c'est le contrôle qui coûte
    const urssaf = ligne(rapport.decaissements, 'URSSAF — micro-social')
    expectClose(urssaf!.montant, p.montantDuPreRempli * 0.5, 1e-9) // proportionnalité exacte
    expect(etat.guichet!.releve.URSSAF_MICRO?.aLHeure).toBe(1) // non détectée : « à l'heure »
  })

  it('CA3 : écart de TVA → tvaEludee ; le montant signé est clampé [0, préRempli] (R2)', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.entreprise.regimeTVA = 'REEL_NORMAL'
    const amorce = avancerNMois(base, 2).etat // première CA3 non néante au 3e tour (B2B à 30 j)
    const ca3 = pli(amorce, 'CA3')!
    expect(ca3.montantPreRempli).toBeGreaterThan(0)
    const sur = resoudreTour(amorce, {
      declarationsSignees: { [ca3.id]: ca3.montantPreRempli * 10 }, // sur-déclaration impossible
    })
    expectClose(
      ligne(sur.rapport.decaissements, 'TVA — CA3')!.montant,
      ca3.montantDuPreRempli,
      1e-9,
    )
    const sous = resoudreTour(amorce, {
      declarationsSignees: { [ca3.id]: ca3.montantPreRempli * 0.6 },
    })
    expectClose(sous.etat.irregularites.tvaEludee, ca3.montantPreRempli * 0.4, 1e-6)
  })

  it('DSN : écart de cotisations → cotisationsEludees (travail dissimulé en germe)', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.salaries = [salarieTest()]
    const tour1 = resoudreTour(base, { declarationsSignees: {} })
    const dsn = pli(tour1.etat, 'DSN')!
    const { etat } = resoudreTour(tour1.etat, {
      declarationsSignees: { [dsn.id]: dsn.montantPreRempli * 0.7 },
    })
    expectClose(etat.irregularites.cotisationsEludees, dsn.montantPreRempli * 0.3, 1e-6)
  })

  it('solde IS sous-déclaré : irregularites.isElude alimenté, et le CONTROLE_FISCAL le redresse', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.meta = { ...base.meta, mois: 15, moisCalendaire: 3, annee: 2027 }
    base.compteurs.isN1 = 12_000
    base.guichet!.acomptesISVersesN1 = 4_000
    const mars = resoudreTour(base, { declarationsSignees: {} })
    const solde = pli(mars.etat, 'SOLDE_IS')!
    expectClose(solde.montantPreRempli, 8_000, 1e-9)
    const { etat } = resoudreTour(mars.etat, {
      declarationsSignees: { [solde.id]: 5_000 },
    })
    expectClose(etat.irregularites.isElude ?? 0, 3_000, 1e-9)
    // Le contrôle fiscal existant trouve l'IS éludé (assiette étendue) et le redresse.
    const controle = appliquerEffets({
      etat,
      effets: [{ type: 'CONTROLE_FISCAL' }],
      rng: createRng(1).fork('test'),
    })
    expect(controle.etat.irregularites.isElude).toBe(0)
    expect(controle.etat.treso).toBeLessThan(etat.treso)
  })
})

// ————————————————————————— Solde IS & CA12 (§2.2) —————————————————————————

describe('solde IS 2065/2572 et CA12 — les nouveaux flux réels', () => {
  it('solde IS exact : IS de l’exercice clos − acomptes échus ; décaissé au 15 avril une fois signé', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.meta = { ...base.meta, mois: 15, moisCalendaire: 3, annee: 2027 }
    base.compteurs.isN1 = 12_000
    base.guichet!.acomptesISVersesN1 = 9_000
    const mars = resoudreTour(base, { declarationsSignees: {} })
    const solde = pli(mars.etat, 'SOLDE_IS')!
    expectClose(solde.montantPreRempli, 3_000, 1e-9)
    expect(solde.jourLimite).toBe(LEGAL_FR_2026.is.solde.jour)
    const avril = resoudreTour(mars.etat, { signerToutParapheur: true })
    const decaisse = ligne(avril.rapport.decaissements, 'Solde IS — 2065/2572')
    expect(decaisse).toBeDefined()
    expectClose(decaisse!.montant, 3_000, 1e-9)
  })

  it('excédent d’IS (acomptes > IS dû) : remboursé en encaissement le mois du solde', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.meta = { ...base.meta, mois: 15, moisCalendaire: 3, annee: 2027 }
    base.compteurs.isN1 = 10_000
    base.guichet!.acomptesISVersesN1 = 13_000
    const mars = resoudreTour(base, { declarationsSignees: {} })
    const solde = pli(mars.etat, 'SOLDE_IS')!
    expectClose(solde.montantPreRempli, -3_000, 1e-9)
    expect(solde.sousDeclarable).toBe(false)
    const avril = resoudreTour(mars.etat, { signerToutParapheur: true })
    const rembourse = ligne(avril.rapport.encaissements, 'Excédent d’IS remboursé')
    expect(rembourse).toBeDefined()
    expectClose(rembourse!.montant, 3_000, 1e-9)
  })

  it('réel simplifié : acomptes 55/40 signés aux vrais mois, CA12 de mai = TVA N−1 − acomptes échus (exact)', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 200_000 })
    base.entreprise.regimeTVA = 'REEL_SIMPLIFIE'
    base.meta = { ...base.meta, mois: 6, moisCalendaire: 6, annee: 2026 }
    base.compteurs.tvaNetteDueN1 = 10_000
    const [acompteJuillet, acompteDecembre] = LEGAL_FR_2026.tva.reelSimplifie.acomptes
    let e = resoudreTour(base, { signerToutParapheur: true }).etat // clôture juin → avis de juillet
    const avisJuillet = pli(e, 'ACOMPTE_TVA_RSI')!
    expectClose(avisJuillet.montantPreRempli, acompteJuillet!.part * 10_000, 1e-9)
    let tvaNette2026Gelee: number | null = null
    let pliCA12: DeclarationDue | undefined
    let decaissementAcompteDecembre = 0
    for (let tour = 0; tour < 11; tour++) {
      const r = resoudreTour(e, { signerToutParapheur: true })
      const acompte = ligne(r.rapport.decaissements, 'TVA — acompte du réel simplifié')
      if (r.rapport.moisCalendaire === 12 && acompte !== undefined) {
        decaissementAcompteDecembre = acompte.montant
      }
      if (r.etat.meta.moisCalendaire === 2 && tvaNette2026Gelee === null) {
        tvaNette2026Gelee = r.etat.compteurs.tvaNetteDueN1 // gelé à la bascule de janvier
      }
      pliCA12 = pliCA12 ?? pli(r.etat, 'CA12')
      e = r.etat
    }
    expectClose(decaissementAcompteDecembre, acompteDecembre!.part * 10_000, 1e-9)
    expect(pliCA12).toBeDefined()
    expect(tvaNette2026Gelee).not.toBeNull()
    const acomptesEchus = (acompteJuillet!.part + acompteDecembre!.part) * 10_000
    expectClose(pliCA12!.montantPreRempli, tvaNette2026Gelee! - acomptesEchus, 1e-6)
  })

  it('CA12 excédentaire : remboursée en encaissement à la signature', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.entreprise.regimeTVA = 'REEL_SIMPLIFIE'
    base.meta = { ...base.meta, mois: 16, moisCalendaire: 4, annee: 2027 }
    base.compteurs.tvaNetteDueN1 = 8_000
    base.guichet!.acomptesTVAVersesN1 = 9_500
    const avril = resoudreTour(base, { declarationsSignees: {} })
    const ca12 = pli(avril.etat, 'CA12')!
    expectClose(ca12.montantPreRempli, -1_500, 1e-9)
    const mai = resoudreTour(avril.etat, { signerToutParapheur: true })
    const rembourse = ligne(mai.rapport.encaissements, 'Excédent de TVA remboursé')
    expect(rembourse).toBeDefined()
    expectClose(rembourse!.montant, 1_500, 1e-9)
  })
})

// ————————————————————————— CFE : l'avis se PAIE, la 1447-C se déclare (§2.2) —————————————————————————

describe('CFE — avis à payer et déclaration initiale 1447-C', () => {
  it('avis de CFE signé : décaissé le 15/12 ; ignoré : simple IMPAYÉ (majoration de retard de paiement, compteur d’assignation)', () => {
    const base = partie()
    base.meta = { ...base.meta, mois: 23, moisCalendaire: 11, annee: 2027 }
    base.compteurs.caEncaisseAnnee = 50_000
    const novembre = resoudreTour(base, { declarationsSignees: {} })
    const avis = pli(novembre.etat, 'AVIS_CFE')!
    expect(avis.sousDeclarable).toBe(false)
    expect(avis.montantPreRempli).toBeGreaterThan(0)
    // Payé : décaissement CFE au 15/12.
    const paye = resoudreTour(novembre.etat, { signerToutParapheur: true })
    expectClose(ligne(paye.rapport.decaissements, 'CFE')!.montant, avis.montantPreRempli, 1e-9)
    // Ignoré (le pli micro du mois, lui, est signé — on isole l'avis) : pas un manquement
    // déclaratif, un IMPAYÉ (majoration de retard de PAIEMENT, légalité −2, assignation).
    const signatures = signaturesAuPreRempli(novembre.etat)
    delete signatures[avis.id]
    const ignore = resoudreTour(novembre.etat, { declarationsSignees: signatures })
    expect(ignore.rapport.guichet?.manquantes ?? []).toHaveLength(0)
    const reporte = ignore.etat.compteurs.penalitesEnAttente.find((l) =>
      l.libelle.startsWith('Impayé reporté — CFE'),
    )
    expect(reporte).toBeDefined()
    expectClose(
      reporte!.montant,
      avis.montantPreRempli * (1 + LEGAL_FR_2026.controles.majorations.retard),
      1e-9,
    )
    expect(ignore.etat.scoreLegalite).toBe(98) // −2 : la légalité d'un impayé, pas d'un manquement
    expect(ignore.etat.compteurs.moisImpayesFiscauxConsecutifs).toBe(1)
    expect(ignore.etat.guichet!.moisConsecutifsSansManquement).toBeGreaterThan(0) // pas un manquement déclaratif
  })

  it('1447-C : formalité à 0 € en décembre de l’année de création ; oubliée → première CFE majorée', () => {
    const base = partie()
    base.meta = { ...base.meta, mois: 11, moisCalendaire: 11, annee: 2026 }
    base.compteurs.caEncaisseAnnee = 50_000
    const novembre = resoudreTour(base, { declarationsSignees: {} })
    const formalite = pli(novembre.etat, 'CFE_1447C')!
    expect(formalite.montantPreRempli).toBe(0)
    expect(pli(novembre.etat, 'AVIS_CFE')).toBeUndefined() // année de création : CFE exonérée
    // Oubliée (le pli micro du mois est signé — on isole la formalité) : légalité −3,
    // majoration mémorisée pour la première CFE.
    const signatures = signaturesAuPreRempli(novembre.etat)
    delete signatures[formalite.id]
    const oubli = resoudreTour(novembre.etat, { declarationsSignees: signatures })
    expect(oubli.etat.guichet!.cfe1447CManquee).toBe(true)
    expect(oubli.etat.scoreLegalite).toBe(100 - GUICHET_DESIGN.legaliteParDeclarationManquante)
    // Un an plus tard : l'avis de CFE (réduction 1re année d'imposition) est majoré de 10 %.
    const unAnPlusTard = structuredClone(oubli.etat)
    unAnPlusTard.meta = { ...unAnPlusTard.meta, mois: 23, moisCalendaire: 11, annee: 2027 }
    unAnPlusTard.compteurs.caEncaisseAnnee = 50_000
    const novembre2027 = resoudreTour(unAnPlusTard, { declarationsSignees: {} })
    const avisMajore = pli(novembre2027.etat, 'AVIS_CFE')!
    const baseCFE =
      unAnPlusTard.entreprise.baseCFECommunale *
      LEGAL_FR_2026.cfe.reductionPremiereAnneeImposition
    expectClose(
      avisMajore.montantPreRempli,
      baseCFE * (1 + LEGAL_FR_2026.controles.majorations.retard),
      1e-6,
    )
    expect(novembre2027.etat.guichet!.cfe1447CManquee).toBeUndefined() // consommée
  })
})

// ————————————————————————— Déterminisme R6 & pièges CAUCHEMAR (§1.3) —————————————————————————

describe('déterminisme (R6) et plis pièges', () => {
  it('deux runs même seed, mêmes signatures partielles scriptées ⇒ états octet à octet', () => {
    const politique = (e: EtatPartie): DecisionsMensuelles => {
      const signatures: Record<string, number> = {}
      for (const [i, d] of (e.guichet?.declarations ?? []).entries()) {
        if (d.statut !== 'A_TRAITER' || d.type === 'PIEGE') continue
        if (i % 2 === 0) signatures[d.id] = d.montantPreRempli * 0.8
      }
      return { declarationsSignees: signatures }
    }
    const a = avancerNMois(partie(), 18, politique)
    const b = avancerNMois(partie(), 18, politique)
    expect(JSON.stringify(a.etat)).toBe(JSON.stringify(b.etat))
    expect(JSON.stringify(a.rapport)).toBe(JSON.stringify(b.rapport))
  })

  it('DECOUVERTE : aucun pli piège, auto-signature intégrale (zéro pénalité possible), note EC en rapport', () => {
    let e = partie({ difficulte: 'DECOUVERTE' })
    for (let tour = 1; tour <= 12; tour++) {
      const { etat, rapport } = resoudreTour(e, {}) // AUCUNE décision : l'EC virtuel signe tout
      expect(etat.guichet!.declarations.every((d) => d.type !== 'PIEGE')).toBe(true)
      expect(rapport.guichet?.manquantes ?? []).toHaveLength(0)
      if ((rapport.guichet?.signees.length ?? 0) > 0) {
        expect(rapport.guichet?.noteEC).toContain('expert-comptable')
        expect(rapport.guichet?.noteEC).toContain('Vous nous remercierez plus tard.')
      }
      e = etat
    }
    expect(e.scoreLegalite).toBe(100)
    expect(e.guichet!.manquantes12Mois).toBe(0)
  })

  it('REALISTE : jamais de pli piège ; CAUCHEMAR (même seed) : des pièges surgissent, les ignorer est sans conséquence', () => {
    const jouer = (difficulte: 'REALISTE' | 'CAUCHEMAR') => {
      let e = partie({ seed: 7, difficulte })
      let piegesVus = 0
      for (let tour = 1; tour <= 24; tour++) {
        if (pli(e, 'PIEGE') !== undefined) piegesVus += 1
        e = resoudreTour(e, { signerToutParapheur: true }).etat
      }
      return { etat: e, piegesVus }
    }
    expect(jouer('REALISTE').piegesVus).toBe(0)
    const cauchemar = jouer('CAUCHEMAR')
    expect(cauchemar.piegesVus).toBeGreaterThan(0)
    // La politique bot n'a signé aucun piège : ils ont tous été ignorés, sans conséquence.
    expect(cauchemar.etat.guichet!.piegesIgnores).toBe(cauchemar.piegesVus)
    expect(cauchemar.etat.guichet!.releve.PIEGE).toBeUndefined() // pas une obligation : hors relevé
  })

  it('pli piège signé : dépense perdue (ligne de flux), rien d’autre — et les indices étaient présents', () => {
    let e = partie({ seed: 7, difficulte: 'CAUCHEMAR' })
    let piege: DeclarationDue | undefined
    for (let tour = 1; tour <= 24 && piege === undefined; tour++) {
      piege = pli(e, 'PIEGE')
      if (piege === undefined) e = resoudreTour(e, { signerToutParapheur: true }).etat
    }
    expect(piege).toBeDefined()
    expect(piege!.piege?.indices.length).toBeGreaterThanOrEqual(2) // toujours des indices (anti-arnaque)
    expect(consequencesSiManquante(piege!, e).details[0]).toContain("n'émane d'aucune administration")
    // Le joueur signe TOUT — pièges compris (« Tout signer » CAUCHEMAR, §1.3) : les vraies
    // déclarations restent à l'heure, seule la dépense du piège est perdue.
    const { etat, rapport } = resoudreTour(e, {
      declarationsSignees: { ...signaturesAuPreRempli(e), [piege!.id]: piege!.montantPreRempli },
    })
    const virement = ligne(rapport.decaissements, 'Virement —')
    expect(virement).toBeDefined()
    expectClose(virement!.montant, piege!.montantPreRempli, 1e-9)
    expect(rapport.alertes.some((a) => a.includes("n'émanait d'aucune administration"))).toBe(true)
    expect(etat.scoreLegalite).toBe(e.scoreLegalite) // aucune autre conséquence que la dépense
    expect(rapport.guichet?.manquantes ?? []).toHaveLength(0)
  })
})

// ————————————————————————— Réconciliation (invariant intouchable, §7.3.6) —————————————————————————

describe('propriété — réconciliation de trésorerie EXACTE sous signatures partielles', () => {
  it('24 mois : tresoFin = tresoDebut + Σ encaissements − Σ décaissements, signatures partielles arbitraires', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        fc.integer({ min: 0, max: 100 }),
        fc.constantFrom<'MICRO' | 'SASU'>('MICRO', 'SASU'),
        (seed, seuilSignature, statut) => {
          const politique = (e: EtatPartie): DecisionsMensuelles => {
            const signatures: Record<string, number> = {}
            for (const d of e.guichet?.declarations ?? []) {
              if (d.statut === 'TAXEE_OFFICE' || d.statut === 'DECLAREE' || d.statut === 'REGULARISEE') continue
              // Décision déterministe par pli : hash(id) % 100 sous le seuil ⇒ signé (parfois corrigé).
              const hash = [...d.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, seed >>> 0)
              if (hash % 100 < seuilSignature) {
                signatures[d.id] = d.montantPreRempli * (hash % 3 === 0 ? 0.5 : 1)
              }
            }
            return { declarationsSignees: signatures }
          }
          let etat = partie({ seed, statut, archetypeId: statut === 'MICRO' ? 'food-truck' : 'saas-b2b' })
          for (let i = 0; i < 24; i++) {
            const { etat: suivant, rapport } = resoudreTour(etat, politique(etat))
            expect(rapport.tresoDebut).toBe(etat.treso)
            expect(
              Math.abs(
                rapport.tresoFin -
                  (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
              ),
            ).toBeLessThanOrEqual(1e-6)
            expect(suivant.treso).toBe(rapport.tresoFin)
            if (suivant.gameOver !== null) break
            etat = suivant
          }
        },
      ),
      { numRuns: 25 },
    )
  }, 120_000)
})

// ————————————————————————— Compat sauvegardes P2-P4 (§1.4) —————————————————————————

describe('compatibilité — migration douce des sauvegardes sans guichet', () => {
  it('sauvegarde P4 jouée 6 mois puis migrée : plis du tour courant générés, ZÉRO pénalité rétroactive, réconciliation exacte', () => {
    // Fixture « P4 » : partie jouée 6 mois avec l'ANCIEN flux (guichet retiré de l'état).
    let ancienne = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    delete ancienne.guichet
    for (let i = 0; i < 6; i++) {
      const sansGuichet = resoudreTour(ancienne, {}).etat
      delete sansGuichet.guichet // l'ancien moteur ne posait jamais ce champ
      ancienne = sansGuichet
    }
    expect(ancienne.guichet).toBeUndefined()
    const fixture = JSON.parse(JSON.stringify(ancienne)) as EtatPartie
    // Premier tour après chargement : migration douce + signatures par défaut du pilote.
    const migre = resoudreTour(fixture, { signerToutParapheur: true })
    const g = migre.etat.guichet!
    expect(g.periodiciteUrssaf).toBe('MENSUELLE')
    expect(g.manquantes12Mois).toBe(0)
    expect(migre.rapport.guichet?.manquantes ?? []).toHaveLength(0)
    expect(
      migre.etat.compteurs.penalitesEnAttente.filter((l) => l.libelle.includes('déclaration')),
    ).toHaveLength(0)
    expect(migre.etat.scoreLegalite).toBe(fixture.scoreLegalite)
    // L'amortisseur anti-double-imposition : le premier solde IS sortira à 0 €.
    expect(g.acomptesISVersesN1).toBe(fixture.compteurs.isN1)
    expectClose(
      migre.rapport.tresoFin,
      migre.rapport.tresoDebut + migre.rapport.totalEncaissements - migre.rapport.totalDecaissements,
      1e-6,
    )
    // La partie continue sans heurt (2 tours de plus, signatures par défaut).
    const suite = avancerNMois(migre.etat, 2)
    expect(suite.etat.gameOver).toBeNull()
    expect(suite.etat.guichet!.manquantes12Mois).toBe(0)
  })
})

// ————————————————————————— Mandat EC & DAF (§5.3, §2.3) —————————————————————————

describe('mandat expert-comptable et DAF', () => {
  it('refusé tant que le déblocage n’est pas mérité (12 mois sans manquement)', () => {
    const { etat, rapport } = resoudreTour(partie(), { mandatExpertComptable: true, signerToutParapheur: true })
    expect(etat.guichet!.mandatEC).toBeUndefined()
    expect(rapport.alertes.some((a) => a.includes('Mandat expert-comptable refusé'))).toBe(true)
  })

  it('débloqué à 12 mois sans manquement : auto-signature au montant exact + honoraires mensuels ; résilié après 2 mois d’honoraires impayés', () => {
    const e = avancerNMois(partie(), 3, () => ({ declarationsSignees: {} })).etat
    e.guichet!.moisConsecutifsSansManquement = GUICHET_DESIGN.moisSansManquementPourMandat
    const souscrit = resoudreTour(e, { mandatExpertComptable: true, declarationsSignees: {} })
    expect(souscrit.etat.guichet!.mandatEC?.actif).toBe(true)
    // Le pli du tour (première déclaration micro) a été signé PAR LE MANDAT, sans décision.
    expect(souscrit.rapport.guichet?.signees.length).toBeGreaterThan(0)
    expect(souscrit.rapport.guichet?.manquantes ?? []).toHaveLength(0)
    expect(souscrit.rapport.guichet?.noteEC).toContain('mandat')
    const honoraires = ligne(souscrit.rapport.decaissements, 'Honoraires expert-comptable')
    expect(honoraires).toBeDefined()
    expectClose(honoraires!.montant, GUICHET_DESIGN.honorairesECMensuels.MICRO, 1e-9)
    // Trésorerie clouée au plancher, sans clientèle ni pli d'événement à encaissement (la
    // file d'attente est purgée) : les honoraires sont impayés deux mois de suite — l'EC
    // résilie au 2e mois.
    const ruine = structuredClone(souscrit.etat)
    ruine.treso = -ruine.entreprise.decouvertAutorise
    ruine.segments = []
    ruine.factures = []
    ruine.evenementsEnAttente = []
    const mois1 = resoudreTour(ruine, { declarationsSignees: {} })
    expect(mois1.etat.guichet!.mandatEC?.moisHonorairesImpayes).toBe(1)
    const mois2 = resoudreTour(
      { ...mois1.etat, treso: -mois1.etat.entreprise.decouvertAutorise, evenementsEnAttente: [] },
      { declarationsSignees: {} },
    )
    expect(mois2.etat.guichet!.mandatEC).toBeUndefined()
    expect(mois2.rapport.alertes.some((a) => a.includes('la charité'))).toBe(true)
  })

  it('résiliation volontaire : le parapheur revient au joueur', () => {
    const e = avancerNMois(partie(), 2, () => ({ declarationsSignees: {} })).etat
    e.guichet!.moisConsecutifsSansManquement = GUICHET_DESIGN.moisSansManquementPourMandat
    const souscrit = resoudreTour(e, { mandatExpertComptable: true, declarationsSignees: {} }).etat
    expect(souscrit.guichet!.mandatEC?.actif).toBe(true)
    const resilie = resoudreTour(souscrit, { mandatExpertComptable: false, declarationsSignees: {} })
    expect(resilie.etat.guichet!.mandatEC).toBeUndefined()
  })

  it('DAF en poste (organigramme FINANCE) : auto-signature avec note, sans mandat', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 100_000 })
    base.salaries = [salarieTest()]
    base.directeurs = [
      { id: 'daf-1', poste: 'FINANCE', nom: 'Clara Steinmetz', brutMensuel: 8_000, competence: 0.9, moisEmbauche: 1 },
    ]
    const tour1 = resoudreTour(base, {}) // pli DSN généré à la clôture
    const tour2 = resoudreTour(tour1.etat, {}) // AUCUNE décision : le DAF signe
    expect(tour2.rapport.guichet?.signees.length).toBeGreaterThan(0)
    expect(tour2.rapport.guichet?.manquantes ?? []).toHaveLength(0)
    expect(tour2.rapport.guichet?.noteEC).toContain('directeur financier')
  })
})

// ————————————————————————— Garde-fou UI (R2) —————————————————————————

describe('consequencesSiManquante — les chiffres du garde-fou viennent du moteur', () => {
  it('micro : pénalité forfaitaire exacte + base de taxation d’office annoncée', () => {
    const e = avancerNMois(partie(), 3, () => ({ declarationsSignees: {} })).etat
    const p = pli(e, 'URSSAF_MICRO')!
    const consequences = consequencesSiManquante(p, e)
    expectClose(consequences.penaliteImmediate, penaliteDeclarationManquante(), 1e-9)
    expect(consequences.details.join(' ')).toContain(String(Math.round(penaliteDeclarationManquante())))
  })

  it('signaturesAuPreRempli : politique bot — tous les plis signables, jamais les pièges', () => {
    let e = partie({ seed: 7, difficulte: 'CAUCHEMAR' })
    while (pli(e, 'PIEGE') === undefined) e = resoudreTour(e, { declarationsSignees: {} }).etat
    const signatures = signaturesAuPreRempli(e)
    const piegeId = pli(e, 'PIEGE')!.id
    expect(Object.keys(signatures)).not.toContain(piegeId)
    const signables = e.guichet!.declarations.filter(
      (d) => d.type !== 'PIEGE' && (d.statut === 'A_TRAITER' || d.statut === 'MANQUANTE' || d.statut === 'MISE_EN_DEMEURE'),
    )
    expect(Object.keys(signatures)).toHaveLength(signables.length)
  })
})
