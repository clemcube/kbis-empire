// P2/P4/P5 — Résolution d'un tour mensuel (actes I-IV) : la boucle qui assemble décisions,
// marché, échéancier fiscal aux vraies dates, encaissements, événements et clôture comptable.
// Moteur PUR (R5) : l'état d'entrée n'est JAMAIS muté (clone de travail), zéro Math.random /
// Date.now — tous les flux aléatoires dérivent de (seed, mois, domaine) via des forks nommés (R6).
// Contrat de réconciliation : tresoFin = tresoDebut + Σ encaissements − Σ décaissements, EXACT :
// chaque mouvement de trésorerie du tour produit exactement une ligne du rapport.
// Acte III (R9) : dès l'entrée en acte 3, les salariés individuels sont agrégés en pools d'ETP
// par service — paie, charges et seuils sociaux se calculent sur les pools et l'organigramme.
// Acte IV (P5) : groupe (holding, filiales en agrégats, M&A/LBO), covenant testé à chaque
// clôture, pipeline de cibles seedé, IS de groupe (intégration fiscale), procédures collectives
// et consolidation mensuelle de reporting — TOUT est gué sur l'existence du groupe/LBO :
// les runs des actes I-III restent identiques à l'octet (forks rng dédiés, aucun champ posé).

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { GROWTH_2026 } from '../../data/growth2026'
import { COUNTRIES_2026, FX_2026, INTL_2026 } from '../../data/countries2026'
import type { CodeDevise, CodePays } from '../../data/countries2026'
import { ARCHETYPES, DIFFICULTES, SIM_DESIGN } from '../../data/archetypes'
import { EVENTS_TOUS } from '../../data/events'
import { GUICHET_DESIGN } from '../../data/guichetDesign'
import { createRng } from '../rng'
import { facteurSaisonnier, evoluerMacroCycle } from '../market/seasonality'
import { calculerDemande } from '../market/demand'
import { adapterConcurrents } from '../market/competitors'
import {
  chargesSocialesSalaries,
  echeancesDuMois,
  encaisserFactures,
  payerEcheances,
} from '../finance/cashflow'
import {
  LIBELLE_HONORAIRES_EC,
  actualiserCompteursGuichet,
  appliquerSignaturesGuichet,
  escaladerGuichet,
  genererDeclarationsGuichet,
  genererPliPiegeCauchemar,
  guichetAssure,
  honorairesECDuMois,
  mandatECDebloquable,
  recidiveGuichet,
  redigerNoteEC,
  signaturesAuPreRempli,
  sourceAutoSignature,
} from './guichet'
import { avancerPret, creerPret, evaluerDemandePret } from '../finance/loans'
import { calculerBFR } from '../finance/bfr'
import {
  bornesClientGCDepuisEtat,
  bornesFournisseurDepuisEtat,
  bornesInterviewDepuisEtat,
} from '../nego/bornes'
import {
  ID_EFFET_GREVE_NAO,
  LIBELLE_HONORAIRES_CAC,
  carteSaviezVousDuMois,
} from './saviezVous'
import { LIBELLE_TOP_UP_PILIER2 } from './achievements'
import {
  appliquerEffets,
  embargoActif,
  facteurChocChange,
  facteurGuerreDesPrix,
  multiplicateurActif,
  purgerEffetsExpires,
  tirerEvenements,
} from '../events/eventEngine'
import type { EtatEvenements } from '../events/eventEngine'
import { areMaintien } from '../social/are'
import { calcIS } from '../fiscal/is'
import { evalFranchiseTVA } from '../fiscal/vat'
import { coutEmployeur } from '../fiscal/salaryCost'
import {
  cacObligatoire,
  calculContributionOETH,
  obligationsPourEffectif,
  penaliteIndexEgalite,
  seuilEffectif,
} from '../social/thresholds'
import { calculParticipation, tauxForfaitSocial } from '../social/participation'
import { bornesNAO, resoudreNAO } from '../social/nao'
import { POSTES_DIRECTEURS, candidatsDirecteurs, couvertureDelegation } from '../org/orgchart'
import { decisionsDepuisPolitiques } from '../org/policies'
import { coutEnergieMensuel, facteurCapacite } from '../org/founderEnergy'
import {
  bornesTermSheet,
  capTableInitiale,
  leveeDeFonds,
  stadePourMontant,
  valorisationSimple,
} from '../finance/equity'
import { multiplesSectoriels } from '../finance/valuation'
import { structurerLBO } from '../finance/lbo'
import { brisDeCovenant, verifierCovenant } from '../finance/lbo'
import { consoliderGroupe } from '../finance/consolidation'
import type { ComptesConsolides, ComptesFiliale } from '../finance/consolidation'
import { FEES_RATIO_PRIX_MARCHE_MAX, creerHolding, managementFees } from '../group/holding'
import { eligibleMereFille, dividendeMereFille } from '../group/mereFille'
import {
  dividendeIntragroupeIntegre,
  eligibleIntegration,
  optionIntegration,
  resultatEnsemble,
} from '../group/integrationFiscale'
import {
  activerGarantieActifPassif,
  controleConcentrations,
  dueDiligence,
  genererCible,
  negocierAcquisition,
} from '../group/manda'
import type { CibleMA } from '../group/manda'
import {
  optionsDisponibles,
  ouvrirRedressement,
  repriseALaBarre,
  resoudreRedressement,
  sanctionDirigeantEncourue,
} from '../legal/collectiveProcedures'
import { coursDepart, depuisEuros, devisePays, versEuros } from '../intl/fx'
import { retenueSource } from '../intl/withholding'
import { assujettiPilier2, topUpGroupe } from '../intl/pillar2'
import type { TopUpGroupeInput } from '../intl/pillar2'
import { coutCBAM } from '../intl/cbam'
import { documentationPrixTransfertRequise, ecartPleineConcurrence } from '../intl/transferPricing'
import { eligibleIPO, montantLeveMaxIPO, structurerIPO, NOM_PART_FLOTTANT } from '../finance/ipo'
import { acteCourant, caAnnuelConsolideApproche, effectifTotal, filialeEtrangerePresente } from './acte'
import type { CategorieFranchiseTVA } from '../types'
import type {
  DecisionsMensuelles,
  Echeance,
  EtatPartie,
  Facture,
  FilialeEtat,
  GroupeEtat,
  LigneFlux,
  PoolETP,
  RapportMensuel,
  ResultatTour,
  Salarie,
  ServicePool,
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
/** Récupération d'énergie mensuelle du fondateur — la charge managériale (coutEnergieMensuel,
 * engine/org/founderEnergy) l'érode : 0,5 pt/salarié sans délégation (formule P2 inchangée),
 * 0,15 pt/ETP + 3 pts par override avec délégation. */
const ENERGIE_RECUP_MENSUELLE = 5
/** Pénalité de légalité par échéance impayée (design pédagogique). */
const PENALITE_LEGALITE_IMPAYE = 2
/** Seuil d'alerte pédagogique d'approche de la franchise TVA (80 % du seuil de base). */
const SEUIL_ALERTE_FRANCHISE_TVA = 0.8
/** Types d'échéances majorés en cas d'impayé (retard déclaratif — LEGAL_FR_2026.controles). */
const TYPES_MAJORES_RETARD: readonly TypeEcheance[] = ['URSSAF', 'TVA', 'ACOMPTE_IS', 'SOLDE_IS']
/** Échéances fiscales et sociales dont l'impayé nourrit le compteur d'assignation (SIM_DESIGN).
 * P5bis : + SOLDE_IS — le solde 2065/2572 est devenu un vrai flux (Guichet réel). */
const TYPES_FISCAUX_ASSIGNATION: readonly TypeEcheance[] = [
  'URSSAF',
  'TVA',
  'ACOMPTE_IS',
  'SOLDE_IS',
  'CFE',
]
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

// ————————————————————————— Constantes de DESIGN acte III (P4) —————————————————————————

/** Climat social par défaut quand l'état ne le porte pas (aligné sur eventEngine). */
const CLIMAT_SOCIAL_DEFAUT = 70
/** Sous ce climat, un délégué syndical est désigné dans l'entreprise (design). */
const SEUIL_CLIMAT_DELEGUE_SYNDICAL = 60
/** Mois de naoEnCours sans réponse du joueur avant résolution FORCÉE à la borne haute —
 * design assumé : l'inaction face aux syndicats coûte le maximum de la fourchette. */
const NAO_MOIS_INACTION_MAX = 3
// APPROX — inflation annuelle de référence des NAO : macro de design (pas une donnée légale),
// le cycle macro du jeu ne produit pas d'indice des prix.
const INFLATION_ANNUELLE_DESIGN = 0.02
/** Climat social gagné quand la participation est effectivement versée (design, spec P4). */
const CLIMAT_BONUS_PARTICIPATION = 5
/** Part maximale de l'effectif tirée (seedée) comme bénéficiaires OETH déjà employés (design). */
const OETH_PART_BENEFICIAIRES_MAX = 0.02
/** Index égalité retiré chaque année dans [min, max] (design), +bonus si la couverture RH
 * de l'organigramme dépasse le seuil, plafonné à 100. */
const INDEX_EGALITE_TIRAGE_MIN = 60
const INDEX_EGALITE_TIRAGE_MAX = 99
const INDEX_EGALITE_BONUS_RH = 5
const INDEX_EGALITE_SEUIL_COUVERTURE_RH = 0.5
/** Mois calendaires des jalons annuels de l'acte III (conventions de jeu, pas des dates légales). */
const MOIS_PENALITE_INDEX_EGALITE = 3
const MOIS_VERSEMENT_PARTICIPATION = 4
const MOIS_HONORAIRES_CAC = 6
const MOIS_CONTRIBUTION_OETH = 12
/** Jours d'échéance des flux acte III (conventions de jeu, alignées sur cashflow.ts). */
const JOUR_CHARGES_SOCIALES = 5
const JOUR_JALON_ANNUEL = 15
const JOUR_PENALITE_INDEX = 25
const JOUR_PAIE = 28
/** Service d'affectation des embauches déléguées (design : la production porte la capacité). */
const SERVICE_EMBAUCHE_DELEGUEE: ServicePool = 'PRODUCTION'
/** Libellé pivot du versement de la participation (climat +5 seulement si l'échéance est payée). */
const LIBELLE_PARTICIPATION = 'Participation aux résultats (exercice précédent)'

// ————————————————————————— Constantes de DESIGN acte IV (P5) —————————————————————————

/** Dispersion mensuelle seedée de l'EBITDA des filiales autour de leur moyenne (± 15 %). */
const FILIALE_EBITDA_DISPERSION = 0.15
/** Marge d'EBITDA de reporting des filiales acquises (design) : CA mensuel ≈ EBITDA / 15 %. */
const FILIALE_MARGE_EBITDA_PCT_CA = 0.15
/** Prix de marché des management fees (design) : 5 % du CA annuel de la filiale — au-delà de
 * 1,5× ce prix (seuil du module holding), l'acte anormal de gestion guette. */
const FEES_PRIX_MARCHE_PCT_CA = 0.05
/** Probabilité mensuelle seedée qu'un squelette caché (non révélé en DD) se révèle. */
const SQUELETTE_REVELATION_PROBA_MENSUELLE = 0.08
/** Pipeline M&A spontané (design) : chaque mois, une chance sur 6 qu'un banquier d'affaires
 * présente une cible, jamais plus de 3 dossiers vivants à l'étude simultanément. */
const PIPELINE_PROBA_CIBLE_MENSUELLE = 1 / 6
const PIPELINE_MAX_CIBLES = 3
/** EBITDA des cibles générées : fraction seedée de l'EBITDA annuel du joueur (design),
 * avec un plancher — on ne rachète pas plus petit qu'un vrai fonds de commerce. */
const CIBLE_EBITDA_PCT_JOUEUR_MIN = 0.2
const CIBLE_EBITDA_PCT_JOUEUR_MAX = 0.8
const CIBLE_EBITDA_PLANCHER = 200_000
/** GAP par défaut au closing : plafond en % du prix (design) — la durée par défaut est la
 * borne haute de la fenêtre légale GROWTH_2026.ma. */
const GAP_PLAFOND_PCT_PRIX_DEFAUT = 0.2
/** Durée d'amortissement de la dette senior LBO (design, aligné sur le golden T17). */
const LBO_DUREE_ANNEES = 7
/** Perte de contrôle (design) : au 2e bris de covenant consécutif sans waiver, le pool
 * bancaire prononce l'exigibilité anticipée et le fonds exerce ses sûretés — game over. */
const BRIS_CONSECUTIFS_PERTE_CONTROLE = 2
/** Reprise à la barre (design) : EBITDA de la cible en RJ ≈ 30 % de celui du joueur (plancher
 * partagé avec le pipeline), passif social repris ≈ 25 % de la valeur des actifs. */
const REPRISE_EBITDA_PCT_JOUEUR = 0.3
const REPRISE_PASSIF_SOCIAL_PCT_ACTIFS = 0.25
/** Id de l'événement d'acte IV qui ouvre UNE fenêtre de reprise à la barre (flag consommable
 * `repriseALaBarreDisponible` — jamais l'historique `evenementsVus`, qui rendrait la reprise
 * répétable à l'infini après une seule vue). */
const ID_EVENEMENT_REPRISE_BARRE = 'reprise-a-la-barre'
/** Jour d'échéance de la mensualité LBO (aligné sur les prêts, cashflow.ts) et libellé pivot. */
const JOUR_MENSUALITE_LBO = 10
const LIBELLE_MENSUALITE_LBO = 'Mensualité LBO — dette senior'
/** Identifiant de la mère dans les comptes consolidés (consoliderGroupe) — les filiales
 * portent des ids `cible-*`/`reprise-*`, aucune collision possible. */
const ID_MERE_CONSOLIDATION = 'mere'
/** Points de légalité perdus quand la cessation est déclarée au-delà du délai légal des
 * 45 jours (sanctionDirigeantEncourue) — sanction de design, pas un barème. */
const SANCTION_LEGALITE_DECLARATION_TARDIVE = 5
/** Libellé pivot de l'échéance mensuelle du plan de continuation (issue du RJ). */
const LIBELLE_PLAN_APUREMENT = 'Plan de continuation — apurement du passif'

// ————————————————————————— Constantes de DESIGN acte V (P6) —————————————————————————

/** Convention du projet (pas une valeur légale) : pays domestique — une filiale sans champ
 * `pays` est française, ses flux ne se convertissent jamais. */
const PAYS_DOMESTIQUE: CodePays = 'FR'
/** Marche aléatoire des cours EUR/devise (fork a5-fx) : pas mensuel = volatilité de la donnée
 * (FX_2026.volatiliteMensuelle), cours borné à ±20 % du cours de départ — DESIGN : le change
 * du jeu bouscule les marges sans jamais les anéantir (les chocs événementiels s'y ajoutent). */
const FX_DEVIATION_MAX = 0.2
/** Filiale étrangère greenfield (DESIGN) : EBITDA mensuel initial = capital de dotation ×
 * rendement × (100 / indice de coût salarial du pays) — charges et salaires locaux sont
 * absorbés dans ce rendement (R9 : agrégats, pas de simulation de marché par filiale). */
const FILIALE_ETRANGERE_RENDEMENT_MENSUEL = 0.015
/** Archétypes importateurs de produits couverts par le CBAM (heuristique secteur, DESIGN) :
 * part des coûts variables importée en produit couvert et prix d'achat de la tonne — les
 * intensités carbone et le prix du carbone viennent d'INTL_2026.cbam (R1). */
const CBAM_IMPORTATEURS: Record<
  string,
  { produit: string; partCoutsVariables: number; prixTonneImportee: number }
> = {
  'atelier-laser': { produit: 'acier', partCoutsVariables: 0.6, prixTonneImportee: 900 },
  plombier: { produit: 'acier', partCoutsVariables: 0.3, prixTonneImportee: 1_200 },
  greentech: { produit: 'aluminium', partCoutsVariables: 0.4, prixTonneImportee: 2_600 },
}
/** APPROX — part des émissions couverte par des quotas gratuits pendant la transition CBAM
 * (phase-out 2026-2034) ; tombe à la valeur de la donnée (INTL_2026.cbam, 0 = tout payant)
 * une fois l'événement de fin des quotas gratuits tiré. */
const CBAM_PART_QUOTAS_TRANSITION = 0.5
const ID_EVENEMENT_FIN_QUOTAS_CBAM = 'cbam-fin-quotas-gratuits'
/** Probabilité ANNUELLE (bascule d'année, fork a5-pt) d'un contrôle des prix de transfert
 * quand la documentation est requise (INTL_2026.prixTransfert) et qu'un écart existe — le
 * flag événementiel CONTROLE_PRIX_TRANSFERT force le contrôle à la clôture du tour (design). */
const PT_PROBA_CONTROLE_ANNUELLE = 0.2
/** Profit warning (société cotée) : mois de silence tolérés avant que le silence vaille
 * « taire » (design, pattern NAO) ; effets bornés des deux réponses. */
const PW_MOIS_INACTION_MAX = 2
const PW_COMMUNIQUER_DEMANDE_FACTEUR = 0.95
const PW_COMMUNIQUER_DEMANDE_MOIS = 3
const PW_COMMUNIQUER_LEGALITE = 2
const PW_TAIRE_REPUTATION = -0.3
const PW_TAIRE_LEGALITE = -8
/** OPA hostile (boss acte V, design) : fraction du gisement (flottant / parts des fonds)
 * raflée chaque mois par l'initiateur (fork a5-opa), réputation minimale pour trouver un
 * chevalier blanc, noms des parts au tour de table. */
const OPA_RAFLE_MENSUELLE_MIN = 0.15
const OPA_RAFLE_MENSUELLE_MAX = 0.35
const OPA_REPUTATION_CHEVALIER_BLANC = 4
const NOM_INITIATEUR_OPA = 'Initiateur OPA (concurrent)'
const NOM_CHEVALIER_BLANC = 'Chevalier blanc'
/** Libellés pivots des flux acte V — LIBELLE_TOP_UP_PILIER2 : importé de ./achievements
 * (point de vérité partagé émission ↔ détection des succès, même patron que saviezVous). */
const LIBELLE_COTATION = 'Frais annuels de cotation (Euronext, services titres, information réglementée)'
// LIBELLE_HONORAIRES_CAC / ID_EFFET_GREVE_NAO : importés de ./saviezVous (point de vérité
// partagé émission ↔ détection pédagogique).
// P7 — accords négociés (sessions IA) : durée d'effet et volume grand compte, DESIGN.
const ID_EFFET_ACCORD_FOURNISSEUR = 'nego-fournisseur'
const ID_EFFET_CONTRAT_GRAND_COMPTE = 'nego-grand-compte'
/** Durée contractuelle des accords négociés (design) : 12 mois, renouvelables en renégociant. */
const DUREE_ACCORD_NEGOCIE_MOIS = 12
/** Volume supplémentaire apporté par un contrat cadre grand compte, AVANT rognage par la
 * remise consentie (design) — le facteur net reste borné par le clamp des bornes moteur. */
const BONUS_DEMANDE_GRAND_COMPTE = 0.15
/** Échelle de réputation de l'état (EtatEntreprise.reputation, 0-5 — design). */
const REPUTATION_MAX = 5

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

// ————————————————————————— Helpers acte III (R9 — pools, masse, organigramme) —————————————————————————

/** Heuristique de migration poste → service (R9) : libellés libres des postes P2. */
function serviceDepuisPoste(poste: string): ServicePool {
  const p = poste.toLowerCase()
  if (/commerc|vente|vendeur|market|client|sales/.test(p)) return 'COMMERCIAL'
  if (/admin|compta|financ|\brh\b|ressources|paie|assistant|gestion|secr/.test(p)) return 'ADMIN'
  return 'PRODUCTION'
}

/**
 * Ajoute (ou retire, etp < 0) des ETP à un pool — brut moyen pondéré à l'embauche,
 * inchangé à la réduction. Mutation volontaire : opère sur le clone de travail du tour.
 */
function ajusterPool(pools: PoolETP[], service: ServicePool, etp: number, brutMensuel: number): void {
  const pool = pools.find((p) => p.service === service)
  if (pool === undefined) {
    if (etp > 0) pools.push({ service, etp, brutMoyenMensuel: brutMensuel })
    return
  }
  if (etp > 0) {
    pool.brutMoyenMensuel =
      (pool.etp * pool.brutMoyenMensuel + etp * brutMensuel) / (pool.etp + etp)
    pool.etp += etp
  } else {
    pool.etp = Math.max(0, pool.etp + etp)
  }
}

/** Pools garantis présents sur le clone de travail (créés vides au premier besoin). */
function poolsAssures(e: EtatPartie): PoolETP[] {
  if (e.poolsETP === undefined) e.poolsETP = []
  return e.poolsETP
}

/**
 * Masse salariale brute mensuelle : salariés individuels + pools ETP + directeurs.
 * APPROX — les apprentis sont comptés au brut stocké (le détail de leur rémunération
 * réglementaire est agrégé à l'échelle de l'acte III, R9).
 */
function masseSalarialeBruteMensuelle(e: EtatPartie): number {
  const individus = e.salaries.reduce((somme, s) => somme + s.brutMensuel, 0)
  const pools = (e.poolsETP ?? []).reduce((somme, p) => somme + p.etp * p.brutMoyenMensuel, 0)
  const directeurs = (e.directeurs ?? []).reduce((somme, d) => somme + d.brutMensuel, 0)
  return individus + pools + directeurs
}

/**
 * GUICHET RÉEL (P5bis) — charges sociales employeur ARRÊTÉES sur l'état courant, portées par
 * le pli DSN (UN pli quel que soit l'acte, §2.3) : salariés individuels (actes I-II) ou pools
 * ETP + directeurs (acte III, R9), plus les contributions mensuelles assises sur la masse
 * (formation, apprentissage — déclarées via la DSN) dès l'acte II hors micro. Les cotisations
 * personnelles du dirigeant n'y figurent pas (prélèvement automatique — LIMITES.md).
 */
function chargesDSNArretees(e: EtatPartie): number {
  const effectifArrondi = Math.round(effectifTotal(e))
  let charges: number
  if (acteCourant(e) >= 3) {
    charges = 0
    for (const pool of e.poolsETP ?? []) {
      if (pool.etp <= 0) continue
      const cout = coutEmployeur({ brutMensuel: pool.brutMoyenMensuel, effectif: effectifArrondi })
      charges += (cout.chargesPatronales + cout.chargesSalariales) * pool.etp
    }
    for (const directeur of e.directeurs ?? []) {
      const cout = coutEmployeur({ brutMensuel: directeur.brutMensuel, effectif: effectifArrondi })
      charges += cout.chargesPatronales + cout.chargesSalariales
    }
  } else {
    charges = chargesSocialesSalaries(e.salaries)
  }
  if (acteCourant(e) >= 2 && e.entreprise.regimeImposition !== 'IR_MICRO') {
    const masse = masseSalarialeBruteMensuelle(e)
    if (masse > 0) {
      for (const obligation of obligationsPourEffectif(effectifArrondi)) {
        if (obligation.type === 'COUT_MENSUEL_PCT_MASSE' && typeof obligation.valeur === 'number') {
          charges += obligation.valeur * masse
        }
      }
    }
  }
  return charges
}

// ————————————————————————— Helpers acte IV (P5 — groupe, M&A, LBO) —————————————————————————

/**
 * Mois de l'année civile effectivement couverts par `compteurs.caFactureAnnee` au moment de
 * l'appel — l'annualisation de l'EBITDA approché en dépend :
 * - en phase DECISIONS, le cumul du mois courant n'a pas encore eu lieu : M − 1 mois couverts
 *   (au tour de janvier, les compteurs portent encore l'exercice qui se ferme — 12 mois) ;
 * - à la CLOTURE, le cumul du mois ET la bascule d'année ont eu lieu : M mois couverts
 *   (janvier compris : 1 seul mois au cumul, annualisé × 12).
 */
function moisCouvertsCaAnnee(e: EtatPartie, phase: 'DECISIONS' | 'CLOTURE'): number {
  if (phase === 'CLOTURE') return e.meta.moisCalendaire
  return e.meta.moisCalendaire > 1 ? e.meta.moisCalendaire - 1 : MOIS_PAR_AN
}

/**
 * APPROX — EBITDA annuel approché de la mère : CA annuel de référence (exercice clos, à
 * défaut le cumul de l'année en cours annualisé sur les mois couverts — `moisCouvertsCaAnnee`,
 * selon la phase du tour) × marge brute, moins les charges de structure annualisées
 * (loyer + coûts fixes + masse salariale brute).
 * Sert de base aux valorisations, cibles M&A, covenants et procédures — pas au fiscal.
 */
function ebitdaAnnuelApproche(e: EtatPartie, moisCouverts: number): number {
  const caAnnualise = e.compteurs.caFactureAnnee * (MOIS_PAR_AN / moisCouverts)
  const caReference = Math.max(e.compteurs.caN1, caAnnualise)
  const chargesStructureAnnuelles =
    (e.entreprise.loyerMensuel + e.entreprise.coutsFixesMensuels + masseSalarialeBruteMensuelle(e)) *
    MOIS_PAR_AN
  return caReference * e.entreprise.margeBrute - chargesStructureAnnuelles
}

/**
 * APPROX — EBITDA annuel consolidé approché : EBITDA approché de la mère + EBITDA moyen
 * annualisé des filiales. Les management fees ne sont PAS ajoutés au produit de la mère
 * (ils s'élimineraient en consolidation) — pas de double comptage. Sert au covenant LBO,
 * au pipeline M&A et aux procédures collectives — jamais au fiscal.
 */
function ebitdaAnnuelConsolide(e: EtatPartie, moisCouverts: number): number {
  const filiales = (e.groupe?.filiales ?? []).reduce(
    (somme, filiale) => somme + filiale.ebitdaMensuelMoyen * MOIS_PAR_AN,
    0,
  )
  return ebitdaAnnuelApproche(e, moisCouverts) + filiales
}

/** Dette financière portée par la mère : prêts (bancaire, honneur, BPI) + dette senior LBO. */
function detteFinanciereMere(e: EtatPartie): number {
  return (
    e.prets.reduce((somme, pret) => somme + pret.principalRestant, 0) +
    (e.lboEnCours?.detteRestante ?? 0)
  )
}

/** L'option d'intégration fiscale couvre-t-elle l'exercice donné (5 exercices, année d'option incluse) ? */
function integrationCouvreExercice(groupe: GroupeEtat | undefined, annee: number): boolean {
  if (groupe?.integrationFiscaleActive !== true || groupe.anneeOptionIF === undefined) return false
  return optionIntegration({ anneeOption: groupe.anneeOptionIF, anneeCourante: annee }).active
}

/** Flux du mois par filiale (EBITDA tiré, fees et dividende remontés) — pour la consolidation.
 * P6 : montants en EUR — pour une filiale étrangère, DÉJÀ convertis au cours du mois ;
 * caConverti = CA mensuel de reporting du mois (0 sous embargo). */
interface FluxFilialeMois {
  ebitdaMensuel: number
  fees: number
  dividende: number
  caConverti: number
}

// ————————————————————————— Helpers acte V (P6 — international, bourse, OPA) —————————————————————————

/**
 * Facteur de conversion du mois pour un pays : contre-valeur EUR d'un flux stocké en EUR de
 * référence (cours de départ FX_2026), converti au cours seedé du mois, choc de change
 * événementiel compris. Pays domestique (ou sans cours) : 1.
 */
function facteurConversionPays(e: EtatPartie, pays: CodePays): number {
  if (pays === PAYS_DOMESTIQUE) return 1
  const devise = devisePays(pays)
  if (devise === 'EUR') return facteurChocChange(e, pays)
  const cours = e.coursDevises?.[devise] ?? coursDepart(devise)
  // 1 € de référence = coursDepart(devise) unités de devise ; sa contre-valeur au cours du
  // mois vaut versEuros(...) — module fx.ts (golden T21), même convention de cotation.
  return versEuros(depuisEuros(1, coursDepart(devise)), cours) * facteurChocChange(e, pays)
}

/** Années de comptes certifiés PRÉSENTABLES à l'AMF : nombre d'exercices où les honoraires du
 * commissaire aux comptes ont été effectivement payés (dérivé de l'historique — aucun champ
 * d'état, les runs antérieurs restent identiques à l'octet). */
function anneesComptesCertifies(e: EtatPartie): number {
  return e.historique.filter((rapport) =>
    rapport.decaissements.some((l) => l.libelle === LIBELLE_HONORAIRES_CAC),
  ).length
}

/** Parts de la cap table visées par une OPA hostile : le FLOTTANT si la société est cotée,
 * sinon les parts des INVESTISSEURS (les fonds vendent au plus offrant) — l'initiateur et le
 * chevalier blanc déjà entrés ne sont jamais re-visés (design). */
function partsViseesOPA(e: EtatPartie): { id: string; pct: number }[] {
  const parts = e.capTable?.parts ?? []
  const visees =
    e.bourse !== undefined
      ? parts.filter((p) => p.nom === NOM_PART_FLOTTANT)
      : parts.filter((p) => p.role === 'INVESTISSEUR')
  return visees
    .filter((p) => p.nom !== NOM_INITIATEUR_OPA && p.nom !== NOM_CHEVALIER_BLANC)
    .map((p) => ({ id: p.id, pct: p.pct }))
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

  // ————— 0. AGRÉGATION D'ÉCHELLE (R9) : entrée en acte III → salariés agrégés en pools ETP —————
  // APPROX — contrats (CDD/apprenti) et productivités individuelles sont absorbés dans le brut
  // moyen pondéré par service ; la masse salariale brute totale est strictement conservée.
  if (acteCourant(e) >= 3 && e.salaries.length > 0) {
    const premierPassage = e.poolsETP === undefined
    const pools = poolsAssures(e)
    for (const salarie of e.salaries) {
      ajusterPool(pools, serviceDepuisPoste(salarie.poste), 1, salarie.brutMensuel)
    }
    e.salaries = []
    if (premierPassage) {
      alertes.push(
        `Changement d'échelle (acte III) : la paie passe en pools d'ETP par service — ` +
          `vous ne gérez plus des individus, vous pilotez une organisation.`,
      )
    }
  }

  // ————— 1. DÉCISIONS —————
  // Acte III — délégation : les politiques génèrent des décisions AVANT la fusion des décisions
  // du joueur ; chaque valeur manuelle qui contredit la décision déléguée est un OVERRIDE
  // (il coûte de l'énergie — micro-management, engine/org/founderEnergy).
  if (decisions.politiques !== undefined) e.politiques = decisions.politiques
  if (decisions.delegationActive !== undefined) e.delegationActive = decisions.delegationActive
  const politiquesActives = e.politiques
  const delegationEffective =
    acteCourant(e) >= 3 && e.delegationActive === true && politiquesActives !== undefined
  let nbOverrides = 0
  if (delegationEffective && politiquesActives !== undefined) {
    const chargesStructure =
      e.entreprise.loyerMensuel + e.entreprise.coutsFixesMensuels + masseSalarialeBruteMensuelle(e)
    const deleguees = decisionsDepuisPolitiques({
      politiques: politiquesActives,
      etatResume: {
        prixReference: e.entreprise.prixReference,
        prixCourant: e.entreprise.prixVente,
        caMensuel: e.compteurs.caEncaisseMoisPrecedent,
        etpActuels: Math.round(effectifTotal(e)),
        // Design — sans charge de structure, la trésorerie positive vaut « 12 mois devant soi ».
        tresoMoisDeCharges: chargesStructure > 0 ? e.treso / chargesStructure : e.treso > 0 ? 12 : 0,
      },
      couverture: couvertureDelegation(e.directeurs ?? []),
      rng: rngTour.fork('delegation'),
    })
    if (
      decisions.prixVente !== undefined &&
      deleguees.prixVente !== undefined &&
      Math.abs(decisions.prixVente - deleguees.prixVente) > 1e-9
    ) {
      nbOverrides += 1
    }
    if (
      decisions.budgetMarketing !== undefined &&
      deleguees.budgetMarketing !== undefined &&
      Math.abs(decisions.budgetMarketing - deleguees.budgetMarketing) > 1e-9
    ) {
      nbOverrides += 1
    }
    if (
      decisions.embauchesETP !== undefined &&
      decisions.embauchesETP.etp !== (deleguees.embauchesETP ?? 0)
    ) {
      nbOverrides += 1
    }
    // Fusion : la décision déléguée ne s'applique que là où le joueur ne fournit rien.
    if (decisions.prixVente === undefined && deleguees.prixVente !== undefined) {
      e.entreprise.prixVente = Math.max(0, deleguees.prixVente)
    }
    if (decisions.budgetMarketing === undefined && deleguees.budgetMarketing !== undefined) {
      e.entreprise.budgetMarketing = Math.max(0, deleguees.budgetMarketing)
    }
    if (
      decisions.embauchesETP === undefined &&
      deleguees.embauchesETP !== undefined &&
      deleguees.embauchesETP > 0
    ) {
      ajusterPool(
        poolsAssures(e),
        SERVICE_EMBAUCHE_DELEGUEE,
        deleguees.embauchesETP,
        archetype.brutMensuelEmbaucheDefaut,
      )
    }
  }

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
        // P7 — taux négocié (session banquier) : RE-clampé ici dans la fourchette LÉGALE
        // (R2 : le moteur ne croit ni l'IA ni l'UI) ; absent = milieu de fourchette (creerPret).
        const { tauxMin, tauxMax } = LEGAL_FR_2026.aidesCreateur.pretBancaire
        const pret = creerPret({
          id: `pret-m${mois}`,
          type: demande.type,
          montant: demande.montant,
          dureeMois: demande.dureeMois,
          ...(demande.tauxAnnuel !== undefined
            ? { tauxAnnuel: clamp(demande.tauxAnnuel, tauxMin, tauxMax) }
            : {}),
        })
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

  // ————— P7 — issues des sessions de négociation IA : RE-clampées ICI dans les bornes
  // moteur (R2 : les clamps d'actions.ts sont une politesse, celui-ci fait foi). —————
  if (decisions.accordFournisseur !== undefined) {
    const bornes = bornesFournisseurDepuisEtat(e)
    const remisePct = clamp(decisions.accordFournisseur.remisePct, 0, bornes.remiseMaxPct)
    const delaiJours = Math.round(
      clamp(
        decisions.accordFournisseur.delaiPaiementJours,
        bornes.delaiPaiementMinJours,
        bornes.delaiPaiementMaxJours,
      ),
    )
    // Un seul accord fournisseur actif à la fois : renégocier REMPLACE l'accord en cours.
    e.effetsActifs = e.effetsActifs.filter((ef) => ef.evenementId !== ID_EFFET_ACCORD_FOURNISSEUR)
    e.effetsActifs.push({
      evenementId: ID_EFFET_ACCORD_FOURNISSEUR,
      type: 'COUT_MULT',
      facteur: 1 - remisePct,
      moisFin: mois + DUREE_ACCORD_NEGOCIE_MOIS,
    })
    alertes.push(
      `Accord fournisseur signé : remise de ${(remisePct * 100).toFixed(1)} % sur les achats ` +
        `pendant ${DUREE_ACCORD_NEGOCIE_MOIS} mois (règlement à ${delaiJours} j — les achats du ` +
        `jeu restent décaissés comptant).`,
    )
  }
  if (decisions.contratGrandCompte !== undefined) {
    if (!e.segments.some((s) => s.b2b)) {
      alertes.push(
        `Contrat grand compte sans suite : aucun segment B2B sur votre marché — le service ` +
          `achats classe le dossier.`,
      )
    } else {
      const bornes = bornesClientGCDepuisEtat(e)
      const remisePct = clamp(decisions.contratGrandCompte.remiseExigeePct, 0, bornes.remiseMaxPct)
      const delaiJours = Math.round(
        clamp(decisions.contratGrandCompte.delaiPaiementJours, 0, bornes.delaiPaiementMaxJours),
      )
      // Volume du contrat cadre rogné par la remise consentie (APPROX — la remise n'est pas
      // modélisée par client : elle ampute le gain de demande, à prix affiché constant).
      e.effetsActifs = e.effetsActifs.filter(
        (ef) => ef.evenementId !== ID_EFFET_CONTRAT_GRAND_COMPTE,
      )
      e.effetsActifs.push({
        evenementId: ID_EFFET_CONTRAT_GRAND_COMPTE,
        type: 'DEMANDE_MULT',
        facteur: 1 + BONUS_DEMANDE_GRAND_COMPTE * (1 - remisePct),
        moisFin: mois + DUREE_ACCORD_NEGOCIE_MOIS,
      })
      alertes.push(
        `Contrat cadre grand compte signé : remise consentie de ${(remisePct * 100).toFixed(1)} %, ` +
          `règlement à ${delaiJours} j (plafond légal respecté), volume additionnel pendant ` +
          `${DUREE_ACCORD_NEGOCIE_MOIS} mois.`,
      )
    }
  }
  if (decisions.reponseInterview !== undefined) {
    const bornes = bornesInterviewDepuisEtat(e)
    const delta = clamp(
      decisions.reponseInterview.deltaReputation,
      bornes.deltaReputationMin,
      bornes.deltaReputationMax,
    )
    e.entreprise.reputation = clamp(e.entreprise.reputation + delta, 0, REPUTATION_MAX)
    alertes.push(
      delta > 0
        ? `L'article paraît : le portrait vous est favorable — votre réputation en profite.`
        : delta < 0
          ? `L'article paraît : l'angle est à charge — votre réputation encaisse.`
          : `L'article paraît, neutre : ni fleurs ni couronnes.`,
    )
  }

  // Acte III — ajustement direct d'un pool d'ETP (etp > 0 embauche, etp < 0 réduit le pool).
  if (decisions.embauchesETP !== undefined && acteCourant(e) >= 3) {
    ajusterPool(
      poolsAssures(e),
      decisions.embauchesETP.service,
      decisions.embauchesETP.etp,
      archetype.brutMensuelEmbaucheDefaut,
    )
  }

  // Acte III — recrutement d'un directeur parmi les candidats du mois (vivier seedé, R6).
  if (decisions.embaucheDirecteur !== undefined) {
    const { poste, candidatId } = decisions.embaucheDirecteur
    const candidat = (e.candidatsDirecteursDuMois ?? []).find(
      (c) => c.id === candidatId && c.poste === poste,
    )
    if (candidat !== undefined) {
      e.directeurs = [...(e.directeurs ?? []), { ...candidat, moisEmbauche: mois }]
      alertes.push(`${candidat.nom} prend le poste de directeur ${poste} (${candidat.brutMensuel} € brut/mois).`)
    } else {
      alertes.push(`Recrutement annulé : aucun candidat « ${candidatId} » pour le poste ${poste} ce mois-ci.`)
    }
  }

  // Levée de fonds : stade déduit du montant, valo pré-money clampée dans la term sheet de
  // marché (GROWTH_2026), dilution proportionnelle de la cap table (Σ pct reste = 1).
  if (decisions.leveeDeFonds !== undefined) {
    const demandeLevee = decisions.leveeDeFonds
    const stade = stadePourMontant(demandeLevee.montant)
    if (stade === null) {
      alertes.push(
        `Levée de fonds sans suite : aucun stade de financement ne correspond à un ticket de ` +
          `${Math.round(demandeLevee.montant)} €.`,
      )
    } else if (stade === 'IPO') {
      // R2 — le stade IPO est exclu du guichet des levées privées : au-delà du plafond série
      // B/C, un ticket ne se place qu'en bourse (décision entrerEnBourse, où le moteur borne
      // le montant à la profondeur de marché). Sans ce refus, un montant arbitraire tombait
      // dans le ticket IPO [10 M€, +∞) et créditait la trésorerie sans borne.
      alertes.push(
        `Levée de fonds sans suite : un ticket de ${Math.round(demandeLevee.montant)} € dépasse ` +
          `ce que les fonds privés savent souscrire — une augmentation de capital de cette ` +
          `taille passe par une introduction en bourse (décision « Entrer en bourse »).`,
      )
    } else {
      // APPROX — CA annuel de référence de la valorisation : dernier exercice clos, à défaut
      // le cumul de l'année en cours.
      const caAnnuel = Math.max(e.compteurs.caN1, e.compteurs.caFactureAnnee)
      const bornes = bornesTermSheet({ stade, caAnnuel })
      const preMoney = clamp(demandeLevee.preMoney, bornes.valoPreMin, bornes.valoPreMax)
      const levee = leveeDeFonds({
        capTable: e.capTable ?? capTableInitiale(e.entreprise.nom),
        montant: demandeLevee.montant,
        preMoney,
        nomInvestisseur: `Fonds ${stade}`,
      })
      e.capTable = levee.capTable
      // APPROX — montant net = montant brut (frais de levée non modélisés avant l'IPO, P6).
      e.treso += demandeLevee.montant
      e.compteurs.capitauxPropres =
        (e.compteurs.capitauxPropres ?? e.entreprise.capitalSocial) + demandeLevee.montant
      encaissements.push({ libelle: `Levée de fonds (${stade})`, montant: demandeLevee.montant })
      alertes.push(
        `Term sheet signée (${stade}) : ${Math.round(demandeLevee.montant)} € levés à ` +
          `${Math.round(preMoney)} € pré-money — les nouveaux investisseurs prennent ` +
          `${(levee.pctNouveauxInvestisseurs * 100).toFixed(1)} % du capital.`,
      )
    }
  }

  // ————— ACTE V (P6) : introduction en bourse —————
  // Décision whitelistée entrerEnBourse : éligibilité (montant minimal + historique de comptes
  // certifiés, GROWTH_2026.financement.ipo), puis structurerIPO (décote, flottant, produit net,
  // dilution Σ = 1). DESIGN : réservée à l'acte IV+ (une introduction se prépare en groupe
  // structuré) ; le flottant sous le minimum Euronext fait échouer le placement (rien ne se
  // passe). La cotation fait entrer la partie en acte V (sim/acte.ts).
  if (decisions.entrerEnBourse !== undefined && e.bourse === undefined && acteCourant(e) >= 4) {
    const montantLeve = Math.max(0, decisions.entrerEnBourse.montantLeve)
    const eligibilite = eligibleIPO({
      montantVise: montantLeve,
      anneesComptesCertifies: anneesComptesCertifies(e),
    })
    if (!eligibilite.eligible) {
      const motifs = eligibilite.motifs
        .map((m) =>
          m === 'MONTANT_INSUFFISANT'
            ? `augmentation de capital sous le ticket minimal (${Math.round(GROWTH_2026.financement.ipo.montantMin)} €)`
            : `moins de ${GROWTH_2026.financement.ipo.anneesComptesCertifiesMin} exercices de comptes certifiés par un commissaire aux comptes`,
        )
        .join(' ; ')
      alertes.push(`Projet d'introduction en bourse écarté par les banques du syndicat : ${motifs}.`)
    } else {
      // APPROX — juste valeur pré-IPO : EBITDA consolidé approché × multiple sectoriel
      // (mêmes conventions que les valorisations M&A de l'acte IV).
      const valorisationPreIPO = valorisationSimple({
        ebitdaAnnuel: ebitdaAnnuelConsolide(e, moisCouvertsCaAnnee(e, 'DECISIONS')),
        multiple: multiplesSectoriels(e.entreprise.archetypeId),
      })
      // R2 — profondeur de marché : le moteur clampe le placement pour que le flottant reste
      // sous la dilution IPO maximale de design (DILUTION_IPO_MAX — le fondateur ne cède
      // jamais la majorité à l'introduction). Sans cette borne, un montant arbitraire donnait
      // un flottant ≈ 100 % « conforme » et créditait la trésorerie sans contrepartie.
      const montantPlacableMax = montantLeveMaxIPO({ valorisationPreIPO })
      const montantPlace = Math.min(montantLeve, montantPlacableMax)
      if (montantPlace < GROWTH_2026.financement.ipo.montantMin) {
        alertes.push(
          `Introduction en bourse refusée par le syndicat bancaire : à ` +
            `${Math.round(valorisationPreIPO)} € de juste valeur, le marché ne peut absorber ` +
            `que ${Math.round(montantPlacableMax)} € sans que le fondateur cède la majorité — ` +
            `sous le ticket minimal (${Math.round(GROWTH_2026.financement.ipo.montantMin)} €).`,
        )
      } else {
        if (montantPlace < montantLeve) {
          alertes.push(
            `Placement réduit par le syndicat bancaire : ${Math.round(montantLeve)} € demandés, ` +
              `${Math.round(montantPlace)} € plaçables — au-delà, le flottant céderait la ` +
              `majorité du capital au marché.`,
          )
        }
        const ipo = structurerIPO({
          capTable: e.capTable ?? capTableInitiale(e.entreprise.nom),
          valorisationPreIPO,
          montantLeve: montantPlace,
        })
        if (!ipo.flottantConforme) {
          alertes.push(
            `Introduction en bourse refusée par Euronext : le flottant offert ` +
              `(${(ipo.flottantPct * 100).toFixed(1)} %) reste sous le minimum du compartiment — ` +
              `levez davantage ou revoyez la valorisation.`,
          )
        } else {
          e.capTable = ipo.capTable
          e.treso += ipo.produitBrut
          encaissements.push({ libelle: 'Introduction en bourse — produit brut', montant: ipo.produitBrut })
          e.treso -= ipo.couts
          decaissements.push({
            libelle: `Frais d'introduction en bourse (syndicat bancaire, avocats, AMF)`,
            montant: ipo.couts,
          })
          e.compteurs.capitauxPropres =
            (e.compteurs.capitauxPropres ?? e.entreprise.capitalSocial) + ipo.produitNet
          e.bourse = {
            coteeDepuisMois: mois,
            moisCalendaireIntroduction: e.meta.moisCalendaire,
            flottantPct: ipo.flottantPct,
          }
          alertes.push(
            `COTÉ — introduction en bourse réalisée : ${Math.round(ipo.produitBrut)} € levés à ` +
              `${Math.round(ipo.valorisationIntroduction)} € pré-money (décote d'introduction ` +
              `${(ipo.decoteAppliquee * 100).toFixed(0)} %), flottant ${(ipo.flottantPct * 100).toFixed(1)} % — ` +
              `produit net encaissé ${Math.round(ipo.produitNet)} €. Le marché vous regarde désormais chaque mois.`,
          )
        }
      }
    }
  }

  // ————— ACTE V (P6) : profit warning (société cotée) —————
  // Le flag profitWarningExige (événement) exige une réponse : COMMUNIQUER (la demande se
  // refroidit, l'honnêteté paie en légalité) ou TAIRE (réputation et légalité plongent — le
  // risque AMF vit dans les événements existants, nourris par le score de légalité). Sans
  // réponse sous PW_MOIS_INACTION_MAX mois, le silence vaut TAIRE (bornes moteur, design).
  {
    const extPW = e as EtatEvenements
    if (extPW.profitWarningExige === true) {
      if (e.bourse === undefined) {
        // Société non cotée : pas de marché à avertir — la note du conseil est classée.
        delete extPW.profitWarningExige
        alertes.push(
          `Avertissement sur résultats sans objet : la société n'est pas cotée — le conseil ` +
            `prend acte et classe sa propre note.`,
        )
      } else {
        if (e.bourse.profitWarningDepuis === undefined) e.bourse.profitWarningDepuis = mois
        const silenceForce =
          decisions.reponseProfitWarning === undefined &&
          mois - e.bourse.profitWarningDepuis >= PW_MOIS_INACTION_MAX
        const reponse = decisions.reponseProfitWarning ?? (silenceForce ? 'TAIRE' : undefined)
        if (reponse !== undefined) {
          delete extPW.profitWarningExige
          delete e.bourse.profitWarningDepuis
          if (reponse === 'COMMUNIQUER') {
            e.effetsActifs.push({
              evenementId: 'profit-warning-communique',
              type: 'DEMANDE_MULT',
              facteur: PW_COMMUNIQUER_DEMANDE_FACTEUR,
              moisFin: mois + PW_COMMUNIQUER_DEMANDE_MOIS,
            })
            e.scoreLegalite = clamp(e.scoreLegalite + PW_COMMUNIQUER_LEGALITE, 0, 100)
            alertes.push(
              `Avertissement sur résultats publié avant l'ouverture : le titre encaisse, la ` +
                `demande se refroidit quelques mois — mais le régulateur salue une information ` +
                `« exacte, précise et sincère ».`,
            )
          } else {
            e.entreprise.reputation = clamp(e.entreprise.reputation + PW_TAIRE_REPUTATION, 0, 5)
            e.scoreLegalite = clamp(e.scoreLegalite + PW_TAIRE_LEGALITE, 0, 100)
            alertes.push(
              silenceForce
                ? `Aucune communication au marché dans les délais : votre silence EST l'information — ` +
                    `la place l'interprète, l'AMF s'en souviendra.`
                : `Le conseil prend acte de votre refus de publier : l'information privilégiée ` +
                    `reste sous le boisseau — réputation et conformité en paient le prix.`,
            )
          }
        }
      }
    }
  }

  // ————— ACTE IV (P5) : holding, régimes de groupe, filiales, M&A, LBO, reprise à la barre —————
  // Flux du mois par filiale (consolidation) et produits de groupe imposables (fees encaissés,
  // QPFC des dividendes) — cumulés au résultat fiscal approché À LA CLÔTURE (après la bascule
  // d'année, pour que les produits de janvier n'entrent pas dans l'exercice qui se ferme).
  const fluxFiliales = new Map<string, FluxFilialeMois>()
  let produitsGroupeImposablesMois = 0

  // HOLDING — apport-cession (art. 150-0 B ter via creerHolding) : la PV d'apport part en
  // report, le groupe naît (acte IV immédiat) ; l'immatriculation de la holding se décaisse.
  if (decisions.creerHolding === true && e.groupe === undefined && acteCourant(e) >= 3) {
    const valorisation = valorisationSimple({
      ebitdaAnnuel: ebitdaAnnuelApproche(e, moisCouvertsCaAnnee(e, 'DECISIONS')),
      multiple: multiplesSectoriels(e.entreprise.archetypeId),
    })
    const apport = creerHolding({ valorisationTitresApportes: valorisation })
    e.groupe = { holdingCreee: true, plusValueEnReport: apport.plusValueEnReport, filiales: [] }
    // Coût d'immatriculation de la société holding : bornes basses légales (annonce légale,
    // greffe, registre des bénéficiaires effectifs) — statuts rédigés soi-même (design).
    const immatriculation = LEGAL_FR_2026.immatriculation.societe
    const [annonceMin = 0] = immatriculation.annonceLegale
    const [greffeMin = 0] = immatriculation.greffe
    const coutImmatriculation = annonceMin + greffeMin + immatriculation.beneficiairesEffectifs
    e.treso -= coutImmatriculation
    decaissements.push({
      libelle: 'Immatriculation de la holding (annonce légale, greffe, RBE)',
      montant: coutImmatriculation,
    })
    alertes.push(
      `Holding créée par apport-cession : plus-value de ${Math.round(apport.plusValueEnReport)} € ` +
        `placée en report d'imposition (art. 150-0 B ter) — le groupe est né, bienvenue en acte IV.`,
    )
  }

  // Option pour l'intégration fiscale : engagement de 5 exercices (année d'option incluse),
  // réservée aux groupes qui comptent au moins une filiale intégrable (détention ≥ 95 %).
  if (
    decisions.opterIntegrationFiscale === true &&
    e.groupe?.holdingCreee === true &&
    e.groupe.integrationFiscaleActive !== true
  ) {
    // P6 — art. 223 A : seules les sociétés soumises à l'IS FRANÇAIS entrent au périmètre —
    // les filiales étrangères en sont exclues (elles gardent leur IS local).
    const filialesIntegrables = e.groupe.filiales.filter(
      (f) =>
        eligibleIntegration({ detentionPct: f.detentionPct }) &&
        (f.pays ?? PAYS_DOMESTIQUE) === PAYS_DOMESTIQUE,
    )
    if (filialesIntegrables.length === 0) {
      alertes.push(
        `Option pour l'intégration fiscale sans objet : aucune filiale française détenue à ` +
          `${Math.round(GROWTH_2026.holdings.integrationFiscale.detentionMin * 100)} % ou plus — ` +
          `l'option ne peut porter que sur un périmètre intégrable soumis à l'IS français.`,
      )
    } else {
      e.groupe.integrationFiscaleActive = true
      e.groupe.anneeOptionIF = e.meta.annee
      alertes.push(
        `Option pour l'intégration fiscale exercée (exercice ${e.meta.annee}) : les dividendes des ` +
          `filiales détenues à 95 % ou plus ne supportent plus qu'une quote-part de frais et charges de 1 %, ` +
          `et l'IS du groupe se calcule sur le résultat d'ensemble.`,
      )
    }
  }

  // Management fees : le joueur fixe le forfait MENSUEL facturé à une filiale.
  if (decisions.verserManagementFees !== undefined && e.groupe !== undefined) {
    const filialeFees = e.groupe.filiales.find(
      (f) => f.id === decisions.verserManagementFees?.filialeId,
    )
    if (filialeFees !== undefined) {
      filialeFees.managementFeesMensuels = Math.max(0, decisions.verserManagementFees.montant)
    }
  }

  // ————— ACTE V (P6) : marche mensuelle des cours EUR/devise (fork a5-fx, R6) —————
  // Gué : uniquement quand une filiale ÉTRANGÈRE existe — les runs des actes I-IV ne posent
  // jamais coursDevises et ne consomment aucun flux. Marche aléatoire bornée autour du cours
  // de départ : pas = volatilité mensuelle de la donnée, déviation max ±20 % (design).
  // Itération dans l'ordre canonique des devises (R6).
  if (e.groupe !== undefined && filialeEtrangerePresente(e)) {
    const rngFx = rngTour.fork('a5-fx')
    const devisesUtiles = (Object.keys(FX_2026.coursDepart) as CodeDevise[]).filter((devise) =>
      e.groupe!.filiales.some(
        (f) =>
          f.pays !== undefined && f.pays !== PAYS_DOMESTIQUE && devisePays(f.pays) === devise && devise !== 'EUR',
      ),
    )
    if (devisesUtiles.length > 0) {
      const cours = { ...(e.coursDevises ?? {}) }
      for (const devise of devisesUtiles) {
        const reference = coursDepart(devise)
        const volatilite = FX_2026.volatiliteMensuelle[devise]
        const precedent = cours[devise] ?? reference
        cours[devise] = clamp(
          precedent * (1 + rngFx.range(-volatilite, volatilite)),
          reference * (1 - FX_DEVIATION_MAX),
          reference * (1 + FX_DEVIATION_MAX),
        )
      }
      e.coursDevises = cours
    }
  }

  // FILIALES — flux mensuels : EBITDA seedé autour de la moyenne (± 15 %), trésorerie
  // accumulée chez la filiale ; management fees décaissés chez la filiale, encaissés chez la
  // mère et contrôlés contre l'acte anormal de gestion (managementFees, module holding).
  // P6 — filiales ÉTRANGÈRES : production en devise locale, contre-valeur EUR au cours seedé
  // du mois (facteurConversionPays — fx.ts + choc de change événementiel) ; embargo actif sur
  // le pays → CA et EBITDA du mois gelés ; le marché local croît au rythme de la donnée pays.
  if (e.groupe !== undefined && e.groupe.filiales.length > 0) {
    let risqueFeesDuMois = 0
    for (const filiale of e.groupe.filiales) {
      const rngFiliale = rngTour.fork(`a4-filiale-${filiale.id}`)
      const paysFiliale = filiale.pays ?? PAYS_DOMESTIQUE
      const etrangere = paysFiliale !== PAYS_DOMESTIQUE
      const sousEmbargo = etrangere && embargoActif(e, paysFiliale)
      const conversion = etrangere ? facteurConversionPays(e, paysFiliale) : 1
      const ebitdaTire =
        filiale.ebitdaMensuelMoyen *
        (1 + rngFiliale.range(-FILIALE_EBITDA_DISPERSION, FILIALE_EBITDA_DISPERSION))
      const ebitdaMensuel = sousEmbargo ? 0 : ebitdaTire * conversion
      const caConverti = sousEmbargo ? 0 : filiale.ca * conversion
      if (sousEmbargo) {
        alertes.push(
          `Embargo — ${COUNTRIES_2026[paysFiliale].nom} : le chiffre d'affaires de ` +
            `${filiale.nom} est gelé ce mois-ci (flux suspendus).`,
        )
      }
      filiale.treso += ebitdaMensuel
      // DESIGN — le marché local d'une filiale étrangère croît au rythme de la donnée pays
      // (croissance composée mensuelle) : les filiales françaises gardent leur agrégat P5.
      if (etrangere) {
        const croissanceMensuelle = COUNTRIES_2026[paysFiliale].croissanceMarcheAnnuelle / MOIS_PAR_AN
        filiale.ebitdaMensuelMoyen *= 1 + croissanceMensuelle
        filiale.ca *= 1 + croissanceMensuelle
      }
      let fees = 0
      if (filiale.managementFeesMensuels > 0) {
        // Les fees ne peuvent pas mettre la filiale en trésorerie négative (design).
        fees = Math.min(filiale.managementFeesMensuels, Math.max(0, filiale.treso))
        if (fees > 0) {
          filiale.treso -= fees
          e.treso += fees
          encaissements.push({ libelle: `Management fees — ${filiale.nom}`, montant: fees })
          produitsGroupeImposablesMois += fees
        }
        const controleFees = managementFees({
          montantAnnuel: filiale.managementFeesMensuels * MOIS_PAR_AN,
          conventionEcrite: true,
          prestationsReelles: true,
          prixMarcheEstime: filiale.ca * MOIS_PAR_AN * FEES_PRIX_MARCHE_PCT_CA,
        })
        risqueFeesDuMois = Math.max(risqueFeesDuMois, controleFees.risqueRedressement)
        if (!controleFees.deductibles) {
          alertes.push(
            `Management fees facturés à ${filiale.nom} hors de proportion avec le prix de ` +
              `marché : acte anormal de gestion présumé — risque de redressement ` +
              `${Math.round(controleFees.risqueRedressement * 100)} %.`,
          )
        }
        // P6 — PRIX DE TRANSFERT : les fees facturés à une filiale ÉTRANGÈRE sont confrontés
        // aux bornes de pleine concurrence (INTL_2026.prixTransfert, flux « services ») —
        // l'écart du mois s'accumule en assiette de redressement par pays, purgée au contrôle.
        if (etrangere && fees > 0) {
          const ecart = ecartPleineConcurrence({
            typeFlux: 'services',
            montantFactureAnnuel: fees,
            caAnnuelAssiette: caConverti,
          })
          if (ecart.assietteRedressement > 0) {
            const assiettes = e.assiettePrixTransfert ?? {}
            assiettes[paysFiliale] = (assiettes[paysFiliale] ?? 0) + ecart.assietteRedressement
            e.assiettePrixTransfert = assiettes
          }
        }
      }
      // Le flux fiscal du mois (EBITDA tiré − management fees versés, charge déductible chez
      // la filiale) part dans `fluxFiliales` : il rejoint le résultat fiscal approché de la
      // filiale À LA CLÔTURE, après la bascule d'année — symétrie avec les produits de groupe
      // de la mère (les flux de janvier ouvrent le nouvel exercice, pas celui qui se ferme).
      fluxFiliales.set(filiale.id, { ebitdaMensuel, fees, dividende: 0, caConverti })
    }
    e.groupe.risqueRedressementFees = risqueFeesDuMois
  }

  // Dividende remonté d'une filiale : mère-fille (QPFC 5 %) ou intégration fiscale (QPFC 1 %)
  // selon le régime actif et l'éligibilité — la QPFC rejoint le résultat imposable de la mère,
  // l'IS additionnel tombe à la clôture annuelle.
  if (decisions.remonterDividende !== undefined && e.groupe !== undefined) {
    const filialeDividende = e.groupe.filiales.find(
      (f) => f.id === decisions.remonterDividende?.filialeId,
    )
    if (filialeDividende !== undefined && decisions.remonterDividende.montant > 0) {
      const dividende = Math.min(
        decisions.remonterDividende.montant,
        Math.max(0, filialeDividende.treso),
      )
      if (dividende > 0) {
        filialeDividende.treso -= dividende
        const paysDividende = filialeDividende.pays ?? PAYS_DOMESTIQUE
        const dureeDetentionMois = mois - filialeDividende.acquiseAuMois
        // Art. 223 B — la QPFC de 1 % est réservée aux produits de participation perçus d'une
        // filiale membre du groupe intégré « depuis plus d'un exercice » : les distributions
        // du premier exercice d'appartenance restent à la QPFC mère-fille de 5 %.
        // Proxy (exercices = années civiles) : année d'entrée dans le groupe intégré =
        // max(année civile de l'acquisition, année de l'option), strictement antérieure à
        // l'exercice courant. P6 : l'intégration fiscale (art. 223 A) est réservée aux
        // sociétés soumises à l'IS FRANÇAIS — une filiale étrangère n'y entre jamais.
        const indexCalendaireCourant = e.meta.annee * MOIS_PAR_AN + (e.meta.moisCalendaire - 1)
        const anneeAcquisition = Math.floor(
          (indexCalendaireCourant - dureeDetentionMois) / MOIS_PAR_AN,
        )
        const anneeEntreeGroupeIntegre = Math.max(
          anneeAcquisition,
          e.groupe.anneeOptionIF ?? e.meta.annee,
        )
        let baseImposable: number
        let regime: string
        if (
          paysDividende === PAYS_DOMESTIQUE &&
          integrationCouvreExercice(e.groupe, e.meta.annee) &&
          eligibleIntegration({ detentionPct: filialeDividende.detentionPct }) &&
          anneeEntreeGroupeIntegre < e.meta.annee
        ) {
          baseImposable = dividendeIntragroupeIntegre({ dividende }).baseImposable
          regime = 'intégration fiscale (QPFC 1 %)'
        } else if (
          eligibleMereFille({ detentionPct: filialeDividende.detentionPct, dureeDetentionMois })
        ) {
          baseImposable = dividendeMereFille({ dividende }).baseImposable
          regime = 'mère-fille (QPFC 5 %)'
        } else {
          // APPROX — filiale hors des deux régimes (détention ou durée insuffisante) :
          // dividende intégralement réintégré au résultat imposable de la mère.
          baseImposable = dividende
          regime = 'droit commun (imposition intégrale)'
        }
        // P6 — RETENUE À LA SOURCE (filiale étrangère) : le pays de la source prélève au taux
        // conventionnel (COUNTRIES_2026), la mère encaisse le NET ; le crédit d'impôt
        // conventionnel — plafonné à l'impôt français sur ce revenu (butoir, withholding.ts) —
        // s'imputera sur l'IS de la mère à la bascule d'année.
        let encaisse = dividende
        if (paysDividende !== PAYS_DOMESTIQUE) {
          const rs = retenueSource({
            pays: paysDividende,
            typeRevenu: 'DIVIDENDES',
            montantBrut: dividende,
            // APPROX — impôt français sur ce revenu : base imposable (QPFC ou totalité) au
            // taux normal de l'IS, sans tenir compte du barème effectif de l'exercice.
            impotFrancaisSurRevenu: baseImposable * LEGAL_FR_2026.is.tauxNormal,
          })
          encaisse = rs.montantNetRecu
          if (rs.creditImpotConventionnel > 0) {
            e.creditsImpotConventionnels =
              (e.creditsImpotConventionnels ?? 0) + rs.creditImpotConventionnel
          }
          if (rs.retenue > 0) {
            alertes.push(
              `Retenue à la source — ${COUNTRIES_2026[paysDividende].nom} : ` +
                `${Math.round(rs.retenue)} € prélevés (taux conventionnel ${(rs.taux * 100).toFixed(0)} %), ` +
                `crédit d'impôt conventionnel de ${Math.round(rs.creditImpotConventionnel)} € imputable ` +
                `sur l'IS français` +
                (rs.creditPerdu > 0
                  ? ` — ${Math.round(rs.creditPerdu)} € définitivement perdus (butoir).`
                  : `.`),
            )
          }
        }
        e.treso += encaisse
        encaissements.push({
          libelle:
            paysDividende === PAYS_DOMESTIQUE
              ? `Dividende remonté — ${filialeDividende.nom}`
              : `Dividende remonté — ${filialeDividende.nom} (net de retenue à la source)`,
          montant: encaisse,
        })
        produitsGroupeImposablesMois += baseImposable
        const flux = fluxFiliales.get(filialeDividende.id)
        if (flux !== undefined) flux.dividende = dividende
        alertes.push(
          `Dividende de ${Math.round(dividende)} € remonté de ${filialeDividende.nom} — régime ` +
            `${regime} : ${Math.round(baseImposable)} € réintégrés au résultat imposable ` +
            `(IS à la clôture annuelle).`,
        )
      }
    }
  }

  // ————— ACTE V (P6) : création d'une filiale étrangère (greenfield) —————
  // Capital de dotation + coût d'implantation (COUNTRIES_2026) décaissés chez la mère ; la
  // dotation arrive dans la caisse locale (agrégat en EUR de référence — seuls les FLUX se
  // convertissent, APPROX). L'EBITDA initial suit l'indice de coût salarial du pays (design) ;
  // la filiale, créée APRÈS le bloc des flux, produit à partir du tour suivant (pattern M&A).
  if (decisions.creerFilialeEtrangere !== undefined && e.groupe?.holdingCreee === true) {
    const { pays: paysCible, capital } = decisions.creerFilialeEtrangere
    const capitalDotation = Math.max(0, capital)
    if (paysCible === PAYS_DOMESTIQUE) {
      alertes.push(
        `Création de filiale sans suite : une filiale française s'acquiert ou se crée par le ` +
          `pipeline M&A — cette décision vise l'international.`,
      )
    } else if (capitalDotation <= 0) {
      alertes.push(`Création de filiale sans suite : la dotation en capital doit être positive.`)
    } else if (embargoActif(e, paysCible)) {
      alertes.push(
        `Implantation refusée — ${COUNTRIES_2026[paysCible].nom} : des mesures restrictives ` +
          `suspendent les flux avec ce pays, aucune constitution possible.`,
      )
    } else {
      const paramsPays = COUNTRIES_2026[paysCible]
      e.treso -= capitalDotation
      decaissements.push({
        libelle: `Dotation en capital — filiale ${paramsPays.nom}`,
        montant: capitalDotation,
      })
      e.treso -= paramsPays.coutImplantationFiliale
      decaissements.push({
        libelle: `Implantation — ${paramsPays.nom} (constitution, conseils locaux, enregistrement)`,
        montant: paramsPays.coutImplantationFiliale,
      })
      const ebitdaInitial =
        capitalDotation *
        FILIALE_ETRANGERE_RENDEMENT_MENSUEL *
        (100 / paramsPays.indiceCoutSalarial)
      e.groupe.filiales.push({
        id: `fil-${paysCible.toLowerCase()}-m${mois}`,
        nom: `${e.entreprise.nom} ${paramsPays.nom}`,
        archetypeId: e.entreprise.archetypeId,
        pays: paysCible,
        detentionPct: 1, // greenfield : la holding détient 100 % de sa création
        ebitdaMensuelMoyen: ebitdaInitial,
        ca: ebitdaInitial / FILIALE_MARGE_EBITDA_PCT_CA,
        treso: capitalDotation,
        detteFinanciere: 0,
        managementFeesMensuels: 0,
        acquiseAuMois: mois,
        // Pas de GAP : on ne se donne pas de garantie de passif à soi-même.
      })
      alertes.push(
        `Filiale constituée — ${paramsPays.nom} : dotation de ${Math.round(capitalDotation)} €, ` +
          `frais d'implantation ${Math.round(paramsPays.coutImplantationFiliale)} €. Production en ` +
          `${paramsPays.devise}, convertie chaque mois au cours du marché — bienvenue à l'international.`,
      )
    }
  }

  // M&A — due diligence : le budget d'audit module la fiabilité de révélation des squelettes.
  if (decisions.lancerDueDiligence !== undefined && e.groupe !== undefined) {
    const demandeDD = decisions.lancerDueDiligence
    const cibleDD = (e.ciblesMA ?? []).find((c) => c.id === demandeDD.cibleId)
    if (cibleDD === undefined) {
      alertes.push(`Due diligence sans objet : aucune cible « ${demandeDD.cibleId} » à l'étude.`)
    } else {
      const budget = Math.max(0, demandeDD.budget)
      if (budget > 0) {
        e.treso -= budget
        decaissements.push({ libelle: `Due diligence — ${cibleDD.nom}`, montant: budget })
      }
      const audit = dueDiligence({ cible: cibleDD, budgetAudit: budget, rng: rngTour.fork('a4-dd') })
      if (audit.squelettesReveles.length > 0) {
        for (const type of audit.squelettesReveles) {
          const cle = type as keyof CibleMA['squelettesCaches']
          const montantSquelette = cibleDD.squelettesCaches[cle] ?? 0
          alertes.push(
            `Due diligence — ${cibleDD.nom} : squelette révélé (${type}, ` +
              `≈ ${Math.round(montantSquelette)} €) — le point sera purgé dans la négociation.`,
          )
          // APPROX — un squelette révélé avant le closing est réputé traité dans la
          // négociation du prix : il ne suivra pas la filiale.
          delete cibleDD.squelettesCaches[cle]
        }
      } else {
        alertes.push(
          `Due diligence — ${cibleDD.nom} : rien de notable au rapport ` +
            `(fiabilité de l'audit ${Math.round(audit.fiabilite * 100)} %).`,
        )
      }
    }
  }

  // M&A — offre ferme : négociation, LBO éventuel, closing, GAP par défaut, squelettes stockés.
  if (decisions.faireOffre !== undefined && e.groupe !== undefined) {
    const offre = decisions.faireOffre
    const indexCible = (e.ciblesMA ?? []).findIndex((c) => c.id === offre.cibleId)
    const cibleOffre = indexCible >= 0 ? e.ciblesMA?.[indexCible] : undefined
    if (cibleOffre === undefined) {
      alertes.push(`Offre sans objet : aucune cible « ${offre.cibleId} » à l'étude.`)
    } else {
      const negociation = negocierAcquisition({
        cible: cibleOffre,
        offre: offre.montant,
        ...(offre.earnOutPct !== undefined ? { earnOutPct: offre.earnOutPct } : {}),
        rng: rngTour.fork('a4-nego'),
      })
      if (!negociation.accepte) {
        alertes.push(
          `Offre refusée : le cédant de ${cibleOffre.nom} juge ${Math.round(offre.montant)} € ` +
            `« sans rapport avec la qualité de l'actif » (prix demandé ${Math.round(cibleOffre.prixDemande)} €).`,
        )
      } else {
        // LBO : dette senior structurée sur l'EBITDA de la cible (levier clampé aux bornes de
        // marché), tirée au closing — taux au milieu de la fourchette GROWTH_2026.lbo (design).
        if (
          decisions.monterLBO !== undefined &&
          decisions.monterLBO.cibleId === offre.cibleId &&
          e.lboEnCours === undefined
        ) {
          const [tauxSeniorMin = 0, tauxSeniorMax = 0] = GROWTH_2026.lbo.tauxDetteSenior
          const tauxLBO = (tauxSeniorMin + tauxSeniorMax) / 2
          const lbo = structurerLBO({
            ebitdaCible: cibleOffre.ebitdaAnnuel,
            levier: decisions.monterLBO.levier,
            tauxAnnuel: tauxLBO,
            dureeAnnees: LBO_DUREE_ANNEES,
          })
          // Design (anti-exploit) — la dette senior TIRÉE est plafonnée au décaissement du
          // closing (cashUpfront) : un levier supérieur au multiple effectivement payé ne
          // crée jamais de cash gratuit, et l'earn-out (différé de prix) n'est pas
          // préfinancé. La mensualité suit le même prorata (l'annuité constante de
          // structurerLBO est linéaire au principal — golden T17 intouché).
          const detteTiree = Math.min(lbo.detteSenior, negociation.cashUpfront)
          const prorataTirage = lbo.detteSenior > 0 ? detteTiree / lbo.detteSenior : 0
          e.lboEnCours = {
            detteRestante: detteTiree,
            mensualite: lbo.mensualite * prorataTirage,
            tauxAnnuel: tauxLBO,
            covenantSeuil: GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax,
            waiversUtilises: 0,
            brisConsecutifs: 0,
          }
          e.treso += detteTiree
          encaissements.push({
            libelle: 'Dette senior LBO tirée (holding de reprise)',
            montant: detteTiree,
          })
          alertes.push(
            `LBO monté : dette senior de ${Math.round(detteTiree)} € à ` +
              `${(tauxLBO * 100).toFixed(1)} % sur ${LBO_DUREE_ANNEES} ans — le covenant dette ` +
              `nette / EBITDA (≤ ${e.lboEnCours.covenantSeuil}) sera testé à chaque clôture.` +
              (detteTiree < lbo.detteSenior
                ? ` Le pool bancaire limite le tirage au décaissement du closing ` +
                  `(structuration à ${Math.round(lbo.detteSenior)} €).`
                : ''),
          )
        }
        e.treso -= negociation.cashUpfront
        decaissements.push({
          libelle: `Acquisition — ${cibleOffre.nom} (closing)`,
          montant: negociation.cashUpfront,
        })
        const [, gapFenetreMax = 0] = GROWTH_2026.ma.gapActivationFenetreMois
        const squelettesRestants = Object.entries(cibleOffre.squelettesCaches)
          .filter((entree): entree is [string, number] => (entree[1] ?? 0) > 0)
          .map(([type, montant]) => ({ type, montant }))
        const nouvelleFiliale: FilialeEtat = {
          id: cibleOffre.id,
          nom: cibleOffre.nom,
          archetypeId: cibleOffre.archetypeId,
          detentionPct: 1, // design — les acquisitions du jeu portent sur 100 % du capital
          ebitdaMensuelMoyen: cibleOffre.ebitdaAnnuel / MOIS_PAR_AN,
          ca: cibleOffre.ebitdaAnnuel / MOIS_PAR_AN / FILIALE_MARGE_EBITDA_PCT_CA,
          treso: 0,
          detteFinanciere: 0,
          managementFeesMensuels: 0,
          acquiseAuMois: mois,
          gap: {
            plafondPctPrix: GAP_PLAFOND_PCT_PRIX_DEFAUT,
            prixAcquisition: negociation.prixFinal,
            dureeMois: gapFenetreMax,
          },
        }
        if (squelettesRestants.length > 0) nouvelleFiliale.squelettesRestants = squelettesRestants
        if (negociation.earnOut !== null) {
          const differe = negociation.prixFinal - negociation.cashUpfront
          nouvelleFiliale.earnOut = {
            mensualite: differe / negociation.earnOut.dureeMois,
            moisRestants: negociation.earnOut.dureeMois,
          }
          alertes.push(
            `Earn-out : ${Math.round(differe)} € de complément de prix étalés sur ` +
              `${negociation.earnOut.dureeMois} mois.`,
          )
        }
        e.groupe.filiales.push(nouvelleFiliale)
        e.ciblesMA?.splice(indexCible, 1)
        const extensionAcquisitions = e as EtatEvenements
        extensionAcquisitions.acquisitions = [
          ...(extensionAcquisitions.acquisitions ?? []),
          { id: nouvelleFiliale.id },
        ]
        // Contrôle des concentrations (seuils français) : alerte pédagogique à la notification.
        const caGroupeAnnuel = caAnnuelConsolideApproche(e)
        const caCibleAnnuel = nouvelleFiliale.ca * MOIS_PAR_AN
        const concentration = controleConcentrations({
          caMondialCumule: caGroupeAnnuel + caCibleAnnuel,
          caFranceParties: [caGroupeAnnuel, caCibleAnnuel],
        })
        if (concentration.notificationRequise) {
          alertes.push(
            `Contrôle des concentrations : les seuils français sont franchis — l'opération ` +
              `doit être notifiée à l'Autorité de la concurrence avant sa réalisation.`,
          )
        }
        alertes.push(
          `Closing signé — ${cibleOffre.nom} rejoint le groupe pour ${Math.round(negociation.prixFinal)} € ` +
            `(GAP : ${Math.round(GAP_PLAFOND_PCT_PRIX_DEFAUT * 100)} % du prix sur ${gapFenetreMax} mois).`,
        )
      }
    }
  }

  // Reprise à la barre : ouverte par l'événement d'acte IV dédié — actifs décotés par le
  // tribunal, mais passif social repris avec les contrats de travail (le dilemme).
  // Le flag posé au tirage de l'événement est CONSOMMÉ ici : une fenêtre = une reprise
  // (un nouveau jugement — un nouveau tirage de l'événement — rouvre la fenêtre).
  const extensionReprise = e as EtatEvenements
  if (
    decisions.reprendreALaBarre === true &&
    e.groupe !== undefined &&
    extensionReprise.repriseALaBarreDisponible === true
  ) {
    delete extensionReprise.repriseALaBarreDisponible
    const rngBarre = rngTour.fork('a4-reprise')
    const ebitdaCibleBarre = Math.max(
      CIBLE_EBITDA_PLANCHER,
      ebitdaAnnuelApproche(e, moisCouvertsCaAnnee(e, 'DECISIONS')) * REPRISE_EBITDA_PCT_JOUEUR,
    )
    const actifs = valorisationSimple({
      ebitdaAnnuel: ebitdaCibleBarre,
      multiple: multiplesSectoriels(e.entreprise.archetypeId),
    })
    const passifSocialRepris = actifs * REPRISE_PASSIF_SOCIAL_PCT_ACTIFS
    const reprise = repriseALaBarre({
      cible: { ebitdaAnnuel: ebitdaCibleBarre, actifs, passifSocialRepris },
      rng: rngBarre,
    })
    e.treso -= reprise.prixCession
    decaissements.push({ libelle: 'Reprise à la barre — prix de cession', montant: reprise.prixCession })
    e.treso -= passifSocialRepris
    decaissements.push({
      libelle: 'Reprise à la barre — passif social repris',
      montant: passifSocialRepris,
    })
    e.groupe.filiales.push({
      id: `reprise-m${mois}`,
      nom: 'Reprise à la barre (actifs du concurrent)',
      archetypeId: e.entreprise.archetypeId,
      detentionPct: 1, // le repreneur prend la totalité des actifs cédés
      ebitdaMensuelMoyen: ebitdaCibleBarre / MOIS_PAR_AN,
      ca: ebitdaCibleBarre / MOIS_PAR_AN / FILIALE_MARGE_EBITDA_PCT_CA,
      treso: 0,
      detteFinanciere: 0,
      managementFeesMensuels: 0,
      acquiseAuMois: mois,
      // Pas de GAP : à la barre, le cédant est le tribunal — aucune garantie du vendeur.
    })
    alertes.push(
      `Offre de reprise à la barre retenue : ${reprise.conditions.join(' · ')} — ` +
        `prix de cession ${Math.round(reprise.prixCession)} €.`,
    )
  }

  // Squelettes hérités des acquisitions : chaque mois, proba seedée qu'un passif caché se
  // révèle — la GAP indemnise dans sa fenêtre (plafonnée), le reste est une perte sèche.
  if (e.groupe !== undefined) {
    for (const filiale of e.groupe.filiales) {
      const squelettes = filiale.squelettesRestants
      if (squelettes === undefined || squelettes.length === 0) continue
      const rngSquelettes = rngTour.fork(`a4-squelette-${filiale.id}`)
      const restants: { type: string; montant: number }[] = []
      for (const squelette of squelettes) {
        if (rngSquelettes.next() >= SQUELETTE_REVELATION_PROBA_MENSUELLE) {
          restants.push(squelette)
          continue
        }
        // APPROX — la mère fait l'avance du passif pour sa filiale (perte au niveau groupe).
        e.treso -= squelette.montant
        decaissements.push({
          libelle: `Passif révélé — ${squelette.type} (${filiale.nom})`,
          montant: squelette.montant,
        })
        const garantie =
          filiale.gap !== undefined
            ? activerGarantieActifPassif({
                passifRevele: squelette.montant,
                moisApresClosing: mois - filiale.acquiseAuMois,
                gap: filiale.gap,
              })
            : { active: false, indemnisation: 0 }
        if (garantie.indemnisation > 0) {
          e.treso += garantie.indemnisation
          encaissements.push({
            libelle: `Indemnisation GAP — ${filiale.nom}`,
            montant: garantie.indemnisation,
          })
        }
        alertes.push(
          `Squelette révélé chez ${filiale.nom} : ${squelette.type} de ${Math.round(squelette.montant)} € — ` +
            (garantie.active
              ? `la garantie d'actif-passif indemnise ${Math.round(garantie.indemnisation)} € (plafond du protocole).`
              : `hors fenêtre de garantie : perte sèche.`),
        )
      }
      if (restants.length > 0) filiale.squelettesRestants = restants
      else delete filiale.squelettesRestants
    }
  }

  // PROCÉDURE COLLECTIVE de la mère (acte IV) : en cessation des paiements, le joueur peut
  // déposer le bilan — le tribunal ouvre un redressement judiciaire (période d'observation
  // seedée dans la fourchette légale, dettes antérieures gelées jusqu'au jugement).
  // Les actes I-III gardent le chemin assignation → liquidation existant, inchangé.
  if (decisions.ouvrirProcedure === true && acteCourant(e) >= 4 && e.procedure === undefined) {
    if (!e.cessation.active || e.cessation.moisDebut === null) {
      alertes.push(
        `Dépôt de bilan sans objet : l'entreprise n'est pas en cessation des paiements — ` +
          `les procédures amiables (mandat ad hoc, conciliation) relèvent d'une autre démarche.`,
      )
    } else {
      // Convention de jeu : l'ancienneté de la cessation se compte en mois de 30 jours.
      const joursDepuisCessation = (mois - e.cessation.moisDebut) * JOURS_PAR_MOIS
      const options = optionsDisponibles({ enCessationPaiements: true, joursDepuisCessation })
      if (options.includes('REDRESSEMENT_JUDICIAIRE')) {
        if (sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation })) {
          e.scoreLegalite = clamp(e.scoreLegalite - SANCTION_LEGALITE_DECLARATION_TARDIVE, 0, 100)
          alertes.push(
            `Déclaration de cessation des paiements au-delà du délai légal de ` +
              `${LEGAL_FR_2026.procedures.declarationCessationJoursMax} jours : le tribunal ` +
              `relève la faute de gestion du dirigeant.`,
          )
        }
        const ouverture = ouvrirRedressement({ rng: rngTour.fork('a4-rj') })
        e.procedure = {
          etape: 'REDRESSEMENT_JUDICIAIRE',
          moisRestants: ouverture.periodeObservationMois,
          observationMoisTotal: ouverture.periodeObservationMois,
        }
        alertes.push(
          `Redressement judiciaire ouvert : période d'observation de ` +
            `${ouverture.periodeObservationMois} mois — les dettes antérieures sont gelées, ` +
            `le tribunal statuera sur l'issue (plan de continuation, cession ou liquidation).`,
        )
      }
    }
  }

  // ————— NAO (acte III) : obligation annuelle dès qu'un délégué syndical est désigné —————
  if (
    effectifTotal(e) >= seuilEffectif('s50') &&
    GROWTH_2026.seuils.s50.naoSiDelegueSyndical
  ) {
    const climat = e.climatSocial ?? CLIMAT_SOCIAL_DEFAUT
    if (
      e.delegueSyndical !== true &&
      (climat < SEUIL_CLIMAT_DELEGUE_SYNDICAL || e.evenementsVus.includes('nao-ouverture'))
    ) {
      e.delegueSyndical = true
      alertes.push(
        `Un délégué syndical est désigné dans l'entreprise : les négociations annuelles ` +
          `obligatoires s'imposent désormais chaque année.`,
      )
    }
    if (e.delegueSyndical === true && e.naoAnneeFaite !== e.meta.annee && e.naoEnCours === undefined) {
      // APPROX — croissance du CA annualisée sur l'année en cours, rapportée à l'exercice clos.
      const caAnnualise = e.compteurs.caFactureAnnee * (MOIS_PAR_AN / Math.max(1, e.meta.moisCalendaire))
      const croissanceCA = e.compteurs.caN1 > 0 ? caAnnualise / e.compteurs.caN1 - 1 : 0
      e.naoEnCours = {
        bornes: bornesNAO({
          inflationAnnuelle: INFLATION_ANNUELLE_DESIGN,
          croissanceCAAnnuelle: croissanceCA,
          climatSocial: climat,
        }),
        moisOuverture: mois,
      }
      alertes.push(
        `NAO ouvertes : les représentants du personnel attendent une proposition ` +
          `(augmentation générale et prime) — sans réponse sous ${NAO_MOIS_INACTION_MAX} mois, ` +
          `l'accord se conclura à la borne haute de la fourchette.`,
      )
    }
  }
  // Résolution de la NAO : proposition du joueur, ou résolution forcée après inaction —
  // design assumé : ne pas répondre aux syndicats coûte le maximum de la fourchette.
  if (e.naoEnCours !== undefined) {
    const nao = e.naoEnCours
    const inactionForcee =
      decisions.propositionNAO === undefined && mois - nao.moisOuverture >= NAO_MOIS_INACTION_MAX
    const proposition =
      decisions.propositionNAO ??
      (inactionForcee
        ? { augmentation: nao.bornes.augmentationMax, prime: nao.bornes.primeMax }
        : undefined)
    if (proposition !== undefined) {
      const resultatNAO = resoudreNAO({
        proposition,
        bornes: nao.bornes,
        climatSocial: e.climatSocial ?? CLIMAT_SOCIAL_DEFAUT,
        rng: rngTour.fork('nao'),
      })
      e.climatSocial = resultatNAO.nouveauClimat
      if (resultatNAO.accepte) {
        for (const pool of e.poolsETP ?? []) {
          pool.brutMoyenMensuel *= 1 + proposition.augmentation
        }
        const etpPrimes =
          (e.poolsETP ?? []).reduce((somme, p) => somme + p.etp, 0) + e.salaries.length
        const primeTotale = proposition.prime * etpPrimes
        if (primeTotale > 0) {
          e.treso -= primeTotale
          decaissements.push({ libelle: 'Prime NAO (accord collectif)', montant: primeTotale })
        }
        alertes.push(
          inactionForcee
            ? `NAO conclues par défaut de réponse : accord imposé à la borne haute — ` +
                `augmentation générale de ${(proposition.augmentation * 100).toFixed(1)} % et ` +
                `prime de ${Math.round(proposition.prime)} € par ETP.`
            : `NAO : accord signé — augmentation générale de ` +
                `${(proposition.augmentation * 100).toFixed(1)} %` +
                (proposition.prime > 0 ? ` et prime de ${Math.round(proposition.prime)} € par ETP.` : `.`),
        )
      } else if (resultatNAO.greveJours > 0) {
        // Grève : perte de capacité jours/30 pendant un mois (granularité mensuelle — APPROX).
        e.effetsActifs.push({
          evenementId: ID_EFFET_GREVE_NAO,
          type: 'CAPACITE_MULT',
          facteur: clamp(1 - resultatNAO.greveJours / JOURS_PAR_MOIS, 0, 1),
          moisFin: mois + 1,
        })
        alertes.push(
          `NAO : rupture des négociations — ${resultatNAO.greveJours} jours de grève ce mois-ci, ` +
            `la production tourne au ralenti.`,
        )
      } else {
        alertes.push(`NAO : procès-verbal de désaccord — pas de grève, mais le climat social se tend.`)
      }
      e.naoAnneeFaite = e.meta.annee
      delete e.naoEnCours
    }
  }

  // Réponses aux événements en attente (index du choix, défaut 0) — la file se vide chaque tour.
  for (const attente of e.evenementsEnAttente) {
    const def = EVENTS_TOUS.find((d) => d.id === attente.evenementId)
    if (def === undefined || def.choix.length === 0) continue
    const index = decisions.reponsesEvenements?.[attente.evenementId] ?? 0
    const choix = def.choix[clamp(index, 0, def.choix.length - 1)]
    if (choix === undefined) continue
    const applique = appliquerEffets({ etat: e, effets: choix.effets, rng: rngRetards, evenementId: def.id })
    e = applique.etat
    ranger(applique.lignes)
    alertes.push(...applique.alertes)
  }
  e.evenementsEnAttente = []
  e = purgerEffetsExpires(e)

  // ————— GUICHET RÉEL (P5bis, étape entre DÉCISIONS et ÉCHÉANCES — §7.3) —————
  // DÉCLARER n'est pas PAYER : les échéances déclaratives naissent ICI, de la SIGNATURE des
  // plis (cashflow.echeancesDuMois ne les pousse plus dès que le guichet existe). Le chemin de
  // code est UNIQUE pour toutes les difficultés — en DECOUVERTE / mandat EC / DAF en poste,
  // seule la signature est automatique. Une déclaration non signée ne produit AUCUN mouvement
  // ce mois-ci (invariant de réconciliation) : la dette naît plus tard, plus grosse (§4).
  const migrationGuichet = guichetAssure(e)
  if (migrationGuichet.migration) {
    // Sauvegarde P2-P4 : migration douce — plis du TOUR COURANT générés depuis les compteurs
    // existants (aucune obligation ne saute, aucun manquement rétroactif, relevé vierge).
    genererDeclarationsGuichet({
      e,
      cible: 'TOUR_COURANT',
      caEncaisseMoisTour: 0,
      chargesDSN: chargesDSNArretees(e),
      acreCouvraitLeMois: e.entreprise.acreMoisRestants > 0,
    })
  }
  const guichetTour = migrationGuichet.guichet
  // Changement de périodicité micro : décembre uniquement, une fois par an — enregistré ici,
  // appliqué à la clôture (les plis de janvier suivent la nouvelle périodicité, §2.1).
  if (decisions.changerPeriodiciteUrssaf !== undefined) {
    if (
      e.meta.moisCalendaire === 12 &&
      guichetTour.anneeChangementPeriodicite !== e.meta.annee &&
      decisions.changerPeriodiciteUrssaf !== guichetTour.periodiciteUrssaf
    ) {
      guichetTour.changementPeriodicite = decisions.changerPeriodiciteUrssaf
      guichetTour.anneeChangementPeriodicite = e.meta.annee
      alertes.push(
        `Changement de périodicité URSSAF enregistré : déclaration ` +
          `${decisions.changerPeriodiciteUrssaf === 'MENSUELLE' ? 'mensuelle' : 'trimestrielle'} ` +
          `à compter du 1er janvier.`,
      )
    } else {
      alertes.push(
        `Changement de périodicité URSSAF refusé : l'option ne se prend qu'en décembre, une ` +
          `fois par an, pour l'année suivante.`,
      )
    }
  }
  // Mandat expert-comptable (§5.3) : souscription méritée (12 mois sans manquement, ou
  // proposé d'office dès l'acte III) / résiliation volontaire — révocable à tout moment.
  if (decisions.mandatExpertComptable === true && guichetTour.mandatEC?.actif !== true) {
    if (mandatECDebloquable(e)) {
      guichetTour.mandatEC = {
        actif: true,
        honorairesMensuels: honorairesECDuMois(e),
        moisHonorairesImpayes: 0,
      }
      alertes.push(
        `Mandat signé : votre expert-comptable télétransmettra désormais toutes vos ` +
          `déclarations au montant exact (honoraires : ${honorairesECDuMois(e)} €/mois).`,
      )
    } else {
      alertes.push(
        `Mandat expert-comptable refusé : le cabinet exige ` +
          `${GUICHET_DESIGN.moisSansManquementPourMandat} mois consécutifs sans déclaration ` +
          `manquante avant de reprendre un dossier.`,
      )
    }
  } else if (decisions.mandatExpertComptable === false && guichetTour.mandatEC?.actif === true) {
    delete guichetTour.mandatEC
    alertes.push(`Mandat expert-comptable résilié : le parapheur déclaratif vous revient.`)
  }
  // Signatures du tour : automatiques (DECOUVERTE, mandat EC, DAF — l'EC ne fraude pas et ne
  // trie pas votre courrier) ou manuelles (clamp moteur [0, préRempli], R2).
  const sourceAuto = sourceAutoSignature(e)
  const resultatSignatures = appliquerSignaturesGuichet({
    e,
    signatures:
      decisions.signerToutParapheur === true
        ? signaturesAuPreRempli(e)
        : (decisions.declarationsSignees ?? {}),
    signerTout: sourceAuto !== null || decisions.signerToutParapheur === true,
  })
  const echeancesGuichet: Echeance[] = [...resultatSignatures.echeances]
  encaissements.push(...resultatSignatures.encaissements)
  decaissements.push(...resultatSignatures.decaissements)
  alertes.push(...resultatSignatures.alertes)
  // Principal des taxations d'office émises à la clôture précédente : il entre dans
  // l'échéancier de CE tour, au type fiscal d'origine (compteur d'assignation nourri).
  if (guichetTour.echeancesEnAttente !== undefined) {
    echeancesGuichet.push(...guichetTour.echeancesEnAttente)
    delete guichetTour.echeancesEnAttente
  }
  // Honoraires du mandat EC : barème courant du régime, échéance CHARGES_FIXES au jour 1.
  // P8 — le compteur de fidélité du mandat (succès « mandat-de-confiance ») s'incrémente à
  // chaque clôture sous mandat ; la résiliation supprime le mandat, donc remet à zéro.
  if (guichetTour.mandatEC?.actif === true) {
    guichetTour.mandatEC.moisConsecutifsActifs = (guichetTour.mandatEC.moisConsecutifsActifs ?? 0) + 1
    guichetTour.mandatEC.honorairesMensuels = honorairesECDuMois(e)
    echeancesGuichet.push({
      jour: 1,
      libelle: LIBELLE_HONORAIRES_EC,
      type: 'CHARGES_FIXES',
      montant: guichetTour.mandatEC.honorairesMensuels,
    })
  }

  // ————— 2. MARCHÉ —————
  const saison = facteurSaisonnier(e.saisonnalite, e.meta.moisCalendaire)
  e.macroCycle = evoluerMacroCycle(e.macroCycle, rngMarche)
  // Guerre des prix (acte IV) : le facteur s'applique aux prix des CONCURRENTS sur une COPIE —
  // les prix stockés restent intacts et sont donc restaurés d'eux-mêmes à l'expiration.
  const facteurGuerre = facteurGuerreDesPrix(e)
  const concurrentsMarche =
    facteurGuerre === 1
      ? e.concurrents
      : e.concurrents.map((c) => ({ ...c, prix: c.prix * facteurGuerre }))
  const demande = calculerDemande({
    segments: e.segments,
    concurrents: concurrentsMarche,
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

  // Capacité : fondateur (modulé énergie + événements) + salariés individuels (P2, insensibles
  // aux CAPACITE_MULT — sémantique P2 conservée) + pools ETP (acte III, R9 — une grève NAO ou
  // un événement de capacité frappe les pools, pas les individus historiques).
  // APPROX — tous les ETP (production, commercial, admin) portent la même capacité unitaire :
  // la distinction de service est un levier de narration/délégation, pas de rendement (P4).
  const multCapacite = multiplicateurActif(e, 'CAPACITE_MULT')
  const etpPools = (e.poolsETP ?? []).reduce((somme, pool) => somme + pool.etp, 0)
  const capacite =
    e.entreprise.capaciteUnitesFondateur * facteurCapacite(e.fondateur.energie) * multCapacite +
    e.salaries.reduce((somme, s) => somme + s.productiviteUnitesMois, 0) +
    etpPools * archetype.capaciteUnitesParSalarie * multCapacite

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

  // ————— ACTE V (P6) : CBAM — certificats carbone sur les imports (archétypes importateurs) —————
  // Gué : acte V, archétype de la table de design, calendrier de la donnée (achat de
  // certificats à partir de 2027). Tonnes importées du mois = fraction des coûts variables /
  // prix de la tonne (design) ; le coût ANNUEL se recalcule sur le cumul (coutCBAM — le seuil
  // de minimis et les quotas gratuits y vivent), le mois règle le delta — Σ des deltas =
  // coût annuel exact. L'événement de fin des quotas gratuits fait tomber la part couverte
  // à la valeur de la donnée (0 = tout payant).
  {
    const importCBAM = CBAM_IMPORTATEURS[e.entreprise.archetypeId]
    if (
      importCBAM !== undefined &&
      acteCourant(e) >= 5 &&
      e.meta.annee >= INTL_2026.cbam.achatCertificatsApartirDe &&
      coutVariable > 0
    ) {
      const tonnesMois = (coutVariable * importCBAM.partCoutsVariables) / importCBAM.prixTonneImportee
      const tonnesCumulees = (e.cbamTonnesAnnee ?? 0) + tonnesMois
      const partCouverte = e.evenementsVus.includes(ID_EVENEMENT_FIN_QUOTAS_CBAM)
        ? INTL_2026.cbam.partCouverteQuotasGratuits
        : CBAM_PART_QUOTAS_TRANSITION
      const coutAnnuel = coutCBAM({
        produit: importCBAM.produit,
        tonnesImportees: tonnesCumulees,
        partCouverteQuotasGratuits: partCouverte,
      }).cout
      const dejaRegle = e.cbamCoutRegleAnnee ?? 0
      const duCeMois = Math.max(0, coutAnnuel - dejaRegle)
      if (duCeMois > 0) {
        e.treso -= duCeMois
        decaissements.push({
          libelle: `Certificats CBAM — imports ${importCBAM.produit} (ajustement carbone aux frontières)`,
          montant: duCeMois,
        })
      }
      e.cbamTonnesAnnee = tonnesCumulees
      e.cbamCoutRegleAnnee = dejaRegle + duCeMois
    }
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
  // P5bis : les échéances déclaratives NÉES DES SIGNATURES du guichet s'y ajoutent (leur jour
  // est le jour limite légal du pli — l'URSSAF micro passe ainsi du 5 au jour limite de la
  // déclaration, correction de réalisme ; le 5 reste le jour de la DSN).
  let echeances = echeancesDuMois(e)
  echeances.push(...echeancesGuichet)

  // Procédure collective (acte IV) : pendant la période d'observation, les dettes antérieures
  // sont GELÉES — les échéances PENALITE sortent de l'échéancier, l'encours est conservé tel
  // quel (aucune majoration boule de neige) jusqu'au jugement.
  const procedureEnObservation = e.procedure !== undefined
  const penalitesGelees: LigneFlux[] = procedureEnObservation
    ? e.compteurs.penalitesEnAttente.map((l) => ({ ...l }))
    : []
  if (procedureEnObservation) {
    echeances = echeances.filter((echeance) => echeance.type !== 'PENALITE')
  }

  // Dette senior LBO : mensualité dans l'échéancier (dernier versement borné au solde + intérêts).
  if (e.lboEnCours !== undefined && e.lboEnCours.detteRestante > 0) {
    const interetsLBO = e.lboEnCours.detteRestante * (e.lboEnCours.tauxAnnuel / MOIS_PAR_AN)
    echeances.push({
      jour: JOUR_MENSUALITE_LBO,
      libelle: LIBELLE_MENSUALITE_LBO,
      type: 'PRET',
      montant: Math.min(e.lboEnCours.mensualite, e.lboEnCours.detteRestante + interetsLBO),
    })
  }

  // Earn-outs : mensualités de complément de prix dues aux cédants. Le compteur se décrémente
  // à l'émission — une mensualité impayée vit ensuite dans la mécanique des impayés reportés.
  for (const filialeEarnOut of e.groupe?.filiales ?? []) {
    const earnOut = filialeEarnOut.earnOut
    if (earnOut === undefined || earnOut.moisRestants <= 0) continue
    echeances.push({
      jour: JOUR_JALON_ANNUEL,
      libelle: `Earn-out — ${filialeEarnOut.nom}`,
      type: 'AUTRE',
      montant: earnOut.mensualite,
    })
    earnOut.moisRestants -= 1
    if (earnOut.moisRestants <= 0) delete filialeEarnOut.earnOut
  }

  // Plan de continuation homologué (issue du RJ) : échéance mensuelle d'apurement du passif.
  // Le compteur se décrémente à l'émission (même règle que l'earn-out) — une mensualité
  // impayée vit ensuite dans la mécanique des impayés reportés.
  if (e.planApurement !== undefined && e.planApurement.moisRestants > 0) {
    echeances.push({
      jour: JOUR_JALON_ANNUEL,
      libelle: LIBELLE_PLAN_APUREMENT,
      type: 'AUTRE',
      montant: e.planApurement.mensualite,
    })
    e.planApurement.moisRestants -= 1
    if (e.planApurement.moisRestants <= 0) {
      delete e.planApurement
      alertes.push(
        `Dernière échéance du plan de continuation émise : le passif du redressement est apuré.`,
      )
    }
  }

  // ————— Échéances acte V (P6) —————
  // Impôt complémentaire Pilier 2 constaté à la bascule précédente : échéance fiscale du tour
  // (type SOLDE_IS — l'impayé nourrit le compteur d'assignation, comme tout impôt).
  if (e.topUpPilier2Du !== undefined) {
    if (e.topUpPilier2Du > 0) {
      echeances.push({
        jour: JOUR_JALON_ANNUEL,
        libelle: LIBELLE_TOP_UP_PILIER2,
        type: 'SOLDE_IS',
        montant: e.topUpPilier2Du,
      })
    }
    delete e.topUpPilier2Du
  }
  // Frais annuels de cotation (société cotée) : à chaque anniversaire calendaire de
  // l'introduction — milieu de la fourchette GROWTH_2026 (design).
  if (
    e.bourse !== undefined &&
    e.meta.moisCalendaire === e.bourse.moisCalendaireIntroduction &&
    mois > e.bourse.coteeDepuisMois
  ) {
    const [cotationMin = 0, cotationMax = 0] = GROWTH_2026.financement.ipo.coutAnnuelCotation
    echeances.push({
      jour: JOUR_JALON_ANNUEL,
      libelle: LIBELLE_COTATION,
      type: 'CHARGES_FIXES',
      montant: (cotationMin + cotationMax) / 2,
    })
  }

  // ————— Échéances acte III : paie agrégée (R9), organigramme, seuils sociaux, jalons annuels —————
  const acte = acteCourant(e)
  const effectifCourant = effectifTotal(e)
  const effectifArrondi = Math.round(effectifCourant)
  const masseMensuelle = masseSalarialeBruteMensuelle(e)

  // P5bis — guichet actif : les charges sociales des pools/directeurs et les contributions
  // mensuelles assises sur la masse sont DÉCLARATIVES (elles voyagent dans le pli DSN, signé
  // au tour suivant la paie — la vraie mécanique). Sans guichet (états legacy en tests),
  // l'ancien flux automatique demeure.
  const guichetActif = e.guichet !== undefined
  if (acte >= 3) {
    // Paie des pools : coût employeur sur le brut moyen × ETP (coutEmployeur, A6).
    let netsPools = 0
    let chargesPools = 0
    for (const pool of e.poolsETP ?? []) {
      if (pool.etp <= 0) continue
      const cout = coutEmployeur({ brutMensuel: pool.brutMoyenMensuel, effectif: effectifArrondi })
      netsPools += cout.net * pool.etp
      chargesPools += (cout.chargesPatronales + cout.chargesSalariales) * pool.etp
    }
    if (netsPools > 0) {
      echeances.push({ jour: JOUR_PAIE, libelle: 'Salaires nets (pools ETP)', type: 'SALAIRES', montant: netsPools })
    }
    if (chargesPools > 0 && !guichetActif) {
      echeances.push({
        jour: JOUR_CHARGES_SOCIALES,
        libelle: 'URSSAF — charges sociales (pools ETP)',
        type: 'URSSAF',
        montant: chargesPools,
      })
    }
    // Directeurs : charges dédiées (salaires + charges via coutEmployeur).
    let netsDirecteurs = 0
    let chargesDirecteurs = 0
    for (const directeur of e.directeurs ?? []) {
      const cout = coutEmployeur({ brutMensuel: directeur.brutMensuel, effectif: effectifArrondi })
      netsDirecteurs += cout.net
      chargesDirecteurs += cout.chargesPatronales + cout.chargesSalariales
    }
    if (netsDirecteurs > 0) {
      echeances.push({ jour: JOUR_PAIE, libelle: 'Salaires nets — directeurs', type: 'SALAIRES', montant: netsDirecteurs })
    }
    if (chargesDirecteurs > 0 && !guichetActif) {
      echeances.push({
        jour: JOUR_CHARGES_SOCIALES,
        libelle: 'URSSAF — charges sociales des directeurs',
        type: 'URSSAF',
        montant: chargesDirecteurs,
      })
    }
  }

  // Obligations de seuils (A11/A16) — dès l'acte II au régime réel : contributions mensuelles
  // en % de masse (formation, taxe d'apprentissage), OETH en décembre, index égalité en mars,
  // honoraires du CAC en juin. Le régime micro les élude (la CFP micro vit dans le micro-social).
  if (acte >= 2 && e.entreprise.regimeImposition !== 'IR_MICRO' && masseMensuelle > 0) {
    if (!guichetActif) {
      for (const obligation of obligationsPourEffectif(effectifArrondi)) {
        if (obligation.type !== 'COUT_MENSUEL_PCT_MASSE' || typeof obligation.valeur !== 'number') continue
        const montant = obligation.valeur * masseMensuelle
        if (montant > 0) {
          echeances.push({ jour: JOUR_CHARGES_SOCIALES, libelle: obligation.libelle, type: 'URSSAF', montant })
        }
      }
    }
    // OETH — contribution annuelle en décembre si le quota n'est pas atteint ; le nombre de
    // bénéficiaires déjà employés est tiré seedé dans [0, 2 %] de l'effectif (design).
    if (e.meta.moisCalendaire === MOIS_CONTRIBUTION_OETH) {
      const beneficiaires = Math.floor(
        rngTour.fork('oeth').range(0, OETH_PART_BENEFICIAIRES_MAX) * effectifCourant,
      )
      const contributionOETH = calculContributionOETH({
        effectif: effectifArrondi,
        beneficiairesEmployes: beneficiaires,
        smicHoraire: LEGAL_FR_2026.salaries.smic.horaire,
      })
      if (contributionOETH > 0) {
        echeances.push({
          jour: JOUR_JALON_ANNUEL,
          libelle: 'Contribution OETH — quota de travailleurs handicapés non atteint',
          type: 'URSSAF',
          montant: contributionOETH,
        })
      }
    }
    // Index égalité professionnelle : score retiré chaque année en mars (60-99 seedé, +5 si la
    // couverture RH de l'organigramme dépasse 0,5, plafonné 100) ; pénalité si score < minimum.
    if (
      e.meta.moisCalendaire === MOIS_PENALITE_INDEX_EGALITE &&
      effectifCourant >= seuilEffectif('s50')
    ) {
      const rngIndex = rngTour.fork('index-egalite')
      const couvertureRH = couvertureDelegation(e.directeurs ?? []).RH
      e.indexEgalite = Math.min(
        100,
        rngIndex.int(INDEX_EGALITE_TIRAGE_MIN, INDEX_EGALITE_TIRAGE_MAX) +
          (couvertureRH > INDEX_EGALITE_SEUIL_COUVERTURE_RH ? INDEX_EGALITE_BONUS_RH : 0),
      )
      const penalite = penaliteIndexEgalite({
        score: e.indexEgalite,
        // APPROX — masse annuelle annualisée depuis la masse du mois (l'exercice n'est pas clos en mars).
        masseSalarialeAnnuelle: masseMensuelle * MOIS_PAR_AN,
      })
      if (penalite > 0) {
        echeances.push({
          jour: JOUR_PENALITE_INDEX,
          libelle: `Pénalité index de l'égalité professionnelle (score ${e.indexEgalite})`,
          type: 'PENALITE',
          montant: penalite,
        })
        alertes.push(
          `Index de l'égalité professionnelle publié : ${e.indexEgalite} points — sous le ` +
            `minimum, la pénalité tombe.`,
        )
      }
    }
    // Commissaire aux comptes : honoraires annuels en juin si 2 des 3 critères sont atteints.
    if (e.meta.moisCalendaire === MOIS_HONORAIRES_CAC) {
      // APPROX — total de bilan approché : trésorerie positive + stocks + créances clients TTC.
      const creancesClients = e.factures
        .filter((f) => !f.payee)
        .reduce((somme, f) => somme + f.montantHT * (1 + f.tauxTVA), 0)
      const totalBilan = Math.max(0, e.treso) + e.entreprise.stocksValeur + creancesClients
      const cac = cacObligatoire({
        totalBilan,
        ca: Math.max(e.compteurs.caN1, e.compteurs.caFactureAnnee),
        effectif: effectifArrondi,
      })
      if (cac.obligatoire) {
        echeances.push({
          jour: JOUR_JALON_ANNUEL,
          libelle: LIBELLE_HONORAIRES_CAC,
          type: 'CHARGES_FIXES',
          montant: cac.honorairesEstimes,
        })
      }
    }
  }

  // Participation de l'exercice clos : décaissée en avril avec son forfait social.
  // APPROX — la participation versée n'est pas retraitée du résultat fiscal approché.
  const participationDue = e.participationDueN1 ?? 0
  if (e.meta.moisCalendaire === MOIS_VERSEMENT_PARTICIPATION && participationDue > 0) {
    echeances.push({
      jour: JOUR_JALON_ANNUEL,
      libelle: LIBELLE_PARTICIPATION,
      type: 'AUTRE',
      montant: participationDue,
    })
    const forfait =
      participationDue * tauxForfaitSocial({ dispositif: 'PARTICIPATION', effectif: effectifArrondi })
    if (forfait > 0) {
      echeances.push({
        jour: JOUR_JALON_ANNUEL,
        libelle: 'Forfait social sur la participation',
        type: 'URSSAF',
        montant: forfait,
      })
    }
  }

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
  // Pendant l'observation d'une procédure collective, l'encours gelé reste dû tel quel.
  e.compteurs.penalitesEnAttente = [...penalitesGelees, ...penalitesSuivantes]

  // P5bis — mandat EC : deux mois consécutifs d'honoraires impayés → le cabinet résilie et
  // le parapheur déclaratif revient au joueur (§5.3).
  if (e.guichet?.mandatEC?.actif === true) {
    const honorairesImpayes = paiement.impayees.some((i) => i.libelle === LIBELLE_HONORAIRES_EC)
    const mandat = e.guichet.mandatEC
    mandat.moisHonorairesImpayes = honorairesImpayes ? mandat.moisHonorairesImpayes + 1 : 0
    if (mandat.moisHonorairesImpayes >= GUICHET_DESIGN.moisHonorairesImpayesAvantResiliation) {
      delete e.guichet.mandatEC
      alertes.push(
        `Votre expert-comptable résilie son mandat pour honoraires impayés : « Nous tenons ` +
          `les comptes, pas la charité. » Le parapheur déclaratif vous revient.`,
      )
    }
  }

  // Participation versée → climat social +5 (design, spec P4). Impayée : la dette vit
  // désormais dans la mécanique des pénalités reportées — pas de bonus de climat.
  if (e.meta.moisCalendaire === MOIS_VERSEMENT_PARTICIPATION && participationDue > 0) {
    if (paiement.payees.some((p) => p.libelle === LIBELLE_PARTICIPATION)) {
      e.climatSocial = clamp(
        (e.climatSocial ?? CLIMAT_SOCIAL_DEFAUT) + CLIMAT_BONUS_PARTICIPATION,
        0,
        100,
      )
      alertes.push('Participation aux résultats versée aux salariés — le climat social s\'améliore.')
    }
    e.participationDueN1 = 0
  }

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

  // Dette senior LBO : amortie seulement si la mensualité du mois a été payée (même règle que
  // les prêts) — les intérêts rejoignent le résultat fiscal approché (charge déductible).
  if (e.lboEnCours !== undefined) {
    const mensualiteLBOPayee = paiement.payees.find((p) => p.libelle === LIBELLE_MENSUALITE_LBO)
    if (mensualiteLBOPayee !== undefined) {
      const interetsLBO = e.lboEnCours.detteRestante * (e.lboEnCours.tauxAnnuel / MOIS_PAR_AN)
      const principalLBO = Math.max(0, mensualiteLBOPayee.montant - interetsLBO)
      interetsPrets += interetsLBO
      e.lboEnCours.detteRestante = Math.max(0, e.lboEnCours.detteRestante - principalLBO)
      if (e.lboEnCours.detteRestante <= 0) {
        delete e.lboEnCours
        alertes.push('Dette senior LBO intégralement remboursée : le pool bancaire lève ses sûretés.')
      }
    }
  }

  // ————— 4. ÉVÉNEMENTS —————
  // Pool complet (actes I-III) : le tirage reçoit l'effectif réel (tags effectifMin) et
  // l'acte réel de la partie (une levée fait entrer en acte 3 sous les 50 salariés).
  // P5bis — récidive déclarative (§4.4) : ≥ 3 manquements sur 12 mois glissants, le poids des
  // contrôles URSSAF/fiscal est multiplié tant que la fenêtre reste chargée — l'administration
  // vous a repéré, et les contrôles trouvent alors les irrégularités accumulées.
  // P6 — `filialesEtrangeres` RÉEL (tag filialesEtrangeresRequises des événements acte V) :
  // dérivé du groupe — sans filiale étrangère la valeur (false) égale le défaut du tirage,
  // les runs des actes I-IV restent identiques à l'octet.
  const tires = tirerEvenements({
    etat: e,
    defs: EVENTS_TOUS,
    rng: rngEvenements,
    multPoidsNegatifs: difficulte.multPoidsEvenementsNegatifs,
    effectif: effectifArrondi,
    acte,
    filialesEtrangeres: filialeEtrangerePresente(e),
    ...(recidiveGuichet(e)
      ? {
          multPoidsParId: {
            'ctrl-urssaf': GUICHET_DESIGN.multPoidsControleRecidive,
            'ctrl-fiscal': GUICHET_DESIGN.multPoidsControleRecidive,
          },
        }
      : {}),
  })
  for (const def of tires) {
    evenementsDuMois.push({ id: def.id, titre: def.titre })
    if (!e.evenementsVus.includes(def.id)) e.evenementsVus.push(def.id)
    // Chaque tirage de l'événement de reprise à la barre ouvre UNE fenêtre de reprise,
    // consommée par la décision `reprendreALaBarre` (gué sur le groupe : acte IV seulement).
    if (def.id === ID_EVENEMENT_REPRISE_BARRE && e.groupe !== undefined) {
      ;(e as EtatEvenements).repriseALaBarreDisponible = true
    }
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
      alertes.push(...applique.alertes)
    }
  }

  // ————— 5. CLÔTURE —————
  const compteurs = e.compteurs

  // Bascule d'année AVANT le cumul du mois : au tour de janvier (mois > 1), les cumuls
  // contiennent exactement l'année civile écoulée (janvier → décembre).
  if (e.meta.moisCalendaire === 1 && mois > 1) {
    compteurs.caN1 = compteurs.caFactureAnnee
    compteurs.tvaNetteDueN1 = Math.max(0, compteurs.tvaNetteCumuleeAnnee ?? 0)
    // P5bis — Guichet réel : gel des acomptes échus de l'exercice clos (assiettes des soldes
    // CA12 de mai et 2572 d'avril) ; la fenêtre de majoration R613-10 repart à zéro.
    if (e.guichet !== undefined) {
      e.guichet.acomptesTVAVersesN1 = e.guichet.acomptesTVAVersesAnneeCourante
      e.guichet.acomptesISVersesN1 = e.guichet.acomptesISVersesAnneeCourante
      e.guichet.acomptesTVAVersesAnneeCourante = 0
      e.guichet.acomptesISVersesAnneeCourante = 0
      e.guichet.manquantesMicroAnneeCivile = 0
    }
    // APPROX — IS de l'exercice clos provisionné dans isN1 : il sera décaissé via les quatre
    // acomptes de l'année suivante (pas de ligne « solde IS » distincte en P2).
    // P5 — intégration fiscale : si l'option couvre l'exercice CLOS, l'IS du groupe se calcule
    // sur le résultat d'ensemble du périmètre intégré (mère seule redevable, déficits imputés) ;
    // les filiales intégrées ne paient pas d'IS individuel — pas de double comptage.
    const anneeExerciceClos = e.meta.annee - 1
    const filialesGroupe = e.groupe?.filiales ?? []
    // P5 — contrôle des management fees (tirage annuel seedé, fork nommé `a4-fees-controle`,
    // contre le dernier risque évalué par `managementFees`) : en cas de redressement, la
    // fraction des fees excédant le prix de marché toléré est réintégrée au résultat fiscal
    // de l'exercice CLOS de la filiale (acte anormal de gestion — la charge cesse d'être
    // déductible, le produit reste imposé chez la mère : double imposition, c'est la sanction),
    // et la majoration pour manquement délibéré, assise sur le rappel d'IS, est décaissée sur
    // la trésorerie de la filiale (même convention comptant que son IS individuel).
    if (e.groupe !== undefined && (e.groupe.risqueRedressementFees ?? 0) > 0) {
      const rngFeesControle = rngTour.fork('a4-fees-controle')
      if (rngFeesControle.next() < (e.groupe.risqueRedressementFees ?? 0)) {
        for (const filiale of filialesGroupe) {
          // P6 — filiale ÉTRANGÈRE exclue du contrôle domestique de l'acte anormal de gestion :
          // son canal de sanction est le contrôle des prix de transfert (assiette cumulée par
          // pays, rappel à l'IS local + majoration A9). Sans ce filtre, la fraction des fees
          // au-delà du prix de marché serait redressée deux à trois fois (rappel à l'IS
          // FRANÇAIS + IS local sur le résultat gonflé + redressement PT). Filtre APRÈS le
          // tirage : le fork a4-fees-controle reste consommé une fois par bascule (R6).
          if ((filiale.pays ?? PAYS_DOMESTIQUE) !== PAYS_DOMESTIQUE) continue
          // APPROX — fees et prix de marché annualisés depuis le forfait mensuel courant
          // (les variations de forfait en cours d'exercice ne sont pas reconstituées).
          const feesAnnuels = filiale.managementFeesMensuels * MOIS_PAR_AN
          const plafondMarcheAnnuel =
            filiale.ca * MOIS_PAR_AN * FEES_PRIX_MARCHE_PCT_CA * FEES_RATIO_PRIX_MARCHE_MAX
          const excedentFees = Math.max(0, feesAnnuels - plafondMarcheAnnuel)
          if (excedentFees <= 0) continue
          const resultatAvantRedressement = filiale.resultatFiscalAnnee ?? 0
          filiale.resultatFiscalAnnee = resultatAvantRedressement + excedentFees
          // APPROX — rappel d'IS approché au régime individuel de la filiale (taux plein),
          // même sous intégration (où le rappel réel transite par le résultat d'ensemble) ;
          // intérêts de retard non modélisés — voir LIMITES.md.
          const rappelIS =
            calcIS({ benefice: Math.max(0, filiale.resultatFiscalAnnee), pmeEligible: false })
              .impot -
            calcIS({ benefice: Math.max(0, resultatAvantRedressement), pmeEligible: false }).impot
          const majorationFees = rappelIS * LEGAL_FR_2026.controles.majorations.manquementDelibere
          if (majorationFees > 0) filiale.treso -= majorationFees
          alertes.push(
            `Contrôle fiscal des conventions intragroupes — ${filiale.nom} : management fees ` +
              `hors de proportion avec le prix de marché, ${Math.round(excedentFees)} € réintégrés ` +
              `au résultat de l'exercice clos (rappel d'IS ${Math.round(rappelIS)} €, majoration ` +
              `de ${Math.round(majorationFees)} € pour manquement délibéré).`,
          )
        }
      }
    }
    const filialesIntegrees = integrationCouvreExercice(e.groupe, anneeExerciceClos)
      ? filialesGroupe.filter(
          (f) =>
            eligibleIntegration({ detentionPct: f.detentionPct }) &&
            (f.pays ?? PAYS_DOMESTIQUE) === PAYS_DOMESTIQUE,
        )
      : []
    if (filialesIntegrees.length > 0) {
      const ensemble = resultatEnsemble({
        resultats: [
          { societeId: ID_MERE_CONSOLIDATION, resultatFiscal: compteurs.resultatCumuleAnnee },
          ...filialesIntegrees.map((f) => ({
            societeId: f.id,
            resultatFiscal: f.resultatFiscalAnnee ?? 0,
          })),
        ],
        // APPROX — même convention que l'IS individuel de la mère (P2) : éligibilité PME supposée.
        pmeEligible: true,
      })
      compteurs.isN1 = ensemble.isGroupe
      alertes.push(
        `Intégration fiscale — exercice ${anneeExerciceClos} : IS d'ensemble de ` +
          `${Math.round(ensemble.isGroupe)} € (` +
          (ensemble.deficitsImputes > 0
            ? `${Math.round(ensemble.deficitsImputes)} € de déficits imputés sur les bénéfices du groupe`
            : `aucun déficit à imputer`) +
          `), la mère seule redevable.`,
      )
    } else {
      compteurs.isN1 = calcIS({
        benefice: Math.max(0, compteurs.resultatCumuleAnnee),
        pmeEligible: true,
      }).impot
    }
    // P6 — crédits d'impôt conventionnels de l'exercice (retenues à la source sur les
    // dividendes remontés, déjà plafonnés au butoir revenu par revenu) : imputés sur l'IS de
    // la mère, plancher 0, sans report (l'excédent est perdu — withholding.ts).
    if ((e.creditsImpotConventionnels ?? 0) > 0) {
      const imputables = Math.min(compteurs.isN1, e.creditsImpotConventionnels ?? 0)
      compteurs.isN1 -= imputables
      alertes.push(
        `Crédits d'impôt conventionnels imputés sur l'IS de l'exercice clos : ` +
          `${Math.round(imputables)} € (retenues à la source des filiales étrangères).`,
      )
      delete e.creditsImpotConventionnels
    }
    // IS individuel des filiales hors périmètre intégré : payé sur la trésorerie de la filiale
    // (agrégat de groupe — aucun flux chez la mère, donc aucune ligne au rapport).
    // APPROX — décaissé comptant à la bascule (pas d'acomptes) ; les filiales détenues par la
    // holding ne bénéficient pas du taux réduit PME (capital détenu par une personne morale).
    // P6 — filiale ÉTRANGÈRE : IS LOCAL au taux du pays (COUNTRIES_2026) — taux RÉDUIT quand
    // le pays en offre un (DESIGN : la filiale optimise localement, c'est précisément le TEI
    // que le Pilier 2 vient rattraper) ; profits et impôts couverts collectés par juridiction.
    const idsIntegrees = new Set(filialesIntegrees.map((f) => f.id))
    const entitesPilier2: TopUpGroupeInput['entites'] = []
    for (const filiale of filialesGroupe) {
      const resultatFiliale = filiale.resultatFiscalAnnee ?? 0
      const paysFiliale = filiale.pays ?? PAYS_DOMESTIQUE
      let impotFiliale = 0
      if (!idsIntegrees.has(filiale.id) && resultatFiliale > 0) {
        if (paysFiliale === PAYS_DOMESTIQUE) {
          impotFiliale = calcIS({ benefice: resultatFiliale, pmeEligible: false }).impot
        } else {
          const barremePays = COUNTRIES_2026[paysFiliale].is
          impotFiliale = resultatFiliale * (barremePays.reduit ?? barremePays.standard)
        }
        filiale.treso -= impotFiliale
      }
      entitesPilier2.push({
        pays: paysFiliale,
        profitAvantImpot: resultatFiliale,
        // Les filiales intégrées paient via l'IS d'ensemble de la mère (juridiction FR agrégée).
        impotsCouverts: impotFiliale,
      })
      filiale.resultatFiscalAnnee = 0
    }
    // ————— PILIER 2 (P6) : imposition minimale mondiale à la bascule d'année —————
    // Groupe au seuil de CA consolidé (INTL_2026.pilier2) : top-up par juridiction sur les
    // TEI issus des données pays — décaissé au tour suivant en échéance fiscale. Le flag
    // CONTROLE_PILIER2 (événement) force la vérification MÊME sous le seuil : contrôle blanc
    // si le groupe n'est pas assujetti. QDMTT / IIR / UTPR non modélisés (LIMITES.md).
    if (e.groupe !== undefined) {
      const flagPilier2 = (e as EtatEvenements).controlePilier2 === true
      // APPROX — CA consolidé annuel : jalon approché (caN1 de la mère + CA des filiales
      // annualisé), mêmes conventions que l'acte (sim/acte.ts) — pas la consolidation exacte.
      const caConsolideAnnuel = caAnnuelConsolideApproche(e)
      if (flagPilier2 || assujettiPilier2(caConsolideAnnuel)) {
        if (flagPilier2) delete (e as EtatEvenements).controlePilier2
        const verdictPilier2 = topUpGroupe({
          caConsolideAnnuel,
          entites: [
            {
              pays: PAYS_DOMESTIQUE,
              profitAvantImpot: compteurs.resultatCumuleAnnee,
              impotsCouverts: compteurs.isN1,
            },
            ...entitesPilier2,
          ],
        })
        if (!verdictPilier2.assujetti) {
          alertes.push(
            `Contrôle Pilier 2 : chiffre d'affaires consolidé sous le seuil de ` +
              `${Math.round(INTL_2026.pilier2.seuilCAConsolide)} € — le groupe est hors du champ ` +
              `de l'imposition minimale mondiale, contrôle classé sans suite.`,
          )
        } else if (verdictPilier2.topUpTotal > 0) {
          e.topUpPilier2Du = verdictPilier2.topUpTotal
          const detail = verdictPilier2.parJuridiction
            .filter((j) => j.resultat.topUp > 0)
            .map(
              (j) =>
                `${COUNTRIES_2026[j.pays].nom} (TEI ${(j.resultat.tei * 100).toFixed(1)} %) : ` +
                `${Math.round(j.resultat.topUp)} €`,
            )
            .join(' · ')
          alertes.push(
            `PILIER 2 — impôt complémentaire dû sur l'exercice clos : ` +
              `${Math.round(verdictPilier2.topUpTotal)} € (${detail}) — exigible au prochain tour.`,
          )
        } else if (flagPilier2) {
          alertes.push(
            `Contrôle Pilier 2 : aucun taux effectif d'imposition sous le minimum de ` +
              `${(INTL_2026.pilier2.teiMinimum * 100).toFixed(0)} % — aucun impôt complémentaire dû.`,
          )
        }
      }
    }
    // Option d'intégration expirée (5 exercices, non tacite) : retour au droit commun,
    // le joueur doit la renouveler explicitement.
    if (
      e.groupe?.integrationFiscaleActive === true &&
      !integrationCouvreExercice(e.groupe, e.meta.annee)
    ) {
      e.groupe.integrationFiscaleActive = false
      delete e.groupe.anneeOptionIF
      alertes.push(
        `L'option pour l'intégration fiscale arrive à son terme (5 exercices) : retour au ` +
          `régime mère-fille de droit commun — renouvelez l'option si vous souhaitez la conserver.`,
      )
    }
    // P4 — participation obligatoire dès 50 salariés (GROWTH_2026.seuils.s50) : réserve
    // spéciale calculée sur l'exercice clos, décaissée en avril avec le forfait social.
    // APPROX — B = résultat fiscal approché positif (avant IS) ; VA = CA facturé − coûts
    // variables cumulés ; S = masse salariale brute cumulée (pools et directeurs compris).
    if (effectifCourant >= seuilEffectif('s50')) {
      const { rsp } = calculParticipation({
        beneficeNetFiscal: Math.max(0, compteurs.resultatCumuleAnnee),
        capitauxPropres: compteurs.capitauxPropres ?? e.entreprise.capitalSocial,
        salaires: compteurs.masseSalarialeAnnee ?? 0,
        valeurAjoutee: compteurs.caFactureAnnee - (compteurs.coutsVariablesAnnee ?? 0),
      })
      if (rsp > 0) {
        e.participationDueN1 = rsp
        alertes.push(
          `Réserve spéciale de participation constituée sur l'exercice clos : ` +
            `${Math.round(rsp)} € à verser aux salariés en avril.`,
        )
      }
    }
    // P4 — capitaux propres approchés : le résultat de l'exercice clos s'accumule (non
    // distribué), plancher 0. APPROX — dividendes et pertes reportables non modélisés ici.
    compteurs.capitauxPropres = Math.max(
      0,
      (compteurs.capitauxPropres ?? e.entreprise.capitalSocial) + compteurs.resultatCumuleAnnee,
    )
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
    compteurs.masseSalarialeAnnee = 0
    compteurs.coutsVariablesAnnee = 0
    // P6 — CBAM : le cumul de tonnes importées et le coût réglé repartent avec l'année civile
    // (gué sur la présence des champs : les runs hors acte V n'en posent jamais).
    if (e.cbamTonnesAnnee !== undefined) e.cbamTonnesAnnee = 0
    if (e.cbamCoutRegleAnnee !== undefined) e.cbamCoutRegleAnnee = 0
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
  compteurs.brutsVersesMoisPrecedent = masseMensuelle
  compteurs.masseSalarialeAnnee = (compteurs.masseSalarialeAnnee ?? 0) + masseMensuelle
  compteurs.coutsVariablesAnnee = (compteurs.coutsVariablesAnnee ?? 0) + coutVariable

  // APPROX — résultat fiscal approché : CA facturé − coûts variables − marketing − charges
  // d'exploitation DUES (même impayées) − intérêts d'emprunt + produits de groupe imposables
  // (management fees encaissés, QPFC des dividendes remontés — cumulés APRÈS la bascule
  // d'année : les produits de janvier n'entrent pas dans l'exercice qui se ferme).
  // Les flux exceptionnels d'événements ne sont pas retraités.
  const chargesDues = echeances
    .filter((echeance) => TYPES_CHARGES_RESULTAT.includes(echeance.type))
    .reduce((somme, echeance) => somme + echeance.montant, 0)
  compteurs.resultatCumuleAnnee +=
    caFacture -
    coutVariable -
    e.entreprise.budgetMarketing -
    chargesDues -
    interetsPrets +
    produitsGroupeImposablesMois

  // APPROX — résultat fiscal approché des filiales : Σ (EBITDA tiré − fees versés) sur
  // l'année civile, cumulé APRÈS la bascule d'année comme les produits de groupe de la mère —
  // l'exercice fiscal d'une filiale couvre janvier → décembre, sans décalage : sous
  // intégration, la charge de fees de janvier et son produit miroir chez la mère tombent
  // dans le MÊME exercice (neutralité de l'ensemble). Une filiale acquise ce tour n'a pas
  // de flux (elle n'est pas dans fluxFiliales) : ses agrégats démarrent au tour suivant.
  if (e.groupe !== undefined) {
    for (const filiale of e.groupe.filiales) {
      const flux = fluxFiliales.get(filiale.id)
      if (flux === undefined) continue
      filiale.resultatFiscalAnnee =
        (filiale.resultatFiscalAnnee ?? 0) + flux.ebitdaMensuel - flux.fees
    }
  }

  // P5bis — l'ACRE couvrait-elle le mois qui se clôt ? Capturé AVANT le décrément : les taux
  // du pli micro généré à cette clôture sont FIGÉS sur la période déclarée (pas la date de
  // signature) — mensuel et trimestriel restent équivalents au centime près.
  const acreCouvraitLeMois = e.entreprise.acreMoisRestants > 0
  if (e.entreprise.acreMoisRestants > 0) e.entreprise.acreMoisRestants -= 1
  // Charge managériale : 0,5 pt/salarié sans délégation (formule P2 inchangée — effectifTotal
  // vaut salaries.length hors acte III) ; 0,15 pt/ETP + 3 pts par override avec délégation.
  e.fondateur.energie = clamp(
    e.fondateur.energie +
      ENERGIE_RECUP_MENSUELLE -
      coutEnergieMensuel({
        effectifOuETP: effectifTotal(e),
        delegationActive: delegationEffective,
        nbDecisionsManuellesOverride: nbOverrides,
      }),
    0,
    100,
  )

  // Vivier de directeurs : régénéré chaque mois (seedé, R6) tant qu'un poste est vacant en
  // acte III+ — les candidats non recrutés ce mois-ci ne reviennent pas.
  if (acteCourant(e) >= 3) {
    const postesOccupes = new Set((e.directeurs ?? []).map((d) => d.poste))
    const postesVacants = POSTES_DIRECTEURS.filter((poste) => !postesOccupes.has(poste))
    if (postesVacants.length > 0) {
      const rngCandidats = rngTour.fork('candidats-directeurs')
      e.candidatsDirecteursDuMois = postesVacants.flatMap((poste) =>
        candidatsDirecteurs({
          poste,
          rng: rngCandidats,
          smicMensuel: LEGAL_FR_2026.salaries.smic.mensuelBrut,
        }),
      )
    } else {
      e.candidatsDirecteursDuMois = []
    }
  } else if (e.candidatsDirecteursDuMois !== undefined) {
    delete e.candidatsDirecteursDuMois
  }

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

  // ————— GUICHET RÉEL (P5bis) : escalade de clôture (§4) + génération des plis du tour suivant —————
  let rapportGuichet: RapportMensuel['guichet']
  let avisCfeIgnore = false
  let premiereTaxationOffice = false
  if (e.guichet !== undefined) {
    const g = e.guichet
    // Changement de périodicité demandé en décembre : appliqué à la clôture — les plis générés
    // ci-dessous (ceux de janvier) suivent la nouvelle périodicité (effet au 1er janvier).
    if (e.meta.moisCalendaire === 12 && g.changementPeriodicite !== undefined) {
      g.periodiciteUrssaf = g.changementPeriodicite
      delete g.changementPeriodicite
    }
    const escalade = escaladerGuichet({
      e,
      effectifArrondi,
      legaliteImpaye: PENALITE_LEGALITE_IMPAYE,
    })
    e.compteurs.penalitesEnAttente.push(...escalade.penalites)
    if (escalade.echeancesFutur.length > 0) {
      g.echeancesEnAttente = [...(g.echeancesEnAttente ?? []), ...escalade.echeancesFutur]
    }
    if (escalade.deltaLegalite !== 0) {
      e.scoreLegalite = clamp(e.scoreLegalite + escalade.deltaLegalite, 0, 100)
    }
    alertes.push(...escalade.alertes)
    avisCfeIgnore = escalade.avisCfeIgnore
    premiereTaxationOffice = escalade.premiereTaxationOffice
    // Génération des plis du tour suivant depuis les compteurs ARRÊTÉS — 100 % déterministe,
    // SANS RNG (R6) ; seuls les plis pièges CAUCHEMAR consomment le fork nommé 'guichet-pieges'.
    const generation = genererDeclarationsGuichet({
      e,
      cible: 'TOUR_SUIVANT',
      caEncaisseMoisTour: caEncaisseMoisHT,
      chargesDSN: chargesDSNArretees(e),
      acreCouvraitLeMois,
    })
    alertes.push(...generation.alertes)
    if (e.meta.difficulte === 'CAUCHEMAR') {
      genererPliPiegeCauchemar({ e, rng: rngTour.fork('guichet-pieges') })
    }
    actualiserCompteursGuichet(e, escalade.nbNouvellesManquantes)
    rapportGuichet = {
      signees: resultatSignatures.signees,
      manquantes: escalade.manquantes,
      taxeesOffice: escalade.taxeesOffice,
      noteEC:
        sourceAuto !== null
          ? redigerNoteEC({ source: sourceAuto, plisSignes: resultatSignatures.plisSignes, etat: e })
          : null,
    }
  }

  // Impayés fiscaux et sociaux consécutifs (URSSAF/TVA/IS/CFE) : au seuil SIM_DESIGN, les
  // créanciers publics assignent en redressement judiciaire — même trésorerie au-dessus du
  // découvert. Un seul mois où tout est payé remet le compteur à zéro.
  // P5bis : un avis de CFE ignoré au guichet est un IMPAYÉ du mois (leçon n° 1, §2.2).
  const impayeFiscalCeMois =
    paiement.impayees.some((impayee) => TYPES_FISCAUX_ASSIGNATION.includes(impayee.type)) ||
    avisCfeIgnore
  compteurs.moisImpayesFiscauxConsecutifs = impayeFiscalCeMois
    ? (compteurs.moisImpayesFiscauxConsecutifs ?? 0) + 1
    : 0

  // PROCÉDURE COLLECTIVE (acte IV) : la période d'observation s'écoule ; à son terme, le
  // tribunal juge (resoudreRedressement — issue déterministe sur l'EBITDA consolidé et le
  // passif gelé). Pendant l'observation, la liquidation automatique est suspendue (plus bas).
  if (e.procedure !== undefined && e.gameOver === null) {
    e.procedure.moisRestants -= 1
    if (e.procedure.moisRestants <= 0) {
      const detteGelee = compteurs.penalitesEnAttente.reduce((somme, l) => somme + l.montant, 0)
      const jugement = resoudreRedressement({
        // Design — le tribunal apprécie la capacité de remboursement du GROUPE (acte IV).
        ebitdaMoyenMensuel: ebitdaAnnuelConsolide(e, moisCouvertsCaAnnee(e, 'CLOTURE')) / MOIS_PAR_AN,
        detteTotale: detteGelee,
        periodeObservationMois: e.procedure.observationMoisTotal,
      })
      delete e.procedure
      if (jugement.issue === 'LIQUIDATION') {
        e.gameOver = 'LIQUIDATION_JUDICIAIRE'
        alertes.push(
          `Jugement du tribunal : conversion du redressement en LIQUIDATION JUDICIAIRE — ` +
            `l'activité ne dégage pas de quoi continuer ni de quoi céder en état de marche.`,
        )
      } else if (jugement.issue === 'PLAN_CONTINUATION') {
        // APPROX — le désendettement fictif de l'observation (resoudreRedressement) ne joue
        // que sur la DÉCISION : le plan apure l'encours gelé RÉEL, en mensualités constantes.
        const dureePlanAnnees = jugement.dureeplanAnnees ?? 1
        const moisPlan = dureePlanAnnees * MOIS_PAR_AN
        if (detteGelee > 0) {
          e.planApurement = { mensualite: detteGelee / moisPlan, moisRestants: moisPlan }
        }
        compteurs.penalitesEnAttente = []
        e.cessation = { active: false, moisDebut: null }
        alertes.push(
          `Jugement du tribunal : PLAN DE CONTINUATION homologué sur ${dureePlanAnnees} an` +
            (dureePlanAnnees > 1 ? 's' : '') +
            ` — le passif gelé (${Math.round(detteGelee)} €) sera apuré par échéances mensuelles.`,
        )
      } else {
        // CESSION : le cessionnaire ne reprend que la dette soutenable, le solde est abandonné.
        const abandonPct = clamp(jugement.abandonCreancesPct ?? 0, 0, 1)
        compteurs.penalitesEnAttente = compteurs.penalitesEnAttente
          .map((l) => ({ libelle: l.libelle, montant: l.montant * (1 - abandonPct) }))
          .filter((l) => l.montant > 0)
        e.cessation = { active: false, moisDebut: null }
        alertes.push(
          `Jugement du tribunal : CESSION de l'entreprise — ${Math.round(abandonPct * 100)} % ` +
            `du passif gelé est abandonné par les créanciers, le solde redevient exigible.`,
        )
      }
    }
  }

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
    (sousLEau || passifEcrasant) &&
    // P5 — un redressement judiciaire ouvert suspend la liquidation automatique : le tribunal
    // a la main, l'issue viendra du jugement de fin d'observation (actes I-III inchangés).
    e.procedure === undefined
  ) {
    e.gameOver = 'LIQUIDATION_JUDICIAIRE'
    alertes.push('Liquidation judiciaire prononcée : impossible de faire face au passif exigible.')
  }
  // Acte IV — tant que la cessation dure sans procédure ouverte, le greffe rappelle au
  // dirigeant que le dépôt de bilan (redressement judiciaire) lui est ouvert.
  if (e.gameOver === null && e.cessation.active && e.procedure === undefined && acte >= 4) {
    alertes.push(
      `Le tribunal de commerce vous attend : en cessation des paiements, vous pouvez déposer ` +
        `le bilan et demander l'ouverture d'un redressement judiciaire — les dettes antérieures ` +
        `seraient gelées pendant la période d'observation.`,
    )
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

  // ————— ACTE V (P6) : contrôle des prix de transfert —————
  // Deux portes d'entrée : le flag événementiel CONTROLE_PRIX_TRANSFERT (consommé à la clôture
  // du tour — le vérificateur ne prévient pas) et le tirage ANNUEL seedé a5-pt à la bascule,
  // quand l'obligation documentaire est due (INTL_2026.prixTransfert) et qu'un écart s'est
  // accumulé. Redressement multi-pays : l'assiette cumulée de chaque juridiction est rappelée
  // à l'IS local (taux standard du pays — c'est la juridiction de la filiale qui réintègre le
  // flux hors de prix), majorée au barème « manquement délibéré » (A9) ; la mère décaisse
  // (convention groupe des squelettes). L'assiette est purgée après contrôle.
  if (e.gameOver === null) {
    const extPT = e as EtatEvenements
    const controlePTForce = extPT.controlePrixTransfert === true
    const assiettesPT = e.assiettePrixTransfert
    const assietteTotale = Object.values(assiettesPT ?? {}).reduce(
      (somme: number, montant) => somme + (montant ?? 0),
      0,
    )
    const basculeDAnnee = e.meta.moisCalendaire === 1 && mois > 1
    const controlePTTire =
      !controlePTForce &&
      basculeDAnnee &&
      assietteTotale > 0 &&
      documentationPrixTransfertRequise(caAnnuelConsolideApproche(e)) &&
      rngTour.fork('a5-pt').next() < PT_PROBA_CONTROLE_ANNUELLE
    if (controlePTForce || controlePTTire) {
      if (controlePTForce) delete extPT.controlePrixTransfert
      if (assietteTotale <= 0 || assiettesPT === undefined) {
        alertes.push(
          `Contrôle des prix de transfert : la politique intragroupe reste dans les bornes de ` +
            `pleine concurrence, flux par flux — contrôle classé sans suite.`,
        )
      } else {
        for (const paysControle of Object.keys(COUNTRIES_2026) as CodePays[]) {
          const assiette = assiettesPT[paysControle] ?? 0
          if (assiette <= 0) continue
          const rappelIS = assiette * COUNTRIES_2026[paysControle].is.standard
          const majorationPT =
            rappelIS * LEGAL_FR_2026.controles.majorations.manquementDelibere
          const totalDu = rappelIS + majorationPT
          e.treso -= totalDu
          decaissements.push({
            libelle: `Redressement prix de transfert — ${COUNTRIES_2026[paysControle].nom}`,
            montant: totalDu,
          })
          alertes.push(
            `Prix de transfert — ${COUNTRIES_2026[paysControle].nom} : ` +
              `${Math.round(assiette)} € de flux hors des bornes de pleine concurrence réintégrés — ` +
              `rappel d'impôt ${Math.round(rappelIS)} €, majoration pour manquement délibéré ` +
              `${Math.round(majorationPT)} €.`,
          )
        }
        delete e.assiettePrixTransfert
      }
    }
  }

  // COVENANT LBO (acte IV) : dette nette consolidée / EBITDA consolidé annuel glissant, testé
  // à chaque clôture tant que la dette senior court — l'événement BRIS_COVENANT_TEST le force
  // aussi (flag consommé ici, avec un retour même quand le ratio est dans les clous).
  const covenantForce = (e as EtatEvenements).covenantTestForce === true
  if (covenantForce) delete (e as EtatEvenements).covenantTestForce
  if (e.lboEnCours !== undefined && e.gameOver === null) {
    const filialesCovenant = e.groupe?.filiales ?? []
    const detteNette =
      detteFinanciereMere(e) +
      filialesCovenant.reduce((somme, f) => somme + f.detteFinanciere, 0) -
      (e.treso + filialesCovenant.reduce((somme, f) => somme + f.treso, 0))
    const covenant = verifierCovenant({
      detteNette,
      ebitdaAnnuel: ebitdaAnnuelConsolide(e, moisCouvertsCaAnnee(e, 'CLOTURE')),
    })
    if (covenant.respecte) {
      e.lboEnCours.brisConsecutifs = 0
      if (covenantForce) {
        alertes.push(
          `Test de covenant contradictoire : dette nette / EBITDA à ${covenant.ratio.toFixed(2)} — ` +
            `dans les clous (seuil ${covenant.seuil}), le pool bancaire se rassoit.`,
        )
      }
    } else if (decisions.demanderWaiver === true) {
      // Waiver négocié : coût en fraction de la dette restante, croissant avec la gravité du
      // dépassement (brisDeCovenant) — décaissé comptant, le compteur de bris repart à zéro.
      const optionsBris = brisDeCovenant({ ratio: covenant.ratio, seuil: covenant.seuil })
      const optionWaiver = optionsBris.options.find(
        (option): option is { type: 'WAIVER'; coutPct: number } => option.type === 'WAIVER',
      )
      const coutWaiver = (optionWaiver?.coutPct ?? 0) * e.lboEnCours.detteRestante
      if (coutWaiver > 0) {
        e.treso -= coutWaiver
        decaissements.push({ libelle: 'Waiver de covenant — pool bancaire', montant: coutWaiver })
      }
      e.lboEnCours.waiversUtilises += 1
      e.lboEnCours.brisConsecutifs = 0
      alertes.push(
        `Waiver obtenu : le pool bancaire renonce à l'exigibilité anticipée contre ` +
          `${Math.round(coutWaiver)} € de commission — le compteur de bris repart à zéro.`,
      )
    } else {
      const bris = (e.lboEnCours.brisConsecutifs ?? 0) + 1
      e.lboEnCours.brisConsecutifs = bris
      if (bris >= BRIS_CONSECUTIFS_PERTE_CONTROLE) {
        e.gameOver = 'PERTE_CONTROLE_FONDS'
        alertes.push(
          `${BRIS_CONSECUTIFS_PERTE_CONTROLE}e bris de covenant consécutif sans waiver : le pool ` +
            `bancaire prononce l'exigibilité anticipée et exerce ses sûretés — le fonds prend ` +
            `le contrôle du groupe.`,
        )
      } else {
        alertes.push(
          `BRIS DE COVENANT : dette nette / EBITDA à ` +
            `${Number.isFinite(covenant.ratio) ? covenant.ratio.toFixed(2) : '∞'} pour un seuil ` +
            `de ${covenant.seuil} — négociez un waiver au prochain tour, sans quoi le fonds ` +
            `prendra le contrôle au prochain bris.`,
        )
      }
    }
  }

  // ————— ACTE V (P6) : OPA HOSTILE (boss) —————
  // Le flag OPA_HOSTILE_LANCEE (événement) ouvre l'offre si un gisement existe : le FLOTTANT
  // quand la société est cotée, les parts des FONDS sinon (ils vendent au plus offrant).
  // Chaque mois, l'initiateur rafle une fraction seedée du gisement restant (fork a5-opa) ;
  // au seuil de contrôle (GROWTH_2026.opa.seuilControle), il prend le groupe — game over.
  // Défenses bornées : rachat d'actions au prix d'offre (si trésorerie) — titres relués au
  // fondateur (DESIGN : annulation simplifiée) — ou chevalier blanc (réputation minimale) qui
  // reprend tout le gisement et clôt l'offre. L'ouverture ne rafle pas le mois même (design :
  // le calendrier de l'offre laisse un tour de riposte).
  if (e.gameOver === null) {
    const extOPA = e as EtatEvenements
    if (extOPA.opaHostileEnCours === true) {
      delete extOPA.opaHostileEnCours
      const gisementInitial = partsViseesOPA(e).reduce((somme, p) => somme + p.pct, 0)
      if (e.opaEnCours !== undefined) {
        alertes.push(
          `Nouvelle rumeur d'offre : l'initiateur déjà à l'œuvre confirme « étudier toutes les options » — ` +
            `l'offre en cours suit son calendrier.`,
        )
      } else if (gisementInitial <= 0) {
        alertes.push(
          `L'offre hostile fait long feu : ni flottant ni fonds au capital — aucun titre à ramasser, ` +
            `l'initiateur retire son projet.`,
        )
      } else {
        const [primeMin = 0, primeMax = 0] = GROWTH_2026.opa.primeOffre
        e.opaEnCours = {
          titresAcquisPct: 0,
          primePct: rngTour.fork('a5-opa-prime').range(primeMin, primeMax),
          lanceeAuMois: mois,
        }
        alertes.push(
          `OPA HOSTILE ouverte sur ${(gisementInitial * 100).toFixed(1)} % de votre capital ` +
            `(prime d'offre ${(e.opaEnCours.primePct * 100).toFixed(0)} %) — au-delà de ` +
            `${(GROWTH_2026.opa.seuilControle * 100).toFixed(0)} % acquis, l'initiateur prend le contrôle. ` +
            `Défendez-vous : rachat d'actions ou chevalier blanc.`,
        )
      }
    }
    if (e.opaEnCours !== undefined && e.capTable !== undefined) {
      const opa = e.opaEnCours
      const capTable = e.capTable
      const seuilControle = GROWTH_2026.opa.seuilControle
      /** Transfère `pct` de capital pris proportionnellement au gisement vers la part nommée. */
      const transfererGisement = (pct: number, versNom: string, role: 'FONDATEUR' | 'INVESTISSEUR'): number => {
        const visees = partsViseesOPA(e)
        const gisement = visees.reduce((somme, p) => somme + p.pct, 0)
        const pris = Math.min(pct, gisement)
        if (pris <= 0) return 0
        for (const visee of visees) {
          const part = capTable.parts.find((p) => p.id === visee.id)
          if (part !== undefined && gisement > 0) part.pct -= (visee.pct / gisement) * pris
        }
        const cible = capTable.parts.find((p) => p.nom === versNom)
        if (cible !== undefined) cible.pct += pris
        else {
          capTable.parts.push({ id: `part-${versNom}-${capTable.parts.length}`, nom: versNom, role, pct: pris })
        }
        return pris
      }
      // Défense 1 — chevalier blanc : tout le gisement restant part chez un allié, l'offre échoue.
      if (decisions.chevalierBlanc === true) {
        if (e.entreprise.reputation >= OPA_REPUTATION_CHEVALIER_BLANC) {
          const repris = transfererGisement(Number.POSITIVE_INFINITY, NOM_CHEVALIER_BLANC, 'INVESTISSEUR')
          delete e.opaEnCours
          alertes.push(
            `Chevalier blanc : un allié industriel reprend ${(repris * 100).toFixed(1)} % du capital ` +
              `en bloc — l'initiateur retire son offre. L'OPA hostile est repoussée.`,
          )
        } else {
          alertes.push(
            `Aucun chevalier blanc ne répond : votre réputation (${e.entreprise.reputation.toFixed(1)}/5) ` +
              `ne rassure pas les alliés potentiels — il en faut au moins ${OPA_REPUTATION_CHEVALIER_BLANC}.`,
          )
        }
      }
      // Défense 2 — rachat d'actions : au prix d'offre (valorisation × (1 + prime)), clampé par
      // la trésorerie disponible et le gisement restant.
      if (e.opaEnCours !== undefined && decisions.rachatActionsDefense !== undefined) {
        const budgetRachat = Math.min(
          Math.max(0, decisions.rachatActionsDefense.montant),
          Math.max(0, e.treso),
        )
        const valorisation = valorisationSimple({
          ebitdaAnnuel: ebitdaAnnuelConsolide(e, moisCouvertsCaAnnee(e, 'CLOTURE')),
          multiple: multiplesSectoriels(e.entreprise.archetypeId),
        })
        const prixCapital = valorisation * (1 + opa.primePct)
        if (budgetRachat <= 0 || prixCapital <= 0) {
          alertes.push(
            `Rachat d'actions impossible : ` +
              (budgetRachat <= 0
                ? `trésorerie insuffisante.`
                : `aucune valorisation de référence (EBITDA consolidé nul ou négatif).`),
          )
        } else {
          const pctVise = budgetRachat / prixCapital
          const pctRachete = transfererGisement(pctVise, capTable.parts[0]?.nom ?? e.entreprise.nom, 'FONDATEUR')
          const coutRachat = pctRachete * prixCapital
          if (coutRachat > 0) {
            e.treso -= coutRachat
            decaissements.push({
              libelle: `Rachat d'actions — défense anti-OPA (au prix d'offre)`,
              montant: coutRachat,
            })
            alertes.push(
              `Programme de rachat : ${(pctRachete * 100).toFixed(1)} % du capital repris au marché ` +
                `pour ${Math.round(coutRachat)} € — autant que l'initiateur n'aura pas.`,
            )
          }
        }
      }
      // Rafle mensuelle de l'initiateur (à partir du tour suivant l'ouverture).
      if (e.opaEnCours !== undefined && mois > opa.lanceeAuMois) {
        const gisementRestant = partsViseesOPA(e).reduce((somme, p) => somme + p.pct, 0)
        const rafle = Math.min(
          gisementRestant *
            rngTour.fork('a5-opa').range(OPA_RAFLE_MENSUELLE_MIN, OPA_RAFLE_MENSUELLE_MAX),
          gisementRestant,
        )
        const pris = transfererGisement(rafle, NOM_INITIATEUR_OPA, 'INVESTISSEUR')
        opa.titresAcquisPct += pris
        const resteApres = partsViseesOPA(e).reduce((somme, p) => somme + p.pct, 0)
        if (opa.titresAcquisPct >= seuilControle) {
          e.gameOver = 'PERTE_CONTROLE_OPA'
          alertes.push(
            `L'initiateur franchit ${(seuilControle * 100).toFixed(0)} % du capital ` +
              `(${(opa.titresAcquisPct * 100).toFixed(1)} % acquis) : l'OPA hostile réussit — ` +
              `le concurrent prend le contrôle du groupe et remercie « les équipes en place ».`,
          )
        } else if (opa.titresAcquisPct + resteApres < seuilControle) {
          // Le seuil de contrôle est devenu mathématiquement inatteignable (gisement épuisé
          // ou raboté par les défenses) : l'initiateur retire son offre — l'OPA échoue.
          delete e.opaEnCours
          alertes.push(
            `OPA hostile ÉCHOUÉE : à ${(opa.titresAcquisPct * 100).toFixed(1)} % acquis, le gisement ` +
              `restant ne permet plus d'atteindre le seuil de contrôle — l'initiateur jette ` +
              `l'éponge et garde une ligne au capital en souvenir.`,
          )
        } else if (pris > 0) {
          alertes.push(
            `OPA en cours : l'initiateur détient ${(opa.titresAcquisPct * 100).toFixed(1)} % du capital ` +
              `(seuil de contrôle ${(seuilControle * 100).toFixed(0)} %) — ` +
              `${(resteApres * 100).toFixed(1)} % restent à ramasser.`,
          )
        }
      }
    }
  }

  // PIPELINE M&A spontané (acte IV) : chaque mois, une cible peut se présenter d'elle-même
  // (probabilité de design, plafond de dossiers vivants) ; l'événement CIBLE_MA_SURGIT force
  // la génération du dossier (flag consommé ici). Fork rng dédié, gué sur le groupe : les
  // actes I-III ne consomment rien et leur état reste identique à l'octet.
  if (e.groupe !== undefined && e.gameOver === null) {
    const extensionMA = e as EtatEvenements
    const cibleSignalee = extensionMA.cibleMASignalee === true
    if (cibleSignalee) delete extensionMA.cibleMASignalee
    const cibles = e.ciblesMA ?? []
    if (cibles.length < PIPELINE_MAX_CIBLES) {
      const rngPipeline = rngTour.fork('a4-pipeline')
      if (cibleSignalee || rngPipeline.next() < PIPELINE_PROBA_CIBLE_MENSUELLE) {
        const ebitdaCible = Math.max(
          CIBLE_EBITDA_PLANCHER,
          ebitdaAnnuelApproche(e, moisCouvertsCaAnnee(e, 'CLOTURE')) *
            rngPipeline.range(CIBLE_EBITDA_PCT_JOUEUR_MIN, CIBLE_EBITDA_PCT_JOUEUR_MAX),
        )
        const cible = genererCible({
          rng: rngPipeline,
          archetypeId: e.entreprise.archetypeId,
          ebitdaVendeur: ebitdaCible,
        })
        e.ciblesMA = [...cibles, cible]
        alertes.push(
          `Dossier de cible à l'étude : ${cible.nom} — EBITDA ${Math.round(cible.ebitdaAnnuel)} €/an, ` +
            `prix demandé ${Math.round(cible.prixDemande)} € (une due diligence s'impose).`,
        )
      }
    } else if (cibleSignalee) {
      alertes.push(
        `Votre banquier d'affaires a une cible en vue, mais votre pipeline est déjà plein ` +
          `(${PIPELINE_MAX_CIBLES} dossiers à l'étude) — le dossier repassera.`,
      )
    }
  }

  // GAP ÉVÉNEMENTIELLE (acte IV) : un passif antérieur au closing révélé par un événement
  // (effet GAP_ACTIVEE — `passifRevelePct` cumulé sur l'acquisition) se matérialise à la
  // clôture : la mère fait l'avance du passif (fraction du prix d'acquisition), la garantie
  // d'actif-passif indemnise dans sa fenêtre (plafond du protocole — activerGarantieActifPassif),
  // hors fenêtre c'est une perte sèche ; le flag est consommé (même convention que les
  // squelettes). Gué sur le groupe : les actes I-III ne portent jamais ces champs.
  const extensionGap = e as EtatEvenements
  if (e.groupe !== undefined && extensionGap.acquisitions !== undefined) {
    for (const acquisition of extensionGap.acquisitions) {
      const passifPct = acquisition.passifRevelePct ?? 0
      if (passifPct <= 0) continue
      delete acquisition.passifRevelePct
      const filialeGap = e.groupe.filiales.find((f) => f.id === acquisition.id)
      // Filiale sans protocole de garantie (cédée depuis, reprise à la barre…) : flag consommé
      // sans flux — le prix d'acquisition de référence n'existe plus.
      if (filialeGap?.gap === undefined) continue
      const passifGap = passifPct * filialeGap.gap.prixAcquisition
      e.treso -= passifGap
      decaissements.push({
        libelle: `Passif antérieur à la cession — ${filialeGap.nom} (GAP)`,
        montant: passifGap,
      })
      const garantie = activerGarantieActifPassif({
        passifRevele: passifGap,
        moisApresClosing: mois - filialeGap.acquiseAuMois,
        gap: filialeGap.gap,
      })
      if (garantie.indemnisation > 0) {
        e.treso += garantie.indemnisation
        encaissements.push({
          libelle: `Indemnisation GAP — ${filialeGap.nom}`,
          montant: garantie.indemnisation,
        })
      }
      alertes.push(
        `Garantie d'actif-passif — ${filialeGap.nom} : passif antérieur à la cession de ` +
          `${Math.round(passifGap)} € — ` +
          (garantie.active
            ? `le cédant indemnise ${Math.round(garantie.indemnisation)} € (plafond du protocole).`
            : `révélé HORS fenêtre de garantie : perte sèche.`),
      )
    }
  }

  // Factures encaissées purgées (design : l'état reste léger, l'historique fait mémoire).
  e.factures = e.factures.filter((f) => !f.payee)

  // CONSOLIDATION MENSUELLE du groupe (acte IV) : agrégat de reporting — AUCUN flux de
  // trésorerie. Intégration globale des filiales contrôlées, élimination des management fees
  // (produits de la mère, modèle à flux uniques) et des dividendes intragroupes, intérêts
  // minoritaires. Photo de clôture : trésoreries et dettes en fin de tour.
  let consolidationDuMois: ComptesConsolides | undefined
  if (e.groupe !== undefined) {
    const feesRecus = [...fluxFiliales.values()].reduce((somme, f) => somme + f.fees, 0)
    const dividendesRecus = [...fluxFiliales.values()].reduce((somme, f) => somme + f.dividende, 0)
    // APPROX — EBITDA mensuel approché de la mère : CA facturé − coûts variables − marketing −
    // charges de structure (loyer + coûts fixes + masse salariale brute) + fees facturés aux
    // filiales ; résultat net ≈ EBITDA + dividendes reçus − intérêts d'emprunt (pas d'IS mensuel).
    const ebitdaMere =
      caFacture -
      coutVariable -
      e.entreprise.budgetMarketing -
      (e.entreprise.loyerMensuel + e.entreprise.coutsFixesMensuels + masseMensuelle) +
      feesRecus
    const mereComptes: ComptesFiliale = {
      filialeId: ID_MERE_CONSOLIDATION,
      nom: e.entreprise.nom,
      detentionPct: 1,
      ca: caFacture + feesRecus,
      ebitda: ebitdaMere,
      resultatNet: ebitdaMere + dividendesRecus - interetsPrets,
      treso: e.treso,
      detteFinanciere: detteFinanciereMere(e),
      fluxIntragroupe: e.groupe.filiales
        .map((f) => ({
          versFilialeId: f.id,
          montant: fluxFiliales.get(f.id)?.fees ?? 0,
          type: 'MANAGEMENT_FEES' as const,
        }))
        .filter((flux) => flux.montant > 0),
    }
    const filialesComptes: ComptesFiliale[] = e.groupe.filiales.map((f) => {
      const flux = fluxFiliales.get(f.id)
      const dividende = flux?.dividende ?? 0
      return {
        filialeId: f.id,
        nom: f.nom,
        detentionPct: f.detentionPct,
        // P6 — filiale étrangère : CA du mois CONVERTI (cours seedé + choc, 0 sous embargo) ;
        // filiale française ou acquise ce tour : agrégat stocké, comportement P5 inchangé.
        ca: flux?.caConverti ?? f.ca,
        // APPROX — résultat net mensuel de la filiale ≈ son EBITDA tiré (modèle à flux
        // uniques : la charge des fees vit chez la mère en produit ; pas d'IS mensuel).
        // Filiale acquise ce tour : aucun flux encore — ses agrégats démarrent au tour suivant.
        ebitda: flux?.ebitdaMensuel ?? 0,
        resultatNet: flux?.ebitdaMensuel ?? 0,
        treso: f.treso,
        detteFinanciere: f.detteFinanciere,
        fluxIntragroupe:
          dividende > 0
            ? [
                {
                  versFilialeId: ID_MERE_CONSOLIDATION,
                  montant: dividende,
                  type: 'DIVIDENDE' as const,
                },
              ]
            : [],
      }
    })
    consolidationDuMois = consoliderGroupe({ mere: mereComptes, filiales: filialesComptes })
  }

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
    // La première taxation d'office de la partie a sa carte pédagogique dédiée (§4.3).
    leSaviezVous: premiereTaxationOffice
      ? `Taxée d'office : faute de déclaration après mise en demeure, l'administration évalue ` +
        `elle-même votre base — au maximum du régime pour l'URSSAF (art. R613-10 du CSS), au ` +
        `réel majoré pour la DGFiP. Déclarer, même sans pouvoir payer, coûte toujours moins cher.`
      : leSaviezVousDuMois({ etat: e, basculeTVA, plafondMicroFranchi, payees: paiement.payees }),
  }
  if (rapportGuichet !== undefined) rapport.guichet = rapportGuichet
  if (consolidationDuMois !== undefined) rapport.consolidation = consolidationDuMois

  // P7 — carte « Le saviez-vous ? » : première fois qu'une mécanique mord (détection dérivée
  // de l'état, engine/sim/saviezVous). Une carte max par mois, jamais deux fois la même —
  // la mémoire (saviezVousVus) vit dans l'état, donc dans les sauvegardes.
  const carteSaviezVous = carteSaviezVousDuMois({ avant: etat, apres: e, rapport })
  if (carteSaviezVous !== null) {
    rapport.saviezVous = carteSaviezVous.id
    e.saviezVousVus = [...(e.saviezVousVus ?? []), carteSaviezVous.id]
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

/**
 * Boucle resoudreTour n fois. Politique par défaut : ne rien décider, MAIS signer toutes les
 * déclarations du Guichet réel au pré-rempli (§7.3.9, BLOQUANT balance-bot) — sans quoi toute
 * simulation REALISTE+ meurt par radiation. Une politique fournie qui ne se prononce ni sur
 * `declarationsSignees` ni sur `signerToutParapheur` reçoit le même filet ; pour simuler
 * l'oubli, passer explicitement `declarationsSignees: {}`.
 */
export function avancerNMois(
  etat: EtatPartie,
  n: number,
  politique: (e: EtatPartie) => DecisionsMensuelles = () => ({}),
): ResultatTour {
  let courant = etat
  let dernier: ResultatTour | null = null
  for (let i = 0; i < n; i++) {
    const decisions = politique(courant)
    dernier = resoudreTour(
      courant,
      decisions.declarationsSignees === undefined && decisions.signerToutParapheur === undefined
        ? { ...decisions, signerToutParapheur: true }
        : decisions,
    )
    courant = dernier.etat
  }
  return dernier ?? { etat, rapport: rapportInerte(etat, 'Aucun tour résolu (n ≤ 0).') }
}
