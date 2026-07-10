// GUICHET RÉEL (P5bis) — le moteur des obligations DÉCLARATIVES (docs/GUICHET-REEL.md).
// Leçon n° 1 : DÉCLARER n'est pas PAYER. Chaque obligation arrive en pli déclaratif pré-rempli
// par le moteur (R2) ; la SIGNATURE seule arme l'échéance de paiement (payerEcheances fait le
// reste — la mécanique d'impayés existante n'est pas touchée). L'oubli suit l'échelle
// d'escalade : MANQUANTE → MISE EN DEMEURE → TAXATION D'OFFICE, aux vrais barèmes 2026 (R1).
//
// Moteur PUR (R5) : zéro React, zéro Math.random/Date.now. La génération des plis est 100 %
// DÉTERMINISTE SANS RNG (R6) — seuls les plis pièges CAUCHEMAR consomment le fork nommé
// 'guichet-pieges', passé par l'appelant. Convention de mutation : comme les helpers du
// turnResolver, ces fonctions opèrent sur le CLONE DE TRAVAIL du tour (jamais sur l'entrée
// de resoudreTour) — à l'exception de consequencesSiManquante, pure lecture (garde-fou UI).

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { GUICHET_DESIGN, PLIS_PIEGES } from '../../data/guichetDesign'
import { calcMicroSocial, penaliteDeclarationManquante } from '../fiscal/microSocial'
import { acomptesIS } from '../fiscal/is'
import { calcCFE } from '../fiscal/cfe'
import { anneeCivileCreation } from '../finance/cashflow'
import { acteCourant } from './acte'
import type { Rng } from '../rng'
import type { MicroCategorie } from '../types'
import type {
  DeclarationDue,
  Echeance,
  EtatPartie,
  GuichetEtat,
  LigneFlux,
  PeriodiciteUrssaf,
  ReleveObligation,
  TypeDeclaration,
  TypeEcheance,
} from './state'

// ————————————————————————— Conventions calendaires (pas des valeurs légales) —————————————————————————

const MOIS_PAR_AN = 12
const MOIS_PAR_TRIMESTRE = 3
/** Un tour = un mois de 30 jours (convention de jeu, alignée cashflow/turnResolver). */
const JOURS_PAR_MOIS = 30
/** Fenêtre glissante de la récidive déclarative (§4.4) — 12 mois calendaires. */
const MOIS_FENETRE_RECIDIVE = 12
/** Jour limite affiché des plis pièges — l'« urgence sous 48 h » EST l'un des indices (design). */
const JOUR_LIMITE_PIEGE = 2

const MOIS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const

/** Libellé pivot de l'échéance d'honoraires du mandat EC (détection d'impayé post-paiement). */
export const LIBELLE_HONORAIRES_EC = 'Honoraires expert-comptable (mandat)'

// Vrais noms de formulaires (habillage narratif — aucun montant).
const FORMULAIRES: Record<Exclude<TypeDeclaration, 'PIEGE'>, string> = {
  URSSAF_MICRO: 'Déclaration de chiffre d’affaires — autoentrepreneur.urssaf.fr',
  CA3: 'CA3 — déclaration mensuelle de TVA',
  ACOMPTE_TVA_RSI: 'Avis d’acompte de TVA (régime réel simplifié)',
  CA12: 'CA12 — déclaration annuelle de régularisation de TVA',
  ACOMPTE_IS: 'Relevé d’acompte d’IS n° 2571',
  SOLDE_IS: 'Déclaration de résultats n° 2065 + relevé de solde n° 2572',
  CFE_1447C: 'Déclaration initiale de CFE n° 1447-C',
  AVIS_CFE: 'Avis de cotisation foncière des entreprises',
  DSN: 'DSN — déclaration sociale nominative',
}

/** Type d'échéance de paiement armée par la signature (types EXISTANTS — §3.2). */
const TYPE_ECHEANCE_PAR_DECLARATION: Partial<Record<TypeDeclaration, TypeEcheance>> = {
  URSSAF_MICRO: 'URSSAF',
  CA3: 'TVA',
  ACOMPTE_TVA_RSI: 'TVA',
  CA12: 'TVA',
  ACOMPTE_IS: 'ACOMPTE_IS',
  SOLDE_IS: 'SOLDE_IS',
  AVIS_CFE: 'CFE',
  DSN: 'URSSAF',
}

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

function nomMois(moisCalendaire: number): string {
  return MOIS_FR[moisCalendaire - 1] ?? `mois ${moisCalendaire}`
}

/** Calendrier du tour suivant (M+1) dérivé du tour courant. */
function calendrierSuivant(e: EtatPartie): { mois: number; moisCalendaire: number; annee: number } {
  const mc = e.meta.moisCalendaire === 12 ? 1 : e.meta.moisCalendaire + 1
  return {
    mois: e.meta.mois + 1,
    moisCalendaire: mc,
    annee: e.meta.moisCalendaire === 12 ? e.meta.annee + 1 : e.meta.annee,
  }
}

function releveDe(g: GuichetEtat, type: TypeDeclaration): ReleveObligation {
  const existant = g.releve[type]
  if (existant !== undefined) return existant
  const neuf: ReleveObligation = { dues: 0, aLHeure: 0, tardives: 0, taxeesOffice: 0 }
  g.releve[type] = neuf
  return neuf
}

// ————————————————————————— Initialisation & migration douce (§1.4) —————————————————————————

export function guichetInitial(periodicite: PeriodiciteUrssaf = 'MENSUELLE'): GuichetEtat {
  return {
    periodiciteUrssaf: periodicite,
    declarations: [],
    caMicroPeriodeEnCours: 0,
    moisMicroPeriodeEnCours: 0,
    acomptesTVAVersesN1: 0,
    acomptesISVersesN1: 0,
    acomptesTVAVersesAnneeCourante: 0,
    acomptesISVersesAnneeCourante: 0,
    manquantes12Mois: 0,
    moisConsecutifsSansManquement: 0,
    moisCANulConsecutifs: 0,
    releve: {},
  }
}

/**
 * Migration douce d'une sauvegarde P2-P4 (guichet absent) : périodicité MENSUELLE, relevé
 * vierge, AUCUN manquement rétroactif — et les plis du TOUR COURANT sont générés depuis les
 * compteurs existants (qui portent le mois précédent) pour qu'aucune obligation ne saute.
 * Amortisseurs anti-double-imposition (l'ancienne mécanique payait l'IS N−1 via les acomptes
 * de l'année N, et 95 % de la TVA du réel simplifié via les deux avis d'acompte) :
 * - acomptesISVersesN1 = isN1 → le premier pli de solde 2572 sort à 0 € ;
 * - acomptesISVersesAnneeCourante = acomptes déjà échus cette année (l'ancien échéancier les
 *   décaissait) → le solde de l'an prochain ne les re-réclame pas ;
 * - idem TVA avec les parts d'acompte échues (Σ parts pour le N−1 : l'ancien code ne
 *   décaissait jamais le solde de 5 %, la CA12 migrée réclame le vrai reliquat).
 * Mutation volontaire : opère sur le clone de travail du tour.
 */
