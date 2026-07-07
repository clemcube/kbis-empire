// P2 — Résolution d'un tour mensuel (actes I-II) : la boucle qui assemble décisions, marché,
// échéancier fiscal aux vraies dates, encaissements, événements et clôture comptable.
// Moteur PUR (R5) : l'état d'entrée n'est JAMAIS muté (clone de travail), zéro Math.random /
// Date.now — tous les flux aléatoires dérivent de (seed, mois, domaine) via des forks nommés (R6).
// Contrat de réconciliation : tresoFin = tresoDebut + Σ encaissements − Σ décaissements, EXACT :
// chaque mouvement de trésorerie du tour produit exactement une ligne du rapport.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { ARCHETYPES, DIFFICULTES, SIM_DESIGN } from '../../data/archetypes'
import { EVENTS_ACTES_1_2 } from '../../data/events'
import { createRng } from '../rng'
import { facteurSaisonnier, evoluerMacroCycle } from '../market/seasonality'
import { calculerDemande } from '../market/demand'
import { adapterConcurrents } from '../market/competitors'
import { echeancesDuMois, encaisserFactures, payerEcheances } from '../finance/cashflow'
import { avancerPret, creerPret, evaluerDemandePret } from '../finance/loans'
import { calculerBFR } from '../finance/bfr'
import {
  appliquerEffets,
  multiplicateurActif,
  purgerEffetsExpires,
  tirerEvenements,
} from '../events/eventEngine'
import { areMaintien } from '../social/are'
import { calcIS } from '../fiscal/is'
import { evalFranchiseTVA } from '../fiscal/vat'
import type { CategorieFranchiseTVA } from '../types'
import type {
  DecisionsMensuelles,
  Echeance,
  EtatPartie,
  Facture,
  LigneFlux,
  RapportMensuel,
  ResultatTour,
  Salarie,
  TypeEcheance,
} from './state'

// ————————————————————————————— Constantes de DESIGN (pas de valeurs légales) —————————————————————————————

/** Un tour = un mois de 30 jours (convention de jeu, alignée sur cashflow.ts). */
const JOURS_PAR_MOIS = 30
const MOIS_PAR_AN = 12
/** Le carnet de commandes est plafonné à 3 mois de capacité — au-delà, la demande est perdue. */
const PLAFOND_CARNET_MOIS_CAPACITE = 3
/** Relancer ses clients divise par 2 la probabilité de retard de paiement du mois (design). */
const FACTEUR_RELANCE_PROBA_RETARD = 0.5
/** Récupération d'énergie mensuelle du fondateur, érodée par la charge managériale. */
const ENERGIE_RECUP_MENSUELLE = 5
const ENERGIE_COUT_PAR_SALARIE = 0.5
/** Pénalité de légalité par échéance impayée (design pédagogique). */
const PENALITE_LEGALITE_IMPAYE = 2
/** Seuil d'alerte pédagogique d'approche de la franchise TVA (80 % du seuil de base). */
const SEUIL_ALERTE_FRANCHISE_TVA = 0.8
/** Types d'échéances majorés en cas d'impayé (retard déclaratif — LEGAL_FR_2026.controles). */
const TYPES_MAJORES_RETARD: readonly TypeEcheance[] = ['URSSAF', 'TVA', 'ACOMPTE_IS', 'SOLDE_IS']
/** Échéances fiscales et sociales dont l'impayé nourrit le compteur d'assignation (SIM_DESIGN). */
const TYPES_FISCAUX_ASSIGNATION: readonly TypeEcheance[] = ['URSSAF', 'TVA', 'ACOMPTE_IS', 'CFE']
/** Charges d'exploitation retenues dans le résultat fiscal approché (hors TVA et IS eux-mêmes). */
const TYPES_CHARGES_RESULTAT: readonly TypeEcheance[] = [
  'LOYER',
  'CHARGES_FIXES',
  'ASSURANCE',
  'URSSAF',
  'SALAIRES',
  'REMUNERATION_FONDATEUR',
  'CFE',
  'PENALITE',
]

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

function categorieFranchise(etat: EtatPartie): CategorieFranchiseTVA {
  const categorie = etat.entreprise.categorieMicro
  return categorie === 'VENTES' || categorie === 'MEUBLE_TOURISME_NC' ? 'VENTES' : 'SERVICES'
}

