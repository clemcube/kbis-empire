// P2 — Échéancier mensuel aux vraies dates fiscales + flux de trésorerie (actes I-II).
// Moteur pur (R5) : aucune mutation d'entrée, stochasticité uniquement via le paramètre rng.
// Les dates LÉGALES (acomptes IS, CFE, TVA) sont lues depuis LEGAL_FR_2026 (R1) ; les jours
// de convention de jeu (loyer, prêt, salaires, pénalités) sont des constantes de design locales.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import type { Rng } from '../rng'
import type { Echeance, EtatPartie, Facture, LigneFlux, Salarie, SegmentMarche } from '../sim/state'
import { calcMicroSocial } from '../fiscal/microSocial'
import { coutApprenti, coutEmployeur, tauxPatronal } from '../fiscal/salaryCost'
import { cotisationsTNS } from '../fiscal/tnsContribs'
import { acomptesIS } from '../fiscal/is'
import { calcCFE } from '../fiscal/cfe'
import { acreFacteurExoneration } from '../social/acre'
import { etapeRelance, penalitesRetard } from './receivables'

// Jours d'échéance — conventions de jeu (dates contractuelles, PAS des dates légales) :
const JOUR_LOYER_ET_CHARGES = 1
const JOUR_PRET = 10
const JOUR_PENALITES = 25
const JOUR_SALAIRES = 28
/** Police d'assurance annuelle payée en janvier (convention de jeu). */
const MOIS_ASSURANCE = 1
const MOIS_PAR_AN = 12
/** Un tour = un mois de 30 jours (convention de jeu pour les compteurs de retard). */
const JOURS_PAR_MOIS = 30
/** Probabilité de retard de paiement si le segment d'une facture est introuvable (design). */
const PROBA_RETARD_DEFAUT = 0.1
// Jour légal de l'échéance URSSAF/DSN (paramètre APPROX de la table légale : 5 ou 15 selon
// l'effectif et la périodicité de paie — le 5 est retenu).
const JOUR_URSSAF = LEGAL_FR_2026.echeancesSociales.jourUrssaf

/** Année civile de création, dérivée du mois de jeu de création et du calendrier courant. */
export function anneeCivileCreation(etat: EtatPartie): number {
  const indexMoisCourant = etat.meta.annee * MOIS_PAR_AN + (etat.meta.moisCalendaire - 1)
  const indexMoisCreation = indexMoisCourant - (etat.meta.mois - etat.entreprise.moisCreation)
  return Math.floor(indexMoisCreation / MOIS_PAR_AN)
}

// APPROX : l'effectif courant tient lieu d'effectif du mois précédent (paie décalée d'un mois,
// effectif supposé stable sur un mois). Exportée pour le Guichet réel (P5bis) : le pli DSN
// est pré-rempli avec les charges ARRÊTÉES à la clôture du mois de paie.
export function chargesSocialesSalaries(salaries: readonly Salarie[]): number {
  const effectif = salaries.length
  let total = 0
  for (const salarie of salaries) {
    if (salarie.contrat === 'APPRENTI') {
      if (salarie.anneeContratApprenti === null) continue
      const apprenti = coutApprenti({ anneeContrat: salarie.anneeContratApprenti, effectif })
      total +=
        apprenti.chargesSalariales +
        apprenti.remunerationBrute * tauxPatronal(apprenti.remunerationBrute)
    } else {
      const cout = coutEmployeur({ brutMensuel: salarie.brutMensuel, effectif })
      total += cout.chargesPatronales + cout.chargesSalariales
    }
  }
  return total
}