export function guichetAssure(e: EtatPartie): { guichet: GuichetEtat; migration: boolean } {
  if (e.guichet !== undefined) return { guichet: e.guichet, migration: false }
  const g = guichetInitial('MENSUELLE')
  const { compteurs } = e
  g.acomptesISVersesN1 = compteurs.isN1
  const partsTVA = LEGAL_FR_2026.tva.reelSimplifie.acomptes
  g.acomptesTVAVersesN1 =
    compteurs.tvaNetteDueN1 * partsTVA.reduce((somme, acompte) => somme + acompte.part, 0)
  for (const acompte of acomptesIS(compteurs.isN1)) {
    const [moisStr] = acompte.date.split('-')
    if (Number(moisStr) < e.meta.moisCalendaire) g.acomptesISVersesAnneeCourante += acompte.montant
  }
  if (e.entreprise.regimeTVA === 'REEL_SIMPLIFIE') {
    for (const acompte of partsTVA) {
      if (acompte.mois < e.meta.moisCalendaire) {
        g.acomptesTVAVersesAnneeCourante += acompte.part * compteurs.tvaNetteDueN1
      }
    }
  }
  // Le compteur micro repart du CA encaissé du mois précédent (le passé est réputé déclaré).
  g.caMicroPeriodeEnCours = compteurs.caEncaisseMoisPrecedent
  g.moisMicroPeriodeEnCours = 1
  e.guichet = g
  return { guichet: g, migration: true }
}

// ————————————————————————— Auto-signature (DECOUVERTE, mandat EC, DAF — §1.1/§2.3/§5.3) —————————————————————————

export type SourceAutoSignature = 'EXPERT_COMPTABLE_VIRTUEL' | 'MANDAT_EC' | 'DAF'

/** L'auto-signature est un CHOIX payant et révocable (R-P) — sauf en DECOUVERTE où l'EC
 * virtuel est le mode d'apprentissage. Le chemin de code de génération/signature est UNIQUE. */
export function sourceAutoSignature(e: EtatPartie): SourceAutoSignature | null {
  if (e.meta.difficulte === 'DECOUVERTE') return 'EXPERT_COMPTABLE_VIRTUEL'
  if (e.guichet?.mandatEC?.actif === true) return 'MANDAT_EC'
  if ((e.directeurs ?? []).some((d) => d.poste === 'FINANCE')) return 'DAF'
  return null
}

/** Déblocage du mandat EC : 12 mois consécutifs sans manquement, ou proposé d'office dès
 * l'acte III (§2.3). Le raccourci « Année blanche » (6 mois) attend le système d'achievements (P8). */
export function mandatECDebloquable(e: EtatPartie): boolean {
  return (
    (e.guichet?.moisConsecutifsSansManquement ?? 0) >= GUICHET_DESIGN.moisSansManquementPourMandat ||
    acteCourant(e) >= 3
  )
}

/** Honoraires mensuels du mandat au barème de design courant (micro < réel < acte III). */
export function honorairesECDuMois(e: EtatPartie): number {
  if (acteCourant(e) >= 3) return GUICHET_DESIGN.honorairesECMensuels.ACTE_3
  if (e.entreprise.regimeImposition === 'IR_MICRO') return GUICHET_DESIGN.honorairesECMensuels.MICRO
  return GUICHET_DESIGN.honorairesECMensuels.REEL
}

/** Récidive déclarative (§4.4) : l'administration vous a repéré — le poids des contrôles monte. */
export function recidiveGuichet(e: EtatPartie): boolean {
  return (e.guichet?.manquantes12Mois ?? 0) >= GUICHET_DESIGN.seuilRecidiveManquantes12Mois
}

/** Politique de signature des bots headless : tous les plis signables au pré-rempli, SAUF les
 * pièges (le bot lit son courrier). Sert avancerNMois et scripts/simulate (§7.3.9, BLOQUANT). */
export function signaturesAuPreRempli(e: EtatPartie): Record<string, number> {
  const signatures: Record<string, number> = {}
  for (const decl of e.guichet?.declarations ?? []) {
    if (decl.type === 'PIEGE') continue
    if (decl.statut === 'A_TRAITER' || decl.statut === 'MANQUANTE' || decl.statut === 'MISE_EN_DEMEURE') {
      signatures[decl.id] = decl.montantPreRempli
    }
  }
  return signatures
}

// ————————————————————————— Application des signatures (§3) —————————————————————————

export interface ResultatSignatures {
  /** Échéances de paiement armées par les signatures (jour = jour limite du pli). */
  echeances: Echeance[]
  /** Flux immédiats : remboursements d'excédents (encaissements) et pièges signés (décaissements). */
  encaissements: LigneFlux[]
  decaissements: LigneFlux[]
  alertes: string[]
  /** Libellés des plis signés (rapport.guichet.signees) et plis correspondants (note EC). */
  signees: string[]
  plisSignes: DeclarationDue[]
  /** La déclaration de CA nul répétée vient de faire sortir du régime micro (§2.1). */
  sortieMicroCANul: boolean
}

/**
 * Applique les signatures du tour (§3) : clamp [0, préRempli] par le moteur (l'UI ne calcule
 * rien, la sur-déclaration est impossible), armement des échéances de paiement aux types
 * existants, sous-déclarations versées aux compteurs de fraude EXISTANTS (aucun malus de
 * légalité à la signature — c'est le contrôle qui coûte), régularisations majorées (§4.2).
 * `signerTout` (auto-signature EC/DAF ou politique bot) signe tous les plis au pré-rempli
 * SAUF les pièges — l'expert-comptable ne fraude pas et ne trie pas votre courrier.
 */
