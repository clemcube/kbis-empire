// Tests de resoudreTour : pureté, réconciliation de trésorerie, échéancier fiscal aux vraies
// dates (URSSAF le 5, acomptes IS le 15), ARE, bascule de franchise TVA, cessation → liquidation,
// décisions mensuelles, et score V1.

import { describe, expect, it } from 'vitest'
import { creerPartie, type CreerPartieInput } from '../../../src/engine/sim/init'
import { resoudreTour, avancerNMois } from '../../../src/engine/sim/turnResolver'
import { calculerScoreV1 } from '../../../src/engine/sim/score'
import { calcMicroSocial } from '../../../src/engine/fiscal/microSocial'
import { ARCHETYPES, SIM_DESIGN } from '../../../src/data/archetypes'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import type { EtatPartie, Salarie } from '../../../src/engine/sim/state'
import { expectClose } from '../../helpers'

function partie(patch?: Partial<CreerPartieInput>): EtatPartie {
  return creerPartie({
    seed: 42,
    archetypeId: 'food-truck',
    nomEntreprise: 'Chez Test',
    statut: 'MICRO',
    difficulte: 'REALISTE',
    modeRun: 'EMPIRE',
    ...patch,
  })
}

function ligne(lignes: { libelle: string; montant: number }[], prefixe: string) {
  return lignes.find((l) => l.libelle.startsWith(prefixe))
}

describe('resoudreTour — pureté et réconciliation', () => {
  it("ne mute jamais l'état d'entrée", () => {
    const etat = partie()
    const avant = JSON.stringify(etat)
    resoudreTour(etat, { prixVente: 14, budgetMarketing: 500, investissementStock: 1_000 })
    expect(JSON.stringify(etat)).toBe(avant)
  })

  it('réconciliation exacte : tresoFin = tresoDebut + Σ encaissements − Σ décaissements', () => {
    const { etat, rapport } = resoudreTour(partie(), {})
    expectClose(
      rapport.tresoFin,
      rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements,
      1e-6,
    )
    expect(etat.treso).toBe(rapport.tresoFin)
    expect(etat.meta.mois).toBe(2)
    expect(etat.meta.moisCalendaire).toBe(2)
    expect(etat.historique).toHaveLength(1)
  })

  it('état gameOver : renvoyé inchangé avec un rapport inerte alerté', () => {
    const mort: EtatPartie = { ...partie(), gameOver: 'LIQUIDATION_JUDICIAIRE' }
    const { etat, rapport } = resoudreTour(mort, {})
    expect(etat).toBe(mort)
    expect(rapport.totalEncaissements).toBe(0)
    expect(rapport.totalDecaissements).toBe(0)
    expect(rapport.alertes[0]).toContain('LIQUIDATION_JUDICIAIRE')
  })
})