// Fondateur au régime réel : TNS (EI réel, EURL — SARL : gérance majoritaire supposée en
// actes I-II, APPROX) ou assimilé salarié (SASU/SAS, rému stockée = net versé, 0 rému = 0 cotisation).
function cotisationsFondateur(etat: EtatPartie): number {
  const { entreprise, fondateur, meta } = etat
  const socialDirigeant = LEGAL_FR_2026.statuts[entreprise.statut].socialDirigeant
  if (socialDirigeant === 'ASSIMILE_SALARIE') {
    return fondateur.remunerationMensuelle * LEGAL_FR_2026.assimileSalarie.chargesSurNetDefaut
  }
  // APPROX : cotisations TNS lissées — rému mensuelle annualisée ×12 puis total ÷12,
  // sans régularisation N+1.
  const revenuAnnuel = fondateur.remunerationMensuelle * MOIS_PAR_AN
  const facteurAcre =
    entreprise.acreMoisRestants > 0
      ? acreFacteurExoneration({
          revenuAnnuelEstime: revenuAnnuel,
          moisDepuisCreation: meta.mois - entreprise.moisCreation,
        })
      : 0
  return cotisationsTNS({ revenuNet: revenuAnnuel, facteurAcre }).total / MOIS_PAR_AN
}

function salairesNets(salaries: readonly Salarie[]): number {
  const effectif = salaries.length
  let total = 0
  for (const salarie of salaries) {
    if (salarie.contrat === 'APPRENTI') {
      if (salarie.anneeContratApprenti === null) continue
      const apprenti = coutApprenti({ anneeContrat: salarie.anneeContratApprenti, effectif })
      total += apprenti.remunerationBrute - apprenti.chargesSalariales
    } else {
      total += coutEmployeur({ brutMensuel: salarie.brutMensuel, effectif }).net
    }
  }
  return total
}

/**
 * Échéancier du mois courant (etat.meta.moisCalendaire / etat.meta.annee), aux vraies dates :
 * URSSAF le 5, prêts le 10, acomptes IS le 15 (mois 3/6/9/12), CFE le 15/12, TVA le 20,
 * pénalités le 25, salaires et rémunération du fondateur le 28.
 * Les échéances de montant nul sont ignorées ; le résultat est trié par jour croissant.
 */