export function appliquerSignaturesGuichet(input: {
  e: EtatPartie
  signatures: Record<string, number>
  signerTout: boolean
}): ResultatSignatures {
  const { e, signatures, signerTout } = input
  const g = e.guichet
  const resultat: ResultatSignatures = {
    echeances: [],
    encaissements: [],
    decaissements: [],
    alertes: [],
    signees: [],
    plisSignes: [],
    sortieMicroCANul: false,
  }
  if (g === undefined) return resultat
  const { controles, micro, tva } = LEGAL_FR_2026

  for (const decl of g.declarations) {
    const signable =
      decl.statut === 'A_TRAITER' || decl.statut === 'MANQUANTE' || decl.statut === 'MISE_EN_DEMEURE'
    if (!signable) continue
    const montantDemande = signatures[decl.id]
    const signe = signerTout ? decl.type !== 'PIEGE' : montantDemande !== undefined
    if (!signe) continue

    // Pli piège signé (CAUCHEMAR) : dépense perdue, rien d'autre — la leçon coûte son prix.
    if (decl.type === 'PIEGE') {
      e.treso -= decl.montantPreRempli
      resultat.decaissements.push({
        libelle: `Virement — ${decl.piege?.expediteur ?? decl.formulaire}`,
        montant: decl.montantPreRempli,
      })
      resultat.alertes.push(
        `Le courrier « ${decl.formulaire} » n'émanait d'aucune administration : les ` +
          `${Math.round(decl.montantPreRempli)} € versés sont perdus. Les indices étaient dans le pli.`,
      )
      decl.statut = 'DECLAREE'
      continue
    }

    // Clamp moteur : [0, préRempli] — un pli non sous-déclarable (acomptes, avis de CFE,
    // formalités) est toujours signé au pré-rempli ; un pré-rempli ≤ 0 (excédent) aussi.
    const montantSigne =
      !decl.sousDeclarable || signerTout || decl.montantPreRempli <= 0
        ? decl.montantPreRempli
        : clamp(montantDemande ?? decl.montantPreRempli, 0, decl.montantPreRempli)
    // Décaissement dû : proportionnalité au pré-rempli (calc micro linéaire, taux figés à la
    // génération — l'ACRE de la PÉRIODE déclarée est respectée quelle que soit la date de signature).
    const du =
      decl.montantPreRempli > 0
        ? decl.montantDuPreRempli * (montantSigne / decl.montantPreRempli)
        : decl.montantDuPreRempli
    const ecart = Math.max(0, decl.montantPreRempli - montantSigne)

    // Sous-déclaration → compteurs de fraude EXISTANTS (§3.3). Aucun malus de légalité ici.
    if (ecart > 1e-9) {
      switch (decl.type) {
        case 'URSSAF_MICRO': {
          // Décalque exact de l'effet CA_DISSIMULE de l'eventEngine.
          const categorie: MicroCategorie = e.entreprise.categorieMicro ?? 'SERVICES_BIC'
          e.irregularites.caDissimule += ecart
          e.irregularites.cotisationsEludees += ecart * micro.cotisations[categorie]
          if (e.entreprise.regimeTVA !== 'FRANCHISE') {
            e.irregularites.tvaEludee += ecart * tva.taux[e.entreprise.tauxTVAVentes]
          }
          break
        }
        case 'CA3':
        case 'CA12':
          e.irregularites.tvaEludee += ecart
          break
        case 'DSN':
          e.irregularites.cotisationsEludees += ecart
          break
        case 'SOLDE_IS':
          e.irregularites.isElude = (e.irregularites.isElude ?? 0) + ecart
          break
        default:
          break
      }
    }

    // Excédent (CA12, solde IS négatifs) : remboursé en encaissement le mois du solde (§10).
    if (du < 0) {
      e.treso += -du
      resultat.encaissements.push({
        libelle:
          decl.type === 'CA12'
            ? 'Excédent de TVA remboursé (CA12)'
            : 'Excédent d’IS remboursé (relevé de solde n° 2572)',
        montant: -du,
      })
    } else if (du > 0) {
      const typeEcheance = TYPE_ECHEANCE_PAR_DECLARATION[decl.type]
      if (typeEcheance !== undefined) {
        resultat.echeances.push({
          jour: decl.jourLimite,
          libelle: libelleEcheance(decl),
          type: typeEcheance,
          montant: du,
        })
      }
    }

    // Acomptes signés = échus : le solde annuel (CA12 / 2572) ne les re-réclame pas, même si
    // l'échéance armée finit impayée (elle vit alors dans la boule de neige des impayés).
    if (decl.type === 'ACOMPTE_TVA_RSI') g.acomptesTVAVersesAnneeCourante += Math.max(0, du)
    if (decl.type === 'ACOMPTE_IS') g.acomptesISVersesAnneeCourante += Math.max(0, du)

    // Micro — CA nul déclaré : le compteur monte (mensuel +1, trimestriel +3) ; au seuil légal,
    // radiation du régime (bascule EI au réel — la vraie conséquence, pas un game over).
    if (decl.type === 'URSSAF_MICRO') {
      if (montantSigne <= 0) {
        g.moisCANulConsecutifs += decl.moisCouverts ?? 1
        if (
          g.moisCANulConsecutifs >= micro.sortieRegimeApresMoisCANulConsecutifs &&
          e.entreprise.regimeImposition === 'IR_MICRO'
        ) {
          e.entreprise.statut = 'EI_REEL'
          e.entreprise.regimeImposition = 'IR_REEL'
          resultat.sortieMicroCANul = true
          resultat.alertes.push(
            `Radiation du régime micro-entreprise : ${micro.sortieRegimeApresMoisCANulConsecutifs} mois ` +
              `consécutifs de chiffre d'affaires nul déclaré — passage en entreprise individuelle au régime réel.`,
          )
        }
      } else {
        g.moisCANulConsecutifs = 0
      }
    }

    // Régularisation d'une déclaration en retard (§4.2) : majoration de retard déclaratif +
    // intérêts courus, poussés en pénalités (payées le 25 de ce tour) ; la pénalité forfaitaire
    // du barreau 1 (micro/DSN) a déjà été notifiée — pas de double compte.
    const enRetard = decl.statut === 'MANQUANTE' || decl.statut === 'MISE_EN_DEMEURE'
    if (enRetard) {
      if (du > 0) {
        const moisDeRetard = Math.max(1, e.meta.mois - decl.moisLimite)
        const majoration = du * controles.majorationRetardDeclaratif
        const interets = du * controles.interetRetardMensuel * moisDeRetard
        e.compteurs.penalitesEnAttente.push({
          libelle: `Majoration de retard déclaratif — ${decl.formulaire}`,
          montant: majoration + interets,
        })
      }
      decl.statut = 'REGULARISEE'
      releveDe(g, decl.type).tardives += 1
      resultat.alertes.push(
        `${decl.formulaire} (${decl.periodeLibelle}) régularisée hors délai : majoration de ` +
          `retard déclaratif et intérêts appliqués.`,
      )
    } else {
      decl.statut = 'DECLAREE'
      releveDe(g, decl.type).aLHeure += 1
    }
    resultat.signees.push(`${decl.formulaire} — ${decl.periodeLibelle}`)
    resultat.plisSignes.push(decl)
  }
  return resultat
}