describe('resoudreTour — échéancier fiscal (Guichet réel, P5bis)', () => {
  it('URSSAF micro : première déclaration à 90 jours (tour 4), CA cumulé des 3 premiers mois, décaissée au jour limite légal une fois signée (croisé avec calcMicroSocial)', () => {
    // Tours 1-3 (délai légal des 90 jours) : AUCUNE échéance URSSAF micro, même en signant tout.
    let e = partie()
    let caCumule = 0
    for (let tour = 1; tour <= 3; tour++) {
      const r = resoudreTour(e, { signerToutParapheur: true })
      expect(ligne(r.rapport.decaissements, 'URSSAF')).toBeUndefined()
      caCumule += r.etat.compteurs.caEncaisseMoisPrecedent
      e = r.etat
    }
    // À la clôture du tour 3, le pli « première déclaration » porte le CA cumulé exact.
    const pli = e.guichet!.declarations.find((d) => d.type === 'URSSAF_MICRO')
    expect(pli).toBeDefined()
    expect(pli!.moisLimite).toBe(4)
    expect(pli!.jourLimite).toBe(LEGAL_FR_2026.micro.declarationCA.jourLimiteMensuelle)
    expectClose(pli!.montantPreRempli, caCumule, 1e-6)
    // Tour 4 signé : les cotisations exactes se décaissent (ACRE active — taux de la période).
    const r4 = resoudreTour(e, { signerToutParapheur: true })
    const urssaf = ligne(r4.rapport.decaissements, 'URSSAF — micro-social')
    expect(urssaf).toBeDefined()
    const attendu = calcMicroSocial({
      categorie: 'VENTES',
      ca: caCumule,
      acre: true, // ACRE active (12 mois au départ)
      versementLiberatoire: false,
    }).totalPrelevements
    expectClose(urssaf!.montant, attendu, 1e-6)
    expect(r4.rapport.guichet?.signees.some((s) => s.includes('première déclaration'))).toBe(true)
  })

  it('acompte IS : pli généré à la clôture de février (isN1 au-dessus du seuil), décaissé le 15 mars une fois signé', () => {
    const unMois = avancerNMois(partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 50_000 }), 1)
    // isN1 posé AVANT la clôture de février : le pli d'acompte de mars est généré avec.
    const enFevrier: EtatPartie = {
      ...unMois.etat,
      compteurs: { ...unMois.etat.compteurs, isN1: 8_000 },
    }
    const fevrier = resoudreTour(enFevrier, { signerToutParapheur: true })
    expect(fevrier.etat.meta.moisCalendaire).toBe(3)
    const pli = fevrier.etat.guichet!.declarations.find((d) => d.type === 'ACOMPTE_IS')
    expect(pli).toBeDefined()
    const { rapport } = resoudreTour(fevrier.etat, { signerToutParapheur: true })
    const acompte = ligne(rapport.decaissements, 'Acompte IS')
    expect(acompte).toBeDefined()
    expectClose(acompte!.montant, 8_000 / LEGAL_FR_2026.is.acomptes.dates.length, 1e-6)
  })

  it("isN1 sous le seuil de dispense : aucun pli d'acompte IS pour mars", () => {
    const unMois = avancerNMois(partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 50_000 }), 1)
    const enFevrier: EtatPartie = {
      ...unMois.etat,
      compteurs: { ...unMois.etat.compteurs, isN1: LEGAL_FR_2026.is.acomptes.dispenseSeuilISN1 - 1 },
    }
    const fevrier = resoudreTour(enFevrier, { signerToutParapheur: true })
    expect(fevrier.etat.guichet!.declarations.some((d) => d.type === 'ACOMPTE_IS')).toBe(false)
    const { rapport } = resoudreTour(fevrier.etat, { signerToutParapheur: true })
    expect(ligne(rapport.decaissements, 'Acompte IS')).toBeUndefined()
  })

  it('ARE : maintien intégral encaissé à rémunération nulle, droits décrémentés', () => {
    const etat = partie({ areAllocationJournaliere: 40, areMoisDroits: 6 })
    const { etat: apres, rapport } = resoudreTour(etat, {})
    const are = ligne(rapport.encaissements, 'ARE')
    expect(are).toBeDefined()
    expectClose(are!.montant, 40 * 30, 1e-6) // 30 jours indemnisés à 0 € de rémunération
    expect(apres.fondateur.areMoisRestants).toBe(5)
  })
})

describe('resoudreTour — bascule de franchise TVA', () => {
  it('CA cumulé au-delà du seuil majoré ⇒ passage immédiat au réel normal + alerte pédagogique', () => {
    const base = partie({ archetypeId: 'saas-b2b', statut: 'SASU', apportInitial: 50_000 })
    const seuils = LEGAL_FR_2026.tva.franchise.SERVICES
    const presqueAuSeuil: EtatPartie = {
      ...base,
      compteurs: { ...base.compteurs, caFactureAnnee: seuils.majore - 50 },
    }
    const { etat, rapport } = resoudreTour(presqueAuSeuil, {})
    expect(etat.compteurs.caFactureAnnee).toBeGreaterThan(seuils.majore)
    expect(etat.entreprise.regimeTVA).toBe('REEL_NORMAL')
    expect(etat.compteurs.dateFranchissementMajoreTVA).not.toBeNull()
    expect(rapport.alertes.some((a) => a.includes('franchise en base de TVA'))).toBe(true)
    expect(rapport.leSaviezVous).toContain('293 B')
  })

  it('sous le seuil majoré : la franchise tient', () => {
    const { etat } = resoudreTour(partie(), {})
    expect(etat.entreprise.regimeTVA).toBe('FRANCHISE')
  })
})