function rapportInerte(etat: EtatPartie, alerte: string): RapportMensuel {
  return {
    mois: etat.meta.mois,
    moisCalendaire: etat.meta.moisCalendaire,
    annee: etat.meta.annee,
    caFacture: 0,
    ventesUnites: 0,
    encaissements: [],
    decaissements: [],
    totalEncaissements: 0,
    totalDecaissements: 0,
    tresoDebut: etat.treso,
    tresoFin: etat.treso,
    partMarche: 0,
    carnetCommandesUnites: etat.carnetCommandesUnites,
    bfr: calculerBFR(etat),
    evenements: [],
    echeancesImpayees: [],
    alertes: [alerte],
    leSaviezVous: null,
  }
}

function leSaviezVousDuMois(input: {
  etat: EtatPartie
  basculeTVA: boolean
  plafondMicroFranchi: boolean
  payees: Echeance[]
}): string | null {
  const { etat, payees } = input
  const { tva, is, cfe, micro } = LEGAL_FR_2026
  if (input.basculeTVA) {
    const seuils = tva.franchise[categorieFranchise(etat)]
    return (
      `La mention « ${tva.mentionFranchise} » disparaît de vos factures : au-delà de ` +
      `${seuils.base} € de CA (seuil majoré ${seuils.majore} €), la franchise en base tombe ` +
      `et vous collectez la TVA pour l'État.`
    )
  }
  if (input.plafondMicroFranchi && etat.entreprise.categorieMicro !== null) {
    return (
      `Le plafond micro de votre catégorie est de ${micro.plafondsCA[etat.entreprise.categorieMicro]} € ` +
      `de CA encaissé par année civile : deux années consécutives de dépassement font sortir du régime.`
    )
  }
  if (payees.some((p) => p.type === 'ACOMPTE_IS')) {
    return (
      `L'IS se paie par quatre acomptes trimestriels (les 15 ${is.acomptes.dates.map((d) => d.split('-')[0]).join('/')}), ` +
      `calculés sur l'impôt de l'exercice précédent — sauf s'il était inférieur à ${is.acomptes.dispenseSeuilISN1} €.`
    )
  }
  if (payees.some((p) => p.type === 'CFE')) {
    return (
      `La CFE est due chaque 15 décembre — mais l'année de création en est exonérée, ` +
      `et la première année d'imposition bénéficie d'une réduction de ${cfe.reductionPremiereAnneeImposition * 100} %.`
    )
  }
  if (etat.entreprise.regimeTVA === 'FRANCHISE') {
    const seuils = tva.franchise[categorieFranchise(etat)]
    if (etat.compteurs.caFactureAnnee > SEUIL_ALERTE_FRANCHISE_TVA * seuils.base) {
      return (
        `Votre CA annuel approche le seuil de franchise en base de TVA (${seuils.base} €) : ` +
        `au-delà du seuil majoré (${seuils.majore} €), la TVA s'applique dès le mois du dépassement.`
      )
    }
  }
  if (etat.entreprise.regimeImposition === 'IR_MICRO' && payees.some((p) => p.type === 'URSSAF')) {
    return (
      `En micro-entreprise, les cotisations sociales se déclarent sur le CA ENCAISSÉ ` +
      `(pas facturé) du mois précédent — pas de CA, pas de cotisations.`
    )
  }
  return null
}

// ————————————————————————————— Résolution d'un tour —————————————————————————————