function libelleEcheance(decl: DeclarationDue): string {
  switch (decl.type) {
    case 'URSSAF_MICRO':
      return `URSSAF — micro-social (${decl.periodeLibelle})`
    case 'CA3':
      return `TVA — CA3 (${decl.periodeLibelle})`
    case 'ACOMPTE_TVA_RSI':
      return 'TVA — acompte du réel simplifié'
    case 'CA12':
      return `TVA — solde annuel CA12 (${decl.periodeLibelle})`
    case 'ACOMPTE_IS':
      return 'Acompte IS'
    case 'SOLDE_IS':
      return `Solde IS — 2065/2572 (${decl.periodeLibelle})`
    case 'AVIS_CFE':
      return 'CFE'
    case 'DSN':
      return `URSSAF — cotisations DSN (${decl.periodeLibelle})`
    default:
      return decl.formulaire
  }
}

// ————————————————————————— Escalade (§4) —————————————————————————

export interface ResultatEscalade {
  /** Pénalités à pousser dans penalitesEnAttente (payées le 25 du mois suivant). */
  penalites: LigneFlux[]
  /** Principal des taxations d'office — émis dans l'échéancier du TOUR SUIVANT au type fiscal
   * d'origine (il nourrit le compteur d'assignation existant). */
  echeancesFutur: Echeance[]
  manquantes: string[]
  taxeesOffice: string[]
  alertes: string[]
  /** Négatif : légalité perdue (manquements −3, taxations −8 — design §9.2). */
  deltaLegalite: number
  /** L'avis de CFE a été ignoré : simple IMPAYÉ (majoration de retard de paiement, compteur
   * d'assignation nourri ce mois) — la leçon n° 1 vue de l'autre côté. */
  avisCfeIgnore: boolean
  /** Montant de l'avis de CFE ignoré, majoré — à pousser en pénalités par l'appelant. */
  nbNouvellesManquantes: number
  premiereTaxationOffice: boolean
}

/**
 * Escalade de clôture (§4) : chaque pli encore signable monte d'un barreau —
 * A_TRAITER → MANQUANTE (pénalité forfaitaire micro/DSN, légalité −3, intérêts qui courent),
 * MANQUANTE → MISE_EN_DEMEURE (relance signable un dernier tour),
 * MISE_EN_DEMEURE → TAXEE_OFFICE (base légale évaluée d'office, majoration post-mise en
 * demeure, légalité −8). Les plis réglés et les pièges échus sont purgés (le relevé fait mémoire).
 */