describe('resoudreTour — cessation des paiements', () => {
  it('trois mois sous le découvert autorisé ⇒ liquidation judiciaire, puis tours inertes', () => {
    const base = partie()
    const noye: EtatPartie = { ...base, treso: -60_000, segments: [] }

    const r1 = resoudreTour(noye, {})
    expect(r1.etat.cessation.active).toBe(true)
    expect(r1.etat.cessation.moisDebut).toBe(1)
    expect(r1.etat.gameOver).toBeNull()

    const r2 = resoudreTour(r1.etat, {})
    expect(r2.etat.gameOver).toBeNull()

    const r3 = resoudreTour(r2.etat, {})
    expect(r3.etat.gameOver).toBe('LIQUIDATION_JUDICIAIRE')

    const r4 = resoudreTour(r3.etat, {})
    expect(r4.etat).toBe(r3.etat)
  })

  it('la cessation se lève si la trésorerie remonte', () => {
    const base = partie()
    const sousLEau: EtatPartie = { ...base, treso: -60_000, segments: [] }
    const r1 = resoudreTour(sousLEau, {})
    const renfloue: EtatPartie = { ...r1.etat, treso: 20_000 }
    const r2 = resoudreTour(renfloue, {})
    expect(r2.etat.cessation.active).toBe(false)
    expect(r2.etat.gameOver).toBeNull()
  })
})