export function echeancesDuMois(etat: EtatPartie): Echeance[] {
  const { entreprise, fondateur, compteurs, meta } = etat
  const echeances: Echeance[] = []
  // GUICHET RÉEL (P5bis) : dès que l'état porte un guichet, les échéances DÉCLARATIVES
  // (URSSAF micro, cotisations DSN des salariés, TVA, acomptes IS, CFE) ne sont PLUS poussées
  // ici — elles naissent de la SIGNATURE des plis (turnResolver, chemin de code UNIQUE pour
  // toutes les difficultés : en DECOUVERTE/mandat/DAF la signature est simplement automatique).
  // Restent poussés : les flux non déclaratifs (loyer, prêts, salaires nets, pénalités…) et
  // les cotisations personnelles du dirigeant (prélèvement, pas une déclaration — LIMITES.md).
  const guichetActif = etat.guichet !== undefined

  // Jour 1 — loyer, charges fixes, assurance annuelle en janvier.
  echeances.push({
    jour: JOUR_LOYER_ET_CHARGES,
    libelle: 'Loyer',
    type: 'LOYER',
    montant: entreprise.loyerMensuel,
  })
  echeances.push({
    jour: JOUR_LOYER_ET_CHARGES,
    libelle: 'Charges fixes',
    type: 'CHARGES_FIXES',
    montant: entreprise.coutsFixesMensuels,
  })
  if (meta.moisCalendaire === MOIS_ASSURANCE) {
    echeances.push({
      jour: JOUR_LOYER_ET_CHARGES,
      libelle: 'Assurances annuelles',
      type: 'ASSURANCE',
      montant: entreprise.assurancesAnnuelles,
    })
  }

  // Jour 5 — URSSAF : micro-social sur le CA encaissé du mois précédent, ou charges sociales
  // des salaires du mois précédent + cotisations du dirigeant au régime réel.
  // Guichet actif : le micro-social et les cotisations DSN passent par les plis signés ;
  // seules les cotisations personnelles du dirigeant restent prélevées automatiquement.
  if (entreprise.regimeImposition === 'IR_MICRO') {
    if (entreprise.categorieMicro !== null && !guichetActif) {
      const micro = calcMicroSocial({
        categorie: entreprise.categorieMicro,
        ca: compteurs.caEncaisseMoisPrecedent,
        acre: entreprise.acreMoisRestants > 0,
        versementLiberatoire: entreprise.vflActive,
      })
      echeances.push({
        jour: JOUR_URSSAF,
        libelle: 'URSSAF — micro-social (CA du mois précédent)',
        type: 'URSSAF',
        montant: micro.totalPrelevements,
      })
    }
  } else {
    echeances.push({
      jour: JOUR_URSSAF,
      libelle: guichetActif
        ? 'URSSAF — cotisations personnelles du dirigeant'
        : 'URSSAF — cotisations sur salaires du mois précédent',
      type: 'URSSAF',
      montant:
        (guichetActif ? 0 : chargesSocialesSalaries(etat.salaries)) + cotisationsFondateur(etat),
    })
  }

  // Jour 10 — mensualités des prêts en cours.
  for (const pret of etat.prets) {
    if (pret.moisRestants > 0) {
      echeances.push({
        jour: JOUR_PRET,
        libelle: `Mensualité prêt ${pret.id}`,
        type: 'PRET',
        montant: pret.mensualite,
      })
    }
  }

  // Le 15 des mois 3/6/9/12 — acomptes IS (dates légales lues dans LEGAL_FR_2026 via acomptesIS).
  if (entreprise.regimeImposition === 'IS' && !guichetActif) {
    for (const acompte of acomptesIS(compteurs.isN1)) {
      const [moisStr, jourStr] = acompte.date.split('-')
      if (Number(moisStr) === meta.moisCalendaire) {
        echeances.push({
          jour: Number(jourStr),
          libelle: 'Acompte IS',
          type: 'ACOMPTE_IS',
          montant: acompte.montant,
        })
      }
    }
  }

  // Le 15/12 — CFE (date légale LEGAL_FR_2026.cfe.echeance).
  const [moisCFEStr, jourCFEStr] = LEGAL_FR_2026.cfe.echeance.split('-')
  if (Number(moisCFEStr) === meta.moisCalendaire && !guichetActif) {
    const cfe = calcCFE({
      annee: meta.annee,
      anneeCreation: anneeCivileCreation(etat),
      ca: compteurs.caEncaisseAnnee,
      baseCommunale: entreprise.baseCFECommunale,
    })
    echeances.push({ jour: Number(jourCFEStr), libelle: 'CFE', type: 'CFE', montant: cfe.montant })
  }

  // Jour 20 — TVA : CA3 mensuelle (réel normal) ou acomptes juillet/décembre (réel simplifié).
  const jourTVA = LEGAL_FR_2026.tva.reelNormal.jourEcheanceDefaut
  if (entreprise.regimeTVA === 'REEL_NORMAL' && !guichetActif) {
    echeances.push({
      jour: jourTVA,
      libelle: 'TVA — CA3 du mois précédent',
      type: 'TVA',
      montant: Math.max(0, compteurs.tvaCollecteeMoisPrecedent - compteurs.tvaDeductibleMoisPrecedent),
    })
  } else if (entreprise.regimeTVA === 'REEL_SIMPLIFIE' && !guichetActif) {
    for (const acompte of LEGAL_FR_2026.tva.reelSimplifie.acomptes) {
      if (acompte.mois === meta.moisCalendaire) {
        echeances.push({
          jour: jourTVA,
          libelle: 'TVA — acompte du réel simplifié',
          type: 'TVA',
          montant: acompte.part * compteurs.tvaNetteDueN1,
        })
      }
    }
  }

  // Jour 25 — pénalités en attente (contrôles, retards déclaratifs…).
  for (const ligne of compteurs.penalitesEnAttente) {
    echeances.push({
      jour: JOUR_PENALITES,
      libelle: ligne.libelle,
      type: 'PENALITE',
      montant: ligne.montant,
    })
  }

  // Jour 28 — salaires nets et rémunération du fondateur.
  echeances.push({
    jour: JOUR_SALAIRES,
    libelle: 'Salaires nets',
    type: 'SALAIRES',
    montant: salairesNets(etat.salaries),
  })
  echeances.push({
    jour: JOUR_SALAIRES,
    libelle: 'Rémunération du fondateur',
    type: 'REMUNERATION_FONDATEUR',
    montant: fondateur.remunerationMensuelle,
  })

  return echeances.filter((echeance) => echeance.montant > 0).sort((a, b) => a.jour - b.jour)
}