export function escaladerGuichet(input: {
  e: EtatPartie
  effectifArrondi: number
  /** Légalité perdue sur l'avis de CFE ignoré (constante d'impayé du turnResolver — design). */
  legaliteImpaye: number
}): ResultatEscalade {
  const { e, effectifArrondi, legaliteImpaye } = input
  const resultat: ResultatEscalade = {
    penalites: [],
    echeancesFutur: [],
    manquantes: [],
    taxeesOffice: [],
    alertes: [],
    deltaLegalite: 0,
    avisCfeIgnore: false,
    nbNouvellesManquantes: 0,
    premiereTaxationOffice: false,
  }
  const g = e.guichet
  if (g === undefined) return resultat
  const { controles, micro, salaries, tva } = LEGAL_FR_2026
  const restantes: DeclarationDue[] = []

  for (const decl of g.declarations) {
    // Plis réglés ce tour : purgés — le relevé fait mémoire, l'état reste léger (§7.3.3).
    if (decl.statut === 'DECLAREE' || decl.statut === 'REGULARISEE' || decl.statut === 'TAXEE_OFFICE') {
      continue
    }
    // Pli piège ignoré : la bonne réponse — il disparaît sans conséquence (compteur anti-arnaque).
    if (decl.type === 'PIEGE') {
      g.piegesIgnores = (g.piegesIgnores ?? 0) + 1
      continue
    }

    if (decl.statut === 'A_TRAITER') {
      // Avis de CFE ignoré : PAS un manquement déclaratif — un simple impayé de PAIEMENT
      // (majoration de retard, boule de neige, compteur d'assignation) — §2.2.
      if (decl.type === 'AVIS_CFE') {
        resultat.penalites.push({
          libelle: 'Impayé reporté — CFE (avis non acquitté)',
          montant: decl.montantDuPreRempli * (1 + controles.majorations.retard),
        })
        resultat.deltaLegalite -= legaliteImpaye
        resultat.avisCfeIgnore = true
        releveDe(g, decl.type).tardives += 1
        resultat.alertes.push(
          `Avis de CFE non acquitté au ${decl.jourLimite} : majoration de retard de paiement ` +
            `de ${Math.round(controles.majorations.retard * 100)} % — le Trésor met la somme en recouvrement.`,
        )
        continue
      }
      // Formalité 1447-C oubliée : majoration de retard mémorisée sur la PREMIÈRE CFE + légalité.
      if (decl.type === 'CFE_1447C') {
        g.cfe1447CManquee = true
        resultat.deltaLegalite -= GUICHET_DESIGN.legaliteParDeclarationManquante
        resultat.nbNouvellesManquantes += 1
        resultat.manquantes.push(`${decl.formulaire} — ${decl.periodeLibelle}`)
        resultat.alertes.push(
          `Déclaration initiale de CFE (1447-C) non déposée : votre première cotisation sera ` +
            `majorée de ${Math.round(controles.majorations.retard * 100)} %.`,
        )
        continue
      }
      // Barreau 1 (§4.1) : la déclaration passe MANQUANTE.
      decl.statut = 'MANQUANTE'
      decl.moisManquanteDepuis = e.meta.mois
      resultat.deltaLegalite -= GUICHET_DESIGN.legaliteParDeclarationManquante
      resultat.nbNouvellesManquantes += 1
      resultat.manquantes.push(`${decl.formulaire} — ${decl.periodeLibelle}`)
      if (decl.type === 'URSSAF_MICRO') {
        resultat.penalites.push({
          libelle: `Pénalité — déclaration URSSAF non souscrite (${decl.periodeLibelle})`,
          montant: penaliteDeclarationManquante(),
        })
        g.manquantesMicroAnneeCivile = (g.manquantesMicroAnneeCivile ?? 0) + 1
      } else if (decl.type === 'DSN') {
        const pmss = salaries.pass.mensuel
        resultat.penalites.push({
          libelle: `Pénalité — DSN non transmise (${decl.periodeLibelle})`,
          montant: Math.min(
            salaries.dsn.penaliteParSalariePctPMSS * pmss * Math.max(1, effectifArrondi),
            salaries.dsn.plafondPenaliteMensuelPctPMSS * pmss,
          ),
        })
      }
      resultat.alertes.push(
        `DÉCLARATION MANQUANTE : ${decl.formulaire} (${decl.periodeLibelle}) n'a pas été ` +
          `transmise — rien ne s'est décaissé, mais la dette naîtra plus grosse, plus tard.`,
      )
      restantes.push(decl)
      continue
    }

    if (decl.statut === 'MANQUANTE') {
      // Barreau 2 (§4.2) : la relance amiable devient mise en demeure (30 jours = le tour suivant).
      decl.statut = 'MISE_EN_DEMEURE'
      resultat.alertes.push(
        `MISE EN DEMEURE : ${decl.formulaire} (${decl.periodeLibelle}) — 30 jours pour ` +
          `régulariser, sans quoi l'administration taxera d'office.`,
      )
      restantes.push(decl)
      continue
    }

    // Barreau 3 (§4.3) : TAXATION D'OFFICE — le principal garde le type fiscal d'origine
    // (compteur d'assignation), majorations et intérêts partent en pénalités.
    decl.statut = 'TAXEE_OFFICE'
    resultat.deltaLegalite -= GUICHET_DESIGN.legaliteTaxationOffice
    resultat.taxeesOffice.push(`${decl.formulaire} — ${decl.periodeLibelle}`)
    releveDe(g, decl.type).taxeesOffice += 1
    if (!(g.premiereTaxationOfficeVue ?? false)) {
      g.premiereTaxationOfficeVue = true
      resultat.premiereTaxationOffice = true
    }
    const typeEcheance = TYPE_ECHEANCE_PAR_DECLARATION[decl.type]
    if (decl.type === 'URSSAF_MICRO' && e.entreprise.categorieMicro !== null) {
      // Base R613-10 CSS : fraction (1/12 mensuel, 1/4 trimestriel) des seuils MAJORÉS de
      // franchise TVA (art. 293 B), majorée par déclaration manquante de l'année civile —
      // volontairement punitive : cotisations comme si vous aviez gagné le maximum du régime.
      const { taxationOffice } = micro
      const categorieFranchise =
        e.entreprise.categorieMicro === 'VENTES' || e.entreprise.categorieMicro === 'MEUBLE_TOURISME_NC'
          ? 'VENTES'
          : 'SERVICES'
      const periodicite = g.periodiciteUrssaf
      const moisParPeriode = periodicite === 'MENSUELLE' ? 1 : MOIS_PAR_TRIMESTRE
      const baseOffice =
        tva.franchise[categorieFranchise].majore *
        taxationOffice.fraction[periodicite] *
        ((decl.moisCouverts ?? moisParPeriode) / moisParPeriode) *
        (1 + taxationOffice.majorationParDeclarationManquante[periodicite] * (g.manquantesMicroAnneeCivile ?? 1))
      const cotisationsOffice = calcMicroSocial({
        categorie: e.entreprise.categorieMicro,
        ca: baseOffice,
        acre: e.entreprise.acreMoisRestants > 0,
        versementLiberatoire: e.entreprise.vflActive,
      }).totalPrelevements
      resultat.echeancesFutur.push({
        jour: decl.jourLimite,
        libelle: `Taxation d'office URSSAF — ${decl.periodeLibelle} (base évaluée d'office)`,
        type: 'URSSAF',
        montant: cotisationsOffice,
      })
      resultat.alertes.push(
        `TAXATION D'OFFICE : faute de déclaration, l'URSSAF calcule vos cotisations sur une ` +
          `base évaluée d'office de ${Math.round(baseOffice)} € (${decl.periodeLibelle}) — ` +
          `${Math.round(cotisationsOffice)} € exigibles.`,
      )
    } else if (typeEcheance !== undefined && decl.montantDuPreRempli > 0) {
      // TVA / IS / DSN : le montant réellement dû (le moteur le connaît), majoré de la
      // majoration post-mise en demeure (art. 1728 2°) + intérêts de retard courus.
      const duReel = decl.montantDuPreRempli
      const moisDeRetard = Math.max(1, e.meta.mois - decl.moisLimite)
      resultat.echeancesFutur.push({
        jour: decl.jourLimite,
        libelle: `Taxation d'office — ${decl.formulaire} (${decl.periodeLibelle})`,
        type: typeEcheance,
        montant: duReel,
      })
      resultat.penalites.push({
        libelle: `Majoration après mise en demeure — ${decl.formulaire}`,
        montant:
          duReel * controles.majorationApresMiseEnDemeure30j +
          duReel * controles.interetRetardMensuel * moisDeRetard,
      })
      // Acomptes taxés d'office = mis en recouvrement : le solde annuel ne les re-réclame pas.
      if (decl.type === 'ACOMPTE_TVA_RSI') g.acomptesTVAVersesAnneeCourante += duReel
      if (decl.type === 'ACOMPTE_IS') g.acomptesISVersesAnneeCourante += duReel
      resultat.alertes.push(
        `TAXATION D'OFFICE : ${decl.formulaire} (${decl.periodeLibelle}) — ${Math.round(duReel)} € ` +
          `mis en recouvrement, majorés de ${Math.round(controles.majorationApresMiseEnDemeure30j * 100)} % ` +
          `après mise en demeure restée sans réponse.`,
      )
    } else {
      // Dû nul ou excédentaire (liasse déficitaire, solde créditeur) : l'administration
      // n'établit rien à recouvrer — l'excédent non réclamé est PERDU, la légalité a payé.
      resultat.alertes.push(
        `TAXATION D'OFFICE : ${decl.formulaire} (${decl.periodeLibelle}) — aucun droit à ` +
          `recouvrer, mais le manquement est acté` +
          (decl.montantDuPreRempli < 0 ? ` et l'excédent non réclamé est perdu.` : `.`),
      )
    }
  }
  g.declarations = restantes
  return resultat
}

// ————————————————————————— Génération des plis (§2, §7.3.4) — SANS RNG —————————————————————————

/**
 * Génère les plis déclaratifs du tour CIBLE depuis les compteurs arrêtés — 100 % déterministe,
 * AUCUN RNG (R6). Deux usages, MÊME code (génération unique, §7.3.5) :
 * - 'TOUR_SUIVANT' : à la clôture de M, plis du tour M+1 (cas nominal) ;
 * - 'TOUR_COURANT' : à la migration d'une sauvegarde P2-P4, plis du tour en cours (les
 *   compteurs portent déjà le mois précédent — aucune obligation ne saute, aucun rétroactif).
 * `caEncaisseMoisTour` : CA encaissé du mois qui se clôt (cumulé au compteur micro avant tirage).
 * `chargesDSN` : charges sociales employeur ARRÊTÉES du mois qui se clôt (salariés en actes
 * I-II ; pools + directeurs + contributions assises sur la masse en acte III — UN pli).
 * `acreCouvraitLeMois` : l'ACRE couvrait la période déclarée (taux figés dans le pli).
 */