describe('resoudreTour — game over atteignable (impayés fiscaux, radiation)', () => {
  /**
   * Entreprise construite pour ne JAMAIS pouvoir payer l'URSSAF : EURL, un salarié à 20 000 €
   * brut (charges sociales >> trésorerie disponible) et aucune demande (segments vides).
   * Loyer/coûts fixes/assurances à zéro : la trésorerie reste AU-DESSUS du découvert (les
   * grosses échéances sont refusées, pas décaissées) — seule l'assignation des créanciers
   * publics peut déclencher la cessation, puis la boule de neige des pénalités emporte tout.
   */
  function partieInsolvable(): EtatPartie {
    const base = creerPartie({
      seed: 42,
      archetypeId: 'food-truck',
      nomEntreprise: 'Gouffre SARL',
      statut: 'EURL',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
      apportInitial: 0,
    })
    const salarie: Salarie = {
      id: 'sal-insolvable',
      poste: 'Équipier',
      brutMensuel: 20_000,
      contrat: 'CDI',
      anneeContratApprenti: null,
      moisEmbauche: 1,
      productiviteUnitesMois: 0,
    }
    return {
      ...base,
      treso: 2_000,
      segments: [],
      salaries: [salarie],
      entreprise: { ...base.entreprise, loyerMensuel: 0, coutsFixesMensuels: 0, assurancesAnnuelles: 0 },
    }
  }

  it("3 mois de DSN signée mais impayée ⇒ assignation (cessation malgré une tréso au-dessus du découvert), puis LJ", () => {
    // P5bis — la DSN de la paie de janvier s'exige en février (pli signé au tour suivant la
    // paie) : le premier impayé URSSAF tombe au tour 2, l'assignation et la LJ glissent d'un
    // mois par rapport à l'ancien flux automatique (réalisme du Guichet réel).
    let e = partieInsolvable()
    let moisAssignation: number | null = null
    let moisLJ: number | null = null
    for (let m = 1; m <= 10 && moisLJ === null; m++) {
      const { etat, rapport } = resoudreTour(e, { signerToutParapheur: true })
      if (
        moisAssignation === null &&
        rapport.alertes.some((a) => a.includes('assigne en redressement judiciaire'))
      ) {
        moisAssignation = m
        // L'assignation tombe alors que la trésorerie est AU-DESSUS du découvert autorisé.
        expect(etat.treso).toBeGreaterThanOrEqual(-etat.entreprise.decouvertAutorise)
        expect(etat.cessation.active).toBe(true)
        expect(etat.gameOver).toBeNull()
      }
      if (etat.gameOver === 'LIQUIDATION_JUDICIAIRE') moisLJ = m
      e = etat
    }
    expect(moisAssignation).toBe(SIM_DESIGN.moisImpayesFiscauxAvantAssignation + 1)
    expect(moisLJ).toBe(
      SIM_DESIGN.moisImpayesFiscauxAvantAssignation + 1 + SIM_DESIGN.moisCessationAvantLJ,
    )
    expect(e.gameOver).toBe('LIQUIDATION_JUDICIAIRE')
  })

  it('le compteur d’impayés fiscaux se remet à 0 dès que tout est payé', () => {
    const base = partie()
    const presqueAssigne: EtatPartie = {
      ...base,
      compteurs: {
        ...base.compteurs,
        moisImpayesFiscauxConsecutifs: SIM_DESIGN.moisImpayesFiscauxAvantAssignation - 1,
      },
    }
    // Tour 1 : aucune échéance fiscale impayée (micro sans CA antérieur) ⇒ remise à zéro.
    const r1 = resoudreTour(presqueAssigne, { signerToutParapheur: true })
    expect(r1.etat.compteurs.moisImpayesFiscauxConsecutifs).toBe(0)
    expect(r1.etat.cessation.active).toBe(false)
    // Tours 2-4 : la première déclaration micro (90 jours) est signée au tour 4, l'URSSAF
    // due ET payée (tréso saine) ⇒ le compteur reste à zéro.
    const r4 = avancerNMois(r1.etat, 3)
    expect(r4.rapport.decaissements.some((l) => l.libelle.startsWith('URSSAF'))).toBe(true)
    expect(r4.etat.compteurs.moisImpayesFiscauxConsecutifs).toBe(0)
    expect(r4.etat.gameOver).toBeNull()
  })

  it('une PENALITE reportée se recompose : majoration de retard ré-appliquée à chaque report', () => {
    const base = partie()
    const majoration = LEGAL_FR_2026.controles.majorationRetardDeclaratif
    const bloque: EtatPartie = {
      ...base,
      treso: -base.entreprise.decouvertAutorise, // au plancher : plus rien n'est payable
      segments: [],
      compteurs: {
        ...base.compteurs,
        penalitesEnAttente: [{ libelle: 'Majoration URSSAF — contrôle', montant: 1_000 }],
      },
    }
    const { etat } = resoudreTour(bloque, {})
    const reportee = etat.compteurs.penalitesEnAttente.find(
      (l) => l.libelle === 'Majoration URSSAF — contrôle',
    )
    expect(reportee).toBeDefined()
    expectClose(reportee!.montant, 1_000 * (1 + majoration), 1e-9)
  })

  it('score de légalité à zéro ⇒ RADIATION (interdiction de gérer), puis tours inertes', () => {
    const radie: EtatPartie = { ...partie(), scoreLegalite: 0 }
    const { etat, rapport } = resoudreTour(radie, {})
    expect(etat.gameOver).toBe('RADIATION')
    expect(rapport.alertes.some((a) => a.includes('interdiction de gérer'))).toBe(true)
    const apres = resoudreTour(etat, {})
    expect(apres.etat).toBe(etat)
  })
})