/**
 * Paie les échéances dans l'ordre chronologique (tri par jour, stable). Une échéance est payée
 * si la trésorerie après paiement reste ≥ −découvert autorisé ; sinon elle est impayée et on
 * CONTINUE (une échéance suivante plus petite peut passer). Aucune mutation d'entrée.
 */
export function payerEcheances(input: {
  treso: number
  echeances: Echeance[]
  decouvertAutorise: number
}): { tresoFinale: number; payees: Echeance[]; impayees: Echeance[] } {
  const triees = [...input.echeances].sort((a, b) => a.jour - b.jour)
  const payees: Echeance[] = []
  const impayees: Echeance[] = []
  let treso = input.treso
  for (const echeance of triees) {
    if (treso - echeance.montant >= -input.decouvertAutorise) {
      treso -= echeance.montant
      payees.push(echeance)
    } else {
      impayees.push(echeance)
    }
  }
  return { tresoFinale: treso, payees, impayees }
}

/**
 * Encaissement des factures clients arrivées à échéance (moisEcheance ≤ moisCourant).
 * Chaque facture due est payée ce mois avec probabilité 1 − probaRetardPaiement du segment
 * (défaut design si segment introuvable) ; sinon +30 jours de retard et étape de relance mise
 * à jour. Une facture payée en retard encaisse aussi les pénalités légales (assises sur le TTC).
 * totalTTC = total encaissé sur le mois (TTC des factures + pénalités). Aucune mutation d'entrée.
 */
export function encaisserFactures(input: {
  factures: Facture[]
  moisCourant: number
  segments: SegmentMarche[]
  rng: Rng
}): { factures: Facture[]; lignes: LigneFlux[]; totalTTC: number; tvaCollectee: number } {
  const factures: Facture[] = []
  const lignes: LigneFlux[] = []
  let totalTTC = 0
  let tvaCollectee = 0

  for (const facture of input.factures) {
    if (facture.payee || facture.moisEcheance > input.moisCourant) {
      factures.push(facture)
      continue
    }
    const segment = input.segments.find((s) => s.id === facture.segmentId)
    const probaRetard = segment?.probaRetardPaiement ?? PROBA_RETARD_DEFAUT
    if (input.rng.next() >= 1 - probaRetard) {
      const retardJours = facture.retardJours + JOURS_PAR_MOIS
      factures.push({ ...facture, retardJours, etapeRelance: etapeRelance(retardJours) })
      continue
    }
    const ttc = facture.montantHT * (1 + facture.tauxTVA)
    totalTTC += ttc
    tvaCollectee += facture.montantHT * facture.tauxTVA
    lignes.push({ libelle: `Facture ${facture.id}`, montant: ttc })
    if (facture.retardJours > 0) {
      const penalites = penalitesRetard({ montant: ttc, joursRetard: facture.retardJours }).total
      totalTTC += penalites
      lignes.push({ libelle: `Pénalités de retard — facture ${facture.id}`, montant: penalites })
    }
    factures.push({ ...facture, payee: true })
  }

  return { factures, lignes, totalTTC, tvaCollectee }
}