export function genererDeclarationsGuichet(input: {
  e: EtatPartie
  cible: 'TOUR_SUIVANT' | 'TOUR_COURANT'
  caEncaisseMoisTour: number
  chargesDSN: number
  acreCouvraitLeMois: boolean
}): { alertes: string[] } {
  const { e, cible, chargesDSN } = input
  const alertes: string[] = []
  const g = e.guichet
  if (g === undefined) return { alertes }
  const { compteurs, entreprise } = e
  const { micro, tva, is, cfe, echeancesSociales } = LEGAL_FR_2026
  const cal =
    cible === 'TOUR_SUIVANT'
      ? calendrierSuivant(e)
      : { mois: e.meta.mois, moisCalendaire: e.meta.moisCalendaire, annee: e.meta.annee }
  const anneeCreation = anneeCivileCreation(e)

  const pousser = (decl: DeclarationDue): void => {
    g.declarations.push(decl)
    releveDe(g, decl.type).dues += 1
  }
  const id = (type: TypeDeclaration): string => `${type}-${cal.annee}-${cal.moisCalendaire}`

  // ————— URSSAF micro (§2.1) : cumul de la période puis pli à l'échéance de la périodicité —————
  if (entreprise.regimeImposition === 'IR_MICRO' && entreprise.categorieMicro !== null) {
    if (cible === 'TOUR_SUIVANT') {
      g.caMicroPeriodeEnCours += input.caEncaisseMoisTour
      g.moisMicroPeriodeEnCours = (g.moisMicroPeriodeEnCours ?? 0) + 1
    }
    const joursDepuisCreation = (cal.mois - entreprise.moisCreation) * JOURS_PAR_MOIS
    const echeanceDeLaPeriodicite =
      g.periodiciteUrssaf === 'MENSUELLE' || (cal.moisCalendaire - 1) % MOIS_PAR_TRIMESTRE === 0
    if (joursDepuisCreation >= micro.declarationCA.premiereDeclarationJoursMin && echeanceDeLaPeriodicite) {
      const moisCouverts = Math.max(1, g.moisMicroPeriodeEnCours ?? 1)
      const ca = g.caMicroPeriodeEnCours
      const cotisations = calcMicroSocial({
        categorie: entreprise.categorieMicro,
        ca,
        acre: input.acreCouvraitLeMois,
        versementLiberatoire: entreprise.vflActive,
      }).totalPrelevements
      pousser({
        id: id('URSSAF_MICRO'),
        type: 'URSSAF_MICRO',
        formulaire: FORMULAIRES.URSSAF_MICRO,
        periodeLibelle: libellePeriodeMicro(e, moisCouverts),
        moisLimite: cal.mois,
        jourLimite:
          g.periodiciteUrssaf === 'MENSUELLE'
            ? micro.declarationCA.jourLimiteMensuelle
            : micro.declarationCA.jourLimiteTrimestrielle,
        montantPreRempli: ca,
        montantDuPreRempli: cotisations,
        sousDeclarable: true,
        statut: 'A_TRAITER',
        moisCouverts,
      })
      g.caMicroPeriodeEnCours = 0
      g.moisMicroPeriodeEnCours = 0
    }
  }

  // ————— CA3 mensuelle (réel normal, §2.2) — déposée même néante (à déclarer quand même) —————
  if (entreprise.regimeTVA === 'REEL_NORMAL') {
    const tvaNette = Math.max(
      0,
      compteurs.tvaCollecteeMoisPrecedent - compteurs.tvaDeductibleMoisPrecedent,
    )
    pousser({
      id: id('CA3'),
      type: 'CA3',
      formulaire: FORMULAIRES.CA3,
      periodeLibelle: `TVA de ${nomMois(e.meta.moisCalendaire)} ${e.meta.annee}`,
      moisLimite: cal.mois,
      jourLimite: tva.reelNormal.jourEcheanceDefaut,
      montantPreRempli: tvaNette,
      montantDuPreRempli: tvaNette,
      sousDeclarable: true,
      statut: 'A_TRAITER',
    })
  }

  // ————— Réel simplifié : avis d'acompte (juillet/décembre) et CA12 (mai) —————
  if (entreprise.regimeTVA === 'REEL_SIMPLIFIE') {
    if (compteurs.tvaNetteDueN1 >= tva.reelSimplifie.dispenseAcomptesSeuilTVAN1) {
      for (const acompte of tva.reelSimplifie.acomptes) {
        if (acompte.mois !== cal.moisCalendaire) continue
        const montant = acompte.part * compteurs.tvaNetteDueN1
        if (montant <= 0) continue
        pousser({
          id: id('ACOMPTE_TVA_RSI'),
          type: 'ACOMPTE_TVA_RSI',
          formulaire: FORMULAIRES.ACOMPTE_TVA_RSI,
          periodeLibelle: `acompte de ${nomMois(cal.moisCalendaire)} ${cal.annee}`,
          moisLimite: cal.mois,
          jourLimite: tva.reelNormal.jourEcheanceDefaut,
          montantPreRempli: montant,
          montantDuPreRempli: montant,
          sousDeclarable: false, // la modulation d'acompte est hors périmètre (LIMITES.md)
          statut: 'A_TRAITER',
        })
      }
    }
    if (cal.moisCalendaire === tva.reelSimplifie.moisDeclarationAnnuelle && cal.annee > anneeCreation) {
      const solde = compteurs.tvaNetteDueN1 - g.acomptesTVAVersesN1
      pousser({
        id: id('CA12'),
        type: 'CA12',
        formulaire: FORMULAIRES.CA12,
        periodeLibelle: `exercice ${cal.annee - 1}`,
        moisLimite: cal.mois,
        jourLimite: tva.reelSimplifie.ca12.jourLimite,
        montantPreRempli: solde,
        montantDuPreRempli: solde,
        sousDeclarable: solde > 0,
        statut: 'A_TRAITER',
      })
    }
  }

  // ————— IS : relevés d'acompte 2571 (mois 3/6/9/12) et solde 2065 + 2572 (avril) —————
  if (entreprise.regimeImposition === 'IS') {
    for (const acompte of acomptesIS(compteurs.isN1)) {
      const [moisStr, jourStr] = acompte.date.split('-')
      if (Number(moisStr) !== cal.moisCalendaire || acompte.montant <= 0) continue
      pousser({
        id: id('ACOMPTE_IS'),
        type: 'ACOMPTE_IS',
        formulaire: FORMULAIRES.ACOMPTE_IS,
        periodeLibelle: `acompte du 15 ${nomMois(cal.moisCalendaire)} ${cal.annee}`,
        moisLimite: cal.mois,
        jourLimite: Number(jourStr),
        montantPreRempli: acompte.montant,
        montantDuPreRempli: acompte.montant,
        sousDeclarable: false, // la modulation d'acompte est hors périmètre (LIMITES.md)
        statut: 'A_TRAITER',
      })
    }
    if (cal.moisCalendaire === is.solde.moisApresCloture && cal.annee > anneeCreation) {
      const solde = compteurs.isN1 - g.acomptesISVersesN1
      pousser({
        id: id('SOLDE_IS'),
        type: 'SOLDE_IS',
        formulaire: FORMULAIRES.SOLDE_IS,
        periodeLibelle: `exercice ${cal.annee - 1}`,
        moisLimite: cal.mois,
        jourLimite: is.solde.jour,
        montantPreRempli: solde,
        montantDuPreRempli: solde,
        sousDeclarable: solde > 0,
        statut: 'A_TRAITER',
      })
    }
  }

  // ————— CFE : avis de décembre (à PAYER — jamais déclaratif) et 1447-C l'année de création —————
  const [moisCFEStr, jourCFEStr] = cfe.echeance.split('-')
  if (Number(moisCFEStr) === cal.moisCalendaire) {
    // APPROX — CA de référence de l'exonération : cumul encaissé arrêté à la génération du pli
    // (clôture de novembre) — le CA de décembre n'y figure pas.
    const avis = calcCFE({
      annee: cal.annee,
      anneeCreation,
      ca: compteurs.caEncaisseAnnee,
      baseCommunale: entreprise.baseCFECommunale,
    })
    if (avis.montant > 0) {
      const majoration1447C = g.cfe1447CManquee === true ? 1 + LEGAL_FR_2026.controles.majorations.retard : 1
      if (g.cfe1447CManquee === true) {
        delete g.cfe1447CManquee
        alertes.push(
          `Votre premier avis de CFE est majoré de ${Math.round(LEGAL_FR_2026.controles.majorations.retard * 100)} % : ` +
            `la déclaration initiale 1447-C n'avait pas été déposée.`,
        )
      }
      pousser({
        id: id('AVIS_CFE'),
        type: 'AVIS_CFE',
        formulaire: FORMULAIRES.AVIS_CFE,
        periodeLibelle: `CFE ${cal.annee}`,
        moisLimite: cal.mois,
        jourLimite: Number(jourCFEStr),
        montantPreRempli: avis.montant * majoration1447C,
        montantDuPreRempli: avis.montant * majoration1447C,
        sousDeclarable: false, // un avis établi par l'administration se paie, ne se déclare pas
        statut: 'A_TRAITER',
      })
    }
    if (cal.annee === anneeCreation) {
      pousser({
        id: id('CFE_1447C'),
        type: 'CFE_1447C',
        formulaire: FORMULAIRES.CFE_1447C,
        periodeLibelle: `création ${cal.annee}`,
        moisLimite: cal.mois,
        jourLimite: 31, // dernier jour de décembre (formalité — jour d'affichage)
        montantPreRempli: 0,
        montantDuPreRempli: 0,
        sousDeclarable: false,
        statut: 'A_TRAITER',
      })
    }
  }

  // ————— DSN (§2.2) : dès le 1er salarié, charges de la paie du mois qui se clôt —————
  if (chargesDSN > 0) {
    pousser({
      id: id('DSN'),
      type: 'DSN',
      formulaire: FORMULAIRES.DSN,
      periodeLibelle: `paie de ${nomMois(e.meta.moisCalendaire)} ${e.meta.annee}`,
      moisLimite: cal.mois,
      jourLimite: echeancesSociales.jourUrssaf,
      montantPreRempli: chargesDSN,
      montantDuPreRempli: chargesDSN,
      sousDeclarable: true,
      statut: 'A_TRAITER',
    })
  }

  return { alertes }
}