describe('resoudreTour — décisions mensuelles', () => {
  it('embauche : salarié créé avec la productivité de l’archétype ; licenciement : retiré', () => {
    const r1 = resoudreTour(partie(), {
      embauches: [{ poste: 'Équipier', brutMensuel: 1_900, contrat: 'CDI' }],
    })
    expect(r1.etat.salaries).toHaveLength(1)
    expect(r1.etat.salaries[0]!.id).toBe('sal-m1-0')
    expect(r1.etat.salaries[0]!.productiviteUnitesMois).toBe(
      ARCHETYPES['food-truck']!.capaciteUnitesParSalarie,
    )
    const r2 = resoudreTour(r1.etat, { licenciements: ['sal-m1-0'] })
    expect(r2.etat.salaries).toHaveLength(0)
  })

  it('prix et marketing appliqués ; le budget marketing est décaissé', () => {
    const { etat, rapport } = resoudreTour(partie(), { prixVente: 14, budgetMarketing: 300 })
    expect(etat.entreprise.prixVente).toBe(14)
    expect(etat.entreprise.budgetMarketing).toBe(300)
    const marketing = ligne(rapport.decaissements, 'Budget marketing')
    expect(marketing).toBeDefined()
    expect(marketing!.montant).toBe(300)
  })

  it("investissement en stock : décaissé, puis consommé par les coûts variables suivants", () => {
    const { etat, rapport } = resoudreTour(partie(), { investissementStock: 2_000 })
    expect(ligne(rapport.decaissements, 'Investissement en stock')!.montant).toBe(2_000)
    // Le stock a absorbé une partie des coûts variables du mois.
    expect(etat.entreprise.stocksValeur).toBeLessThan(2_000)
  })

  it('événements en attente : résolus au tour suivant (défaut choix 0), file purgée', () => {
    const base = partie()
    const avecAttente: EtatPartie = {
      ...base,
      evenementsEnAttente: [{ evenementId: 'ctrl-urssaf', moisTirage: 0 }],
    }
    const { etat } = resoudreTour(avecAttente, { reponsesEvenements: { 'ctrl-urssaf': 0 } })
    // Toute entrée restante vient du tirage de CE tour — l'ancienne a été consommée.
    expect(etat.evenementsEnAttente.every((a) => a.moisTirage === avecAttente.meta.mois)).toBe(true)
  })

  it('carnet de commandes plafonné à 3 mois de capacité, demande excédentaire perdue + alerte', () => {
    const base = partie()
    const microCapacite: EtatPartie = {
      ...base,
      entreprise: { ...base.entreprise, capaciteUnitesFondateur: 1 },
    }
    const { etat, rapport } = resoudreTour(microCapacite, {})
    const capacite = 1 * (0.5 + 80 / 200) // énergie 80, aucun salarié
    expect(etat.carnetCommandesUnites).toBeLessThanOrEqual(3 * capacite + 1e-9)
    expect(rapport.alertes.some((a) => a.includes('saturé'))).toBe(true)
  })
})

describe('resoudreTour — prêts', () => {
  it("prêt d'honneur : débloqué immédiatement, montant borné au minimum légal, taux zéro", () => {
    const { min } = LEGAL_FR_2026.aidesCreateur.pretHonneur
    const { etat, rapport } = resoudreTour(partie(), {
      demandePret: { type: 'HONNEUR', montant: min / 2, dureeMois: 36 },
    })
    expect(ligne(rapport.encaissements, "Prêt d'honneur")!.montant).toBe(min)
    expect(etat.prets.some((p) => p.type === 'HONNEUR' && p.tauxAnnuel === 0)).toBe(true)
  })

  it('prêt bancaire : accordé quand le CA annualisé le permet, refusé avec alerte sinon', () => {
    const base = partie()
    const avecCA: EtatPartie = {
      ...base,
      compteurs: { ...base.compteurs, caEncaisseMoisPrecedent: 10_000 },
    }
    const accepte = resoudreTour(avecCA, {
      demandePret: { type: 'BANCAIRE', montant: 20_000, dureeMois: 60 },
    })
    expect(ligne(accepte.rapport.encaissements, 'Prêt bancaire')!.montant).toBe(20_000)
    expect(accepte.etat.prets.some((p) => p.type === 'BANCAIRE')).toBe(true)

    const refuse = resoudreTour(partie(), {
      demandePret: { type: 'BANCAIRE', montant: 500_000, dureeMois: 60 },
    })
    expect(refuse.etat.prets).toHaveLength(0)
    expect(refuse.rapport.alertes.some((a) => a.includes('Prêt bancaire refusé'))).toBe(true)
  })

  it("mensualité payée : le prêt s'amortit (principal réduit, compteur décrémenté)", () => {
    const base = partie()
    const avecPret: EtatPartie = {
      ...base,
      prets: [
        {
          id: 'p1',
          type: 'BANCAIRE',
          principalRestant: 10_000,
          tauxAnnuel: 0.04,
          mensualite: 500,
          moisRestants: 20,
        },
      ],
    }
    const { etat, rapport } = resoudreTour(avecPret, {})
    expect(ligne(rapport.decaissements, 'Mensualité prêt p1')).toBeDefined()
    expect(etat.prets[0]!.moisRestants).toBe(19)
    expect(etat.prets[0]!.principalRestant).toBeLessThan(10_000)
  })
})