export function resoudreTour(etat: EtatPartie, decisions: DecisionsMensuelles): ResultatTour {
  if (etat.gameOver !== null) {
    return {
      etat,
      rapport: rapportInerte(etat, `Partie terminée (${etat.gameOver}) — plus aucun tour à résoudre.`),
    }
  }

  const archetype = ARCHETYPES[etat.entreprise.archetypeId]
  if (archetype === undefined) {
    throw new Error(`resoudreTour : archétype inconnu « ${etat.entreprise.archetypeId} »`)
  }
  const difficulte = DIFFICULTES[etat.meta.difficulte]

  // Flux RNG du tour, tous dérivés de (seed, mois) — R6.
  const rngTour = createRng(etat.meta.seed).fork('m' + etat.meta.mois)
  const rngMarche = rngTour.fork('marche')
  const rngEncaissements = rngTour.fork('encaissements')
  const rngEvenements = rngTour.fork('evenements')
  const rngRetards = rngTour.fork('retards')

  let e = structuredClone(etat)
  const mois = e.meta.mois
  const tresoDebut = e.treso
  const encaissements: LigneFlux[] = []
  const decaissements: LigneFlux[] = []
  const alertes: string[] = []
  const evenementsDuMois: { id: string; titre: string }[] = []

  /** Ventile des lignes signées (événements) entre encaissements (≥ 0) et décaissements (< 0). */
  const ranger = (lignes: LigneFlux[]): void => {
    for (const ligne of lignes) {
      if (ligne.montant >= 0) encaissements.push(ligne)
      else decaissements.push({ libelle: ligne.libelle, montant: -ligne.montant })
    }
  }

  // ————— 1. DÉCISIONS —————
  if (decisions.prixVente !== undefined) e.entreprise.prixVente = Math.max(0, decisions.prixVente)
  if (decisions.budgetMarketing !== undefined) {
    e.entreprise.budgetMarketing = Math.max(0, decisions.budgetMarketing)
  }
  if (decisions.remunerationFondateur !== undefined) {
    e.fondateur.remunerationMensuelle = Math.max(0, decisions.remunerationFondateur)
  }
  if (decisions.embauches !== undefined) {
    decisions.embauches.forEach((embauche, i) => {
      const salarie: Salarie = {
        id: `sal-m${mois}-${i}`,
        poste: embauche.poste,
        brutMensuel: embauche.brutMensuel,
        contrat: embauche.contrat,
        anneeContratApprenti:
          embauche.contrat === 'APPRENTI' ? (embauche.anneeContratApprenti ?? 1) : null,
        moisEmbauche: mois,
        productiviteUnitesMois: archetype.capaciteUnitesParSalarie,
      }
      e.salaries.push(salarie)
    })
  }
  if (decisions.licenciements !== undefined) {
    const vises = decisions.licenciements
    // APPROX — indemnités de licenciement / préavis non modélisés en P2.
    e.salaries = e.salaries.filter((s) => !vises.includes(s.id))
  }
  if (decisions.demandePret !== undefined) {
    const demande = decisions.demandePret
    if (demande.type === 'HONNEUR') {
      const pret = creerPret({ id: `pret-m${mois}`, ...demande })
      e.prets.push(pret)
      e.treso += pret.principalRestant
      encaissements.push({ libelle: `Prêt d'honneur débloqué`, montant: pret.principalRestant })
    } else {
      const verdict = evaluerDemandePret({
        montant: demande.montant,
        apportDisponible: Math.max(0, e.treso),
        // APPROX — CA annualisé estimé par la banque : dernier mois encaissé × 12.
        caAnnualise: e.compteurs.caEncaisseMoisPrecedent * MOIS_PAR_AN,
        dejaPretBancaire: e.prets.some((p) => p.type === 'BANCAIRE' && p.moisRestants > 0),
      })
      if (verdict.accorde) {
        const pret = creerPret({ id: `pret-m${mois}`, ...demande })
        e.prets.push(pret)
        e.treso += pret.principalRestant
        encaissements.push({ libelle: 'Prêt bancaire débloqué', montant: pret.principalRestant })
      } else {
        alertes.push(`Prêt bancaire refusé : ${verdict.motifRefus ?? 'motif inconnu'}`)
      }
    }
  }
  if (decisions.investissementStock !== undefined && decisions.investissementStock > 0) {
    const montant = decisions.investissementStock
    e.treso -= montant
    e.entreprise.stocksValeur += montant
    decaissements.push({ libelle: 'Investissement en stock', montant })
  }

  // Réponses aux événements en attente (index du choix, défaut 0) — la file se vide chaque tour.
  for (const attente of e.evenementsEnAttente) {
    const def = EVENTS_ACTES_1_2.find((d) => d.id === attente.evenementId)
    if (def === undefined || def.choix.length === 0) continue
    const index = decisions.reponsesEvenements?.[attente.evenementId] ?? 0
    const choix = def.choix[clamp(index, 0, def.choix.length - 1)]
    if (choix === undefined) continue
    const applique = appliquerEffets({ etat: e, effets: choix.effets, rng: rngRetards, evenementId: def.id })
    e = applique.etat
    ranger(applique.lignes)
  }
  e.evenementsEnAttente = []
  e = purgerEffetsExpires(e)

  // ————— 2. MARCHÉ —————
  const saison = facteurSaisonnier(e.saisonnalite, e.meta.moisCalendaire)
  e.macroCycle = evoluerMacroCycle(e.macroCycle, rngMarche)
  const demande = calculerDemande({
    segments: e.segments,
    concurrents: e.concurrents,
    offreJoueur: {
      prix: e.entreprise.prixVente,
      prixReference: e.entreprise.prixReference,
      reputation: e.entreprise.reputation,
      marketingMensuel: e.entreprise.budgetMarketing,
    },
    facteurSaison: saison,
    macro: e.macroCycle,
    multiplicateursDemande: multiplicateurActif(e, 'DEMANDE_MULT') * difficulte.multDemande,
    rng: rngMarche,
  })

  const capacite =
    e.entreprise.capaciteUnitesFondateur *
      (0.5 + e.fondateur.energie / 200) *
      multiplicateurActif(e, 'CAPACITE_MULT') +
    e.salaries.reduce((somme, s) => somme + s.productiviteUnitesMois, 0)

  const demandeTotale = demande.demandeJoueurUnites
  const aServir = demandeTotale + e.carnetCommandesUnites
  const ventes = Math.min(aServir, capacite)
  let carnet = Math.max(0, aServir - capacite)
  const plafondCarnet = PLAFOND_CARNET_MOIS_CAPACITE * capacite
  if (carnet > plafondCarnet + 1e-9) {
    alertes.push(
      `Carnet de commandes saturé (plafond : ${PLAFOND_CARNET_MOIS_CAPACITE} mois de capacité) — ` +
        `${Math.round(carnet - plafondCarnet)} unités de demande perdues.`,
    )
    carnet = plafondCarnet
  }
  e.carnetCommandesUnites = carnet
  const caFacture = ventes * e.entreprise.prixVente

  // Budget marketing décaissé comptant (sinon la demande serait gratuite — cohérence économique).
  if (e.entreprise.budgetMarketing > 0) {
    e.treso -= e.entreprise.budgetMarketing
    decaissements.push({ libelle: 'Budget marketing', montant: e.entreprise.budgetMarketing })
  }

  // Coûts variables : consomment le stock prépayé d'abord, le reste est payé comptant.
  const coutVariable =
    ventes * e.entreprise.prixVente * (1 - e.entreprise.margeBrute) * multiplicateurActif(e, 'COUT_MULT')
  const depuisStock = Math.min(e.entreprise.stocksValeur, coutVariable)
  e.entreprise.stocksValeur -= depuisStock
  const coutVariableCash = coutVariable - depuisStock
  if (coutVariableCash > 0) {
    e.treso -= coutVariableCash
    decaissements.push({ libelle: 'Coûts variables (achats consommés)', montant: coutVariableCash })
  }

  // Facturation par segment : B2B à délai → facture ; B2C / délai 0 → encaissé comptant.
  // APPROX — le carnet de commandes suit le mix segments de la demande du mois.
  const tauxTVAVente =
    e.entreprise.regimeTVA === 'FRANCHISE' ? 0 : LEGAL_FR_2026.tva.taux[e.entreprise.tauxTVAVentes]
  let comptantHT = 0
  let comptantTVA = 0
  for (const part of demande.parSegment) {
    const segment = e.segments.find((s) => s.id === part.segmentId)
    if (segment === undefined) continue
    const poids = demandeTotale > 0 ? part.unites / demandeTotale : 0
    const caSegmentHT = ventes * poids * e.entreprise.prixVente
    if (caSegmentHT <= 0) continue
    if (segment.b2b && segment.delaiPaiementJours > 0) {
      const facture: Facture = {
        id: `f-m${mois}-${segment.id}`,
        montantHT: caSegmentHT,
        tauxTVA: tauxTVAVente,
        moisEmission: mois,
        moisEcheance: mois + Math.max(1, Math.round(segment.delaiPaiementJours / JOURS_PAR_MOIS)),
        payee: false,
        retardJours: 0,
        etapeRelance: 'AUCUNE',
        segmentId: segment.id,
      }
      e.factures.push(facture)
    } else {
      comptantHT += caSegmentHT
      comptantTVA += caSegmentHT * tauxTVAVente
    }
  }
  if (comptantHT > 0) {
    e.treso += comptantHT + comptantTVA
    encaissements.push({ libelle: 'Ventes comptant (TTC)', montant: comptantHT + comptantTVA })
  }

  e.concurrents = adapterConcurrents({
    concurrents: e.concurrents,
    partJoueur: demande.partMarche,
    prixJoueur: e.entreprise.prixVente,
    prixReference: e.entreprise.prixReference,
    rng: rngMarche,
  })

  // ————— 3. ÉCHÉANCES & ENCAISSEMENTS —————
  const facteurRetard =
    difficulte.multProbaRetard * (decisions.relancerClients === true ? FACTEUR_RELANCE_PROBA_RETARD : 1)
  const segmentsEncaissement = e.segments.map((s) => ({
    ...s,
    probaRetardPaiement: Math.min(0.95, s.probaRetardPaiement * facteurRetard),
  }))
  const payeesAvant = new Set(e.factures.filter((f) => f.payee).map((f) => f.id))
  const encaisse = encaisserFactures({
    factures: e.factures,
    moisCourant: mois,
    segments: segmentsEncaissement,
    rng: rngEncaissements,
  })
  const facturesEncaisseesHT = encaisse.factures
    .filter((f) => f.payee && !payeesAvant.has(f.id))
    .reduce((somme, f) => somme + f.montantHT, 0)
  e.factures = encaisse.factures
  e.treso += encaisse.totalTTC
  encaissements.push(...encaisse.lignes)

  // Échéancier du mois (URSSAF le 5, prêts le 10, IS/CFE le 15, TVA le 20, pénalités le 25,
  // salaires le 28) — calculé AVANT la clôture : il s'appuie sur les compteurs du mois précédent.
  const echeances = echeancesDuMois(e)
  const paiement = payerEcheances({
    treso: e.treso,
    echeances,
    decouvertAutorise: e.entreprise.decouvertAutorise,
  })
  e.treso = paiement.tresoFinale
  for (const payee of paiement.payees) {
    decaissements.push({ libelle: payee.libelle, montant: payee.montant })
  }
  const majoration = LEGAL_FR_2026.controles.majorationRetardDeclaratif
  const penalitesSuivantes: LigneFlux[] = []
  for (const impayee of paiement.impayees) {
    alertes.push(`Échéance impayée : ${impayee.libelle} (${Math.round(impayee.montant)} €)`)
    if (impayee.type === 'PENALITE') {
      // Boule de neige réelle : chaque report d'une pénalité impayée ré-applique la majoration
      // de retard déclaratif — la dette fiscale reportée se recompose mois après mois.
      penalitesSuivantes.push({ libelle: impayee.libelle, montant: impayee.montant * (1 + majoration) })
    } else {
      const majoree = TYPES_MAJORES_RETARD.includes(impayee.type)
      penalitesSuivantes.push({
        libelle: `Impayé reporté — ${impayee.libelle}`,
        montant: impayee.montant * (1 + (majoree ? majoration : 0)),
      })
    }
    e.scoreLegalite = clamp(e.scoreLegalite - PENALITE_LEGALITE_IMPAYE, 0, 100)
  }
  e.compteurs.penalitesEnAttente = penalitesSuivantes

  // ARE — maintien : cumul intégral à rémunération nulle, abattement sinon (are.ts).
  if (e.fondateur.areMoisRestants > 0) {
    if (e.fondateur.areAllocationJournaliere > 0) {
      const are = areMaintien({
        allocationJournaliere: e.fondateur.areAllocationJournaliere,
        joursDansMois: JOURS_PAR_MOIS,
        remunerationBruteMensuelle: e.fondateur.remunerationMensuelle,
      })
      if (are.montant > 0) {
        e.treso += are.montant
        encaissements.push({
          libelle: `ARE — maintien (${are.joursIndemnises} jours indemnisés)`,
          montant: are.montant,
        })
      }
    }
    e.fondateur.areMoisRestants -= 1
  }

  // Prêts : l'amortissement n'avance que si la mensualité du mois a bien été payée.
  let interetsPrets = 0
  const mensualitesPayees = new Set(
    paiement.payees.filter((p) => p.type === 'PRET').map((p) => p.libelle),
  )
  e.prets = e.prets.map((pret) => {
    if (pret.moisRestants <= 0 || !mensualitesPayees.has(`Mensualité prêt ${pret.id}`)) return pret
    const avance = avancerPret(pret)
    interetsPrets += avance.interets
    return avance.pret
  })

  // ————— 4. ÉVÉNEMENTS —————
  const tires = tirerEvenements({
    etat: e,
    defs: EVENTS_ACTES_1_2,
    rng: rngEvenements,
    multPoidsNegatifs: difficulte.multPoidsEvenementsNegatifs,
  })
  for (const def of tires) {
    evenementsDuMois.push({ id: def.id, titre: def.titre })
    if (!e.evenementsVus.includes(def.id)) e.evenementsVus.push(def.id)
    if (def.choix.length > 1) {
      e.evenementsEnAttente.push({ evenementId: def.id, moisTirage: mois })
    } else {
      const applique = appliquerEffets({
        etat: e,
        effets: def.choix[0]?.effets ?? [],
        rng: rngEvenements,
        evenementId: def.id,
      })
      e = applique.etat
      ranger(applique.lignes)
    }
  }

  // ————— 5. CLÔTURE —————
  const compteurs = e.compteurs

  // Bascule d'année AVANT le cumul du mois : au tour de janvier (mois > 1), les cumuls
  // contiennent exactement l'année civile écoulée (janvier → décembre).
  if (e.meta.moisCalendaire === 1 && mois > 1) {
    compteurs.caN1 = compteurs.caFactureAnnee
    compteurs.tvaNetteDueN1 = Math.max(0, compteurs.tvaNetteCumuleeAnnee ?? 0)
    // APPROX — IS de l'exercice clos provisionné dans isN1 : il sera décaissé via les quatre
    // acomptes de l'année suivante (pas de ligne « solde IS » distincte en P2).
    compteurs.isN1 = calcIS({
      benefice: Math.max(0, compteurs.resultatCumuleAnnee),
      pmeEligible: true,
    }).impot
    if (e.entreprise.regimeImposition === 'IR_MICRO' && e.entreprise.categorieMicro !== null) {
      const plafond = LEGAL_FR_2026.micro.plafondsCA[e.entreprise.categorieMicro]
      if (compteurs.caEncaisseAnnee > plafond) {
        compteurs.anneesDepassementPlafondMicro = (compteurs.anneesDepassementPlafondMicro ?? 0) + 1
        if ((compteurs.anneesDepassementPlafondMicro ?? 0) >= LEGAL_FR_2026.micro.sortieRegimeApresAnneesDepassement) {
          // APPROX — sortie du régime micro : bascule en EI au réel (IR), la catégorie micro est
          // conservée à titre descriptif (nature d'activité, franchise TVA).
          e.entreprise.statut = 'EI_REEL'
          e.entreprise.regimeImposition = 'IR_REEL'
          alertes.push(
            `Sortie du régime micro-entreprise : plafond de CA dépassé deux années consécutives — ` +
              `passage en entreprise individuelle au régime réel.`,
          )
        }
      } else {
        compteurs.anneesDepassementPlafondMicro = 0
      }
    }
    compteurs.caFactureAnnee = 0
    compteurs.caEncaisseAnnee = 0
    compteurs.resultatCumuleAnnee = 0
    compteurs.tvaNetteCumuleeAnnee = 0
    compteurs.dateFranchissementMajoreTVA = null
  }

  const caEncaisseMoisHT = comptantHT + facturesEncaisseesHT
  const tvaCollecteeMois = comptantTVA + encaisse.tvaCollectee
  // APPROX — TVA déductible estimée sur les coûts variables au taux normal (nulle en franchise).
  const tvaDeductibleMois =
    e.entreprise.regimeTVA === 'FRANCHISE' ? 0 : coutVariable * LEGAL_FR_2026.tva.taux.NORMAL
  compteurs.caEncaisseMoisPrecedent = caEncaisseMoisHT
  compteurs.caFactureAnnee += caFacture
  compteurs.caEncaisseAnnee += caEncaisseMoisHT
  compteurs.tvaCollecteeMoisPrecedent = tvaCollecteeMois
  compteurs.tvaDeductibleMoisPrecedent = tvaDeductibleMois
  compteurs.tvaNetteCumuleeAnnee = (compteurs.tvaNetteCumuleeAnnee ?? 0) + tvaCollecteeMois - tvaDeductibleMois
  compteurs.brutsVersesMoisPrecedent = e.salaries.reduce((somme, s) => somme + s.brutMensuel, 0)

  // APPROX — résultat fiscal approché : CA facturé − coûts variables − marketing − charges
  // d'exploitation DUES (même impayées) − intérêts d'emprunt. Les flux exceptionnels
  // d'événements ne sont pas retraités.
  const chargesDues = echeances
    .filter((echeance) => TYPES_CHARGES_RESULTAT.includes(echeance.type))
    .reduce((somme, echeance) => somme + echeance.montant, 0)
  compteurs.resultatCumuleAnnee +=
    caFacture - coutVariable - e.entreprise.budgetMarketing - chargesDues - interetsPrets

  if (e.entreprise.acreMoisRestants > 0) e.entreprise.acreMoisRestants -= 1
  e.fondateur.energie = clamp(
    e.fondateur.energie + ENERGIE_RECUP_MENSUELLE - ENERGIE_COUT_PAR_SALARIE * e.salaries.length,
    0,
    100,
  )

  // Franchise en base de TVA : franchissement du seuil majoré en cours d'année (bascule
  // immédiate) ou du seuil de base au 1er janvier (caN1 > base ⇒ JANVIER_N1).
  let basculeTVA = false
  if (e.entreprise.regimeTVA === 'FRANCHISE') {
    const categorie = categorieFranchise(e)
    const seuils = LEGAL_FR_2026.tva.franchise[categorie]
    if (
      compteurs.caFactureAnnee > seuils.majore &&
      compteurs.caFactureAnnee - caFacture <= seuils.majore
    ) {
      compteurs.dateFranchissementMajoreTVA = `${e.meta.annee}-${String(e.meta.moisCalendaire).padStart(2, '0')}-15`
    }
    const evaluation = evalFranchiseTVA({
      categorie,
      caN1: compteurs.caN1,
      caCumuleCourant: compteurs.caFactureAnnee,
      ...(compteurs.dateFranchissementMajoreTVA !== null
        ? { dateFranchissementMajore: compteurs.dateFranchissementMajoreTVA }
        : {}),
    })
    if (evaluation.bascule?.type === 'IMMEDIATE' || evaluation.bascule?.type === 'JANVIER_N1') {
      // APPROX — la TVA ne s'applique qu'aux facturations des mois suivants (pas de rétroaction
      // sur les factures du mois de bascule).
      e.entreprise.regimeTVA = 'REEL_NORMAL'
      basculeTVA = true
      alertes.push(
        `Sortie de la franchise en base de TVA (art. 293 B du CGI) : vos ventes sont désormais ` +
          `soumises à la TVA, déclarée chaque mois (CA3, régime réel normal).`,
      )
    }
  }

  // Plafond micro : alerte pédagogique au mois du franchissement (la sortie du régime se joue
  // à la bascule d'année, sur deux dépassements consécutifs).
  let plafondMicroFranchi = false
  if (e.entreprise.regimeImposition === 'IR_MICRO' && e.entreprise.categorieMicro !== null) {
    const plafond = LEGAL_FR_2026.micro.plafondsCA[e.entreprise.categorieMicro]
    if (
      compteurs.caEncaisseAnnee > plafond &&
      compteurs.caEncaisseAnnee - caEncaisseMoisHT <= plafond
    ) {
      plafondMicroFranchi = true
      alertes.push(
        `Plafond micro dépassé (${plafond} € de CA encaissé) : un second dépassement l'an ` +
          `prochain vous fera sortir du régime micro-entreprise.`,
      )
    }
  }

  // Impayés fiscaux et sociaux consécutifs (URSSAF/TVA/IS/CFE) : au seuil SIM_DESIGN, les
  // créanciers publics assignent en redressement judiciaire — même trésorerie au-dessus du
  // découvert. Un seul mois où tout est payé remet le compteur à zéro.
  const impayeFiscalCeMois = paiement.impayees.some((impayee) =>
    TYPES_FISCAUX_ASSIGNATION.includes(impayee.type),
  )
  compteurs.moisImpayesFiscauxConsecutifs = impayeFiscalCeMois
    ? (compteurs.moisImpayesFiscauxConsecutifs ?? 0) + 1
    : 0

  // Cessation des paiements → liquidation judiciaire. Deux portes d'entrée : trésorerie sous le
  // découvert autorisé (règle historique) ou assignation des créanciers publics. La liquidation
  // tombe après SIM_DESIGN.moisCessationAvantLJ mois de cessation ininterrompue SI la situation
  // reste insoutenable (sous l'eau, ou encours de pénalités > N mois de charges).
  const sousLEau = e.treso < -e.entreprise.decouvertAutorise
  const assigne =
    (compteurs.moisImpayesFiscauxConsecutifs ?? 0) >= SIM_DESIGN.moisImpayesFiscauxAvantAssignation
  const salairesNetsDus = echeances
    .filter((echeance) => echeance.type === 'SALAIRES')
    .reduce((somme, echeance) => somme + echeance.montant, 0)
  const chargesMensuellesReference =
    e.entreprise.loyerMensuel + e.entreprise.coutsFixesMensuels + salairesNetsDus
  const encoursPenalites = compteurs.penalitesEnAttente.reduce((somme, l) => somme + l.montant, 0)
  const passifEcrasant =
    encoursPenalites > SIM_DESIGN.encoursPenalitesEnMoisDeCharges * chargesMensuellesReference
  if (!e.cessation.active && sousLEau) {
    e.cessation = { active: true, moisDebut: mois }
    alertes.push(
      `Cessation des paiements : la trésorerie dépasse le découvert autorisé — vous avez ` +
        `${LEGAL_FR_2026.procedures.declarationCessationJoursMax} jours pour déclarer au greffe.`,
    )
  } else if (!e.cessation.active && assigne) {
    e.cessation = { active: true, moisDebut: mois }
    alertes.push(
      `L'URSSAF vous assigne en redressement judiciaire : ` +
        `${SIM_DESIGN.moisImpayesFiscauxAvantAssignation} mois consécutifs d'échéances fiscales ` +
        `et sociales impayées — les créanciers publics saisissent le tribunal.`,
    )
  } else if (e.cessation.active && !sousLEau && !assigne && !passifEcrasant) {
    e.cessation = { active: false, moisDebut: null }
    alertes.push('Trésorerie rétablie : la cessation des paiements est levée.')
  } else if (
    e.cessation.active &&
    e.cessation.moisDebut !== null &&
    mois - e.cessation.moisDebut >= SIM_DESIGN.moisCessationAvantLJ &&
    (sousLEau || passifEcrasant)
  ) {
    e.gameOver = 'LIQUIDATION_JUDICIAIRE'
    alertes.push('Liquidation judiciaire prononcée : impossible de faire face au passif exigible.')
  }

  // Score de légalité à zéro → radiation : interdiction de gérer (travail dissimulé et
  // manquements répétés — LEGAL_FR_2026.controles.travailDissimule.interdictionDeGerer).
  if (e.gameOver === null && e.scoreLegalite <= 0) {
    e.gameOver = 'RADIATION'
    alertes.push(
      `Radiation : score de légalité à zéro — le tribunal prononce une interdiction de gérer, ` +
        `vos manquements répétés relèvent du travail dissimulé.`,
    )
  }

  // Factures encaissées purgées (design : l'état reste léger, l'historique fait mémoire).
  e.factures = e.factures.filter((f) => !f.payee)

  const totalEncaissements = encaissements.reduce((somme, l) => somme + l.montant, 0)
  const totalDecaissements = decaissements.reduce((somme, l) => somme + l.montant, 0)
  const rapport: RapportMensuel = {
    mois,
    moisCalendaire: e.meta.moisCalendaire,
    annee: e.meta.annee,
    caFacture,
    ventesUnites: ventes,
    encaissements,
    decaissements,
    totalEncaissements,
    totalDecaissements,
    tresoDebut,
    tresoFin: e.treso,
    partMarche: demande.partMarche,
    carnetCommandesUnites: e.carnetCommandesUnites,
    bfr: calculerBFR(e),
    evenements: evenementsDuMois,
    echeancesImpayees: paiement.impayees.map((i) => i.libelle),
    alertes,
    leSaviezVous: leSaviezVousDuMois({ etat: e, basculeTVA, plafondMicroFranchi, payees: paiement.payees }),
  }
  e.historique.push(structuredClone(rapport))

  e.meta = {
    ...e.meta,
    mois: mois + 1,
    moisCalendaire: e.meta.moisCalendaire === 12 ? 1 : e.meta.moisCalendaire + 1,
    annee: e.meta.moisCalendaire === 12 ? e.meta.annee + 1 : e.meta.annee,
  }

  return { etat: e, rapport }
}

/** Boucle resoudreTour n fois (politique de décisions par défaut : ne rien faire). */
export function avancerNMois(
  etat: EtatPartie,
  n: number,
  politique: (e: EtatPartie) => DecisionsMensuelles = () => ({}),
): ResultatTour {
  let courant = etat
  let dernier: ResultatTour | null = null
  for (let i = 0; i < n; i++) {
    dernier = resoudreTour(courant, politique(courant))
    courant = dernier.etat
  }
  return dernier ?? { etat, rapport: rapportInerte(etat, 'Aucun tour résolu (n ≤ 0).') }
}