function libellePeriodeMicro(e: EtatPartie, moisCouverts: number): string {
  const { moisCalendaire, annee } = e.meta
  if (moisCouverts === 1) return `CA de ${nomMois(moisCalendaire)} ${annee}`
  if (
    e.guichet?.periodiciteUrssaf === 'TRIMESTRIELLE' &&
    moisCouverts === MOIS_PAR_TRIMESTRE &&
    moisCalendaire % MOIS_PAR_TRIMESTRE === 0
  ) {
    return `CA du ${Math.ceil(moisCalendaire / MOIS_PAR_TRIMESTRE)}e trimestre ${annee}`
  }
  const indexDebut = moisCalendaire - moisCouverts + 1
  const moisDebut = ((indexDebut - 1 + MOIS_PAR_AN) % MOIS_PAR_AN) + 1
  return `CA de ${nomMois(moisDebut)} à ${nomMois(moisCalendaire)} ${annee} (première déclaration)`
}

/**
 * Pli piège CAUCHEMAR (§1.3) : proba mensuelle seedée sur le fork nommé 'guichet-pieges' —
 * SEUL consommateur de RNG du guichet (R6 : DECOUVERTE et REALISTE n'en tirent aucun).
 * Signer = dépense perdue ; ignorer = il disparaît au tour suivant sans conséquence.
 */
export function genererPliPiegeCauchemar(input: { e: EtatPartie; rng: Rng }): void {
  const { e, rng } = input
  const g = e.guichet
  if (g === undefined) return
  if (rng.next() >= GUICHET_DESIGN.probaPliPiegeParMois) return
  const modele = rng.pick(PLIS_PIEGES)
  const cal = calendrierSuivant(e)
  const montant = GUICHET_DESIGN.piegesMontants[modele.montantIndex]
  g.declarations.push({
    id: `PIEGE-${cal.annee}-${cal.moisCalendaire}`,
    type: 'PIEGE',
    formulaire: modele.formulaire,
    periodeLibelle: `réf. ${modele.id.toUpperCase()}-${cal.annee}`,
    moisLimite: cal.mois,
    jourLimite: JOUR_LIMITE_PIEGE,
    montantPreRempli: montant,
    montantDuPreRempli: montant,
    sousDeclarable: false,
    statut: 'A_TRAITER',
    piege: { expediteur: modele.expediteur, corps: modele.corps, indices: [...modele.indices] },
  })
}

// ————————————————————————— Compteurs de clôture (§4.4, §5.3) —————————————————————————