describe('resoudreTour — plafond micro', () => {
  it("franchissement en cours d'année : alerte + le-saviez-vous, mais pas de sortie immédiate", () => {
    const base = partie()
    const plafond = LEGAL_FR_2026.micro.plafondsCA.VENTES
    const auBord: EtatPartie = {
      ...base,
      compteurs: { ...base.compteurs, caEncaisseAnnee: plafond },
    }
    const { etat, rapport } = resoudreTour(auBord, {})
    expect(rapport.alertes.some((a) => a.includes('Plafond micro dépassé'))).toBe(true)
    expect(rapport.leSaviezVous).toContain('deux années consécutives')
    expect(etat.entreprise.regimeImposition).toBe('IR_MICRO')
  })

  it("bascule d'année : premier dépassement compté, second dépassement ⇒ sortie du régime micro", () => {
    const base = partie()
    const plafond = LEGAL_FR_2026.micro.plafondsCA.VENTES
    const enJanvier = (anneesDepassement: number): EtatPartie => ({
      ...base,
      meta: { ...base.meta, mois: 13, moisCalendaire: 1, annee: base.meta.annee + 1 },
      compteurs: {
        ...base.compteurs,
        caEncaisseAnnee: plafond + 20_000,
        anneesDepassementPlafondMicro: anneesDepassement,
      },
    })
    const premier = resoudreTour(enJanvier(0), {})
    expect(premier.etat.entreprise.regimeImposition).toBe('IR_MICRO')
    expect(premier.etat.compteurs.anneesDepassementPlafondMicro).toBe(1)

    const second = resoudreTour(enJanvier(1), {})
    expect(second.etat.entreprise.statut).toBe('EI_REEL')
    expect(second.etat.entreprise.regimeImposition).toBe('IR_REEL')
    expect(second.rapport.alertes.some((a) => a.includes('Sortie du régime micro'))).toBe(true)
  })
})

describe('resoudreTour — garde-fous', () => {
  it('archétype inconnu : erreur explicite', () => {
    const base = partie()
    const casse: EtatPartie = {
      ...base,
      entreprise: { ...base.entreprise, archetypeId: 'inexistant' },
    }
    expect(() => resoudreTour(casse, {})).toThrow(/archétype inconnu/)
  })
})

describe('calculerScoreV1', () => {
  it('paliers de titres : Survivant / Patron / Bâtisseur / Radié', () => {
    const base = partie() // tréso de départ < 50 000, résultat cumulé 0
    expect(calculerScoreV1(base).titre).toBe('Survivant')
    expect(calculerScoreV1({ ...base, treso: 100_000 }).titre).toBe('Patron')
    expect(calculerScoreV1({ ...base, treso: 600_000 }).titre).toBe('Bâtisseur')
    expect(calculerScoreV1({ ...base, gameOver: 'RADIATION' }).titre).toBe('Radié')
  })

  it('le score est pondéré par le score de légalité et plancher à 0', () => {
    const base = partie()
    const patron = calculerScoreV1({ ...base, treso: 100_000 })
    const louche = calculerScoreV1({ ...base, treso: 100_000, scoreLegalite: 50 })
    expectClose(louche.score, patron.score / 2, 1e-6)
    expect(calculerScoreV1({ ...base, treso: -100_000 }).score).toBe(0)
  })

  it("l'EBITDA annualisé entre dans la valorisation (multiple 4)", () => {
    const base = partie()
    const enJuillet: EtatPartie = {
      ...base,
      meta: { ...base.meta, moisCalendaire: 7 },
      compteurs: { ...base.compteurs, resultatCumuleAnnee: 6_000 }, // 1 000 €/mois sur 6 mois
    }
    // tréso de départ (design archétype) + prélèvements + 12 000 (EBITDA annualisé) × 4
    const attendu = base.treso + base.fondateur.patrimoineNetPreleve + 12_000 * 4
    expectClose(calculerScoreV1(enJuillet).score, attendu, 1e-6)
  })
})