/** Fenêtre glissante des manquements (12 mois) + compteur de déblocage du mandat. */
export function actualiserCompteursGuichet(e: EtatPartie, nbNouvellesManquantes: number): void {
  const g = e.guichet
  if (g === undefined) return
  const fenetre = g.moisAvecManquement ?? []
  for (let i = 0; i < nbNouvellesManquantes; i++) fenetre.push(e.meta.mois)
  const purgee = fenetre.filter((mois) => e.meta.mois - mois < MOIS_FENETRE_RECIDIVE)
  if (purgee.length > 0) g.moisAvecManquement = purgee
  else delete g.moisAvecManquement
  g.manquantes12Mois = purgee.length
  g.moisConsecutifsSansManquement =
    nbNouvellesManquantes > 0 ? 0 : g.moisConsecutifsSansManquement + 1
}

// ————————————————————————— Garde-fou UI (R2) et note de l'expert-comptable (§7.4) —————————————————————————

export interface ConsequencesManquante {
  /** Pénalité forfaitaire qui tomberait dès la clôture (micro, DSN — 0 sinon). */
  penaliteImmediate: number
  /** Intérêt de retard qui courrait chaque mois sur le dû (TVA/IS/DSN). */
  interetMensuel: number
  /** Conséquences rédigées, montants du moteur inclus — l'UI n'assemble aucun chiffre (R2). */
  details: string[]
}

/** Conséquences chiffrées si le pli n'est pas signé à la clôture — fonction PURE (aucune
 * mutation), exposée pour le garde-fou de clôture REALISTE et la note de l'expert-comptable. */
export function consequencesSiManquante(decl: DeclarationDue, etat: EtatPartie): ConsequencesManquante {
  const { controles, micro, salaries, tva } = LEGAL_FR_2026
  const du = Math.max(0, decl.montantDuPreRempli)
  switch (decl.type) {
    case 'URSSAF_MICRO': {
      const penalite = penaliteDeclarationManquante()
      const categorieFranchise =
        etat.entreprise.categorieMicro === 'VENTES' ||
        etat.entreprise.categorieMicro === 'MEUBLE_TOURISME_NC'
          ? 'VENTES'
          : 'SERVICES'
      const periodicite = etat.guichet?.periodiciteUrssaf ?? 'MENSUELLE'
      const baseOffice =
        tva.franchise[categorieFranchise].majore * micro.taxationOffice.fraction[periodicite]
      return {
        penaliteImmediate: penalite,
        interetMensuel: 0,
        details: [
          `Pénalité immédiate de ${Math.round(penalite)} € par déclaration non souscrite.`,
          `Après mise en demeure, taxation d'office sur une base d'au moins ` +
            `${Math.round(baseOffice)} € par période — comme si vous aviez gagné le maximum du régime.`,
        ],
      }
    }
    case 'DSN': {
      const pmss = salaries.pass.mensuel
      const effectif = Math.max(
        1,
        Math.round(etat.salaries.length + (etat.poolsETP ?? []).reduce((somme, p) => somme + p.etp, 0)),
      )
      const penalite = Math.min(
        salaries.dsn.penaliteParSalariePctPMSS * pmss * effectif,
        salaries.dsn.plafondPenaliteMensuelPctPMSS * pmss,
      )
      return {
        penaliteImmediate: penalite,
        interetMensuel: du * controles.interetRetardMensuel,
        details: [
          `Pénalité immédiate de ${Math.round(penalite)} € (par salarié, plafonnée).`,
          `Intérêt de retard de ${Math.round(du * controles.interetRetardMensuel)} €/mois sur les ` +
            `cotisations dues, puis taxation d'office majorée de ` +
            `${Math.round(controles.majorationApresMiseEnDemeure30j * 100)} %.`,
        ],
      }
    }
    case 'AVIS_CFE':
      return {
        penaliteImmediate: du * controles.majorations.retard,
        interetMensuel: 0,
        details: [
          `Majoration de retard de PAIEMENT de ${Math.round(du * controles.majorations.retard)} € ` +
            `dès la clôture — un avis ne se déclare pas, il se paie.`,
        ],
      }
    case 'CFE_1447C':
      return {
        penaliteImmediate: 0,
        interetMensuel: 0,
        details: [
          `Votre première CFE sera majorée de ${Math.round(controles.majorations.retard * 100)} % ` +
            `si cette formalité gratuite n'est pas déposée.`,
        ],
      }
    case 'PIEGE':
      return {
        penaliteImmediate: 0,
        interetMensuel: 0,
        details: [`Aucune : ce courrier n'émane d'aucune administration.`],
      }
    default: {
      return {
        penaliteImmediate: 0,
        interetMensuel: du * controles.interetRetardMensuel,
        details: [
          `Rien ne se décaisse ce mois-ci (c'est le piège) : intérêt de retard de ` +
            `${Math.round(du * controles.interetRetardMensuel)} €/mois sur le dû.`,
          `Régularisation tardive : majoration de ${Math.round(controles.majorationRetardDeclaratif * 100)} % ; ` +
            `après mise en demeure, taxation d'office majorée de ` +
            `${Math.round(controles.majorationApresMiseEnDemeure30j * 100)} %.`,
        ],
      }
    }
  }
}

/** Note mensuelle de l'expert-comptable (DECOUVERTE, mandat EC, DAF) : ce qui a été déclaré,
 * la vraie date limite, et ce qui serait arrivé en cas d'oubli — le joueur apprend en lisant
 * (R-P). Rendue en bannette par l'UI SANS transiter par le pool d'événements (R6). */
export function redigerNoteEC(input: {
  source: SourceAutoSignature
  plisSignes: DeclarationDue[]
  etat: EtatPartie
}): string | null {
  const { source, plisSignes, etat } = input
  if (plisSignes.length === 0) return null
  const signataire =
    source === 'DAF'
      ? 'Votre directeur financier'
      : source === 'MANDAT_EC'
        ? 'Votre cabinet d’expertise comptable (mandat)'
        : 'Votre expert-comptable'
  const lignes = plisSignes.map((decl) => {
    const oubli = consequencesSiManquante(decl, etat).details[0] ?? ''
    const montant =
      decl.type === 'URSSAF_MICRO'
        ? `CA déclaré ${Math.round(decl.montantPreRempli)} € → ${Math.round(decl.montantDuPreRempli)} € de prélèvements`
        : decl.montantDuPreRempli < 0
          ? `excédent de ${Math.round(-decl.montantDuPreRempli)} € remboursé`
          : `${Math.round(decl.montantDuPreRempli)} € dus`
    return (
      `• ${decl.formulaire} (${decl.periodeLibelle}) — télétransmise avant le ${decl.jourLimite} : ` +
      `${montant}. En cas d'oubli : ${oubli}`
    )
  })
  return (
    `${signataire} a traité ${plisSignes.length} déclaration${plisSignes.length > 1 ? 's' : ''} ce mois-ci.\n` +
    `${lignes.join('\n')}\n` +
    `Vous nous remercierez plus tard.`
  )
}
