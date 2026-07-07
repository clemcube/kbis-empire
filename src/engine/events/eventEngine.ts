// Moteur d'événements (actes I-II) — tirage pondéré déterministe et application pure des effets.
// Règle R5 : fonctions pures, zéro effet de bord, toute stochasticité passe par le Rng fourni,
// aucune mutation des entrées (les états retournés sont de nouveaux objets).
// Règle R1 : les seules valeurs légales référencées viennent de LEGAL_FR_2026 ; les paramètres
// de DESIGN du tirage (probabilités, seuil d'acte) vivent dans src/data/events.ts.

import type { Rng } from '../rng'
import type { EtatPartie, LigneFlux, RegimeTVAEtat } from '../sim/state'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { TIRAGE_EVENEMENTS } from '../../data/events'

// ————————————————————————————————— Types —————————————————————————————————

export type EffetEvenement =
  | { type: 'TRESO_DELTA'; montant: number }
  | { type: 'TRESO_DELTA_PCT_CA_ANNUEL'; pct: number }
  | { type: 'REPUTATION_DELTA'; delta: number }
  | { type: 'ENERGIE_DELTA'; delta: number }
  | { type: 'SCORE_LEGALITE_DELTA'; delta: number }
  | { type: 'DEMANDE_MULT'; facteur: number; moisDuree: number }
  | { type: 'COUT_MULT'; facteur: number; moisDuree: number }
  | { type: 'CAPACITE_MULT'; facteur: number; moisDuree: number }
  | { type: 'CLIENT_RETARD'; ratioFactures: number; joursRetard: number }
  | { type: 'DEPENSE'; libelle: string; montant: number }
  | { type: 'CA_DISSIMULE'; montant: number }
  | { type: 'COTISATIONS_ELUDEES'; montant: number }
  | { type: 'TVA_ELUDEE'; montant: number }
  | { type: 'CONTROLE_URSSAF' }
  | { type: 'CONTROLE_FISCAL' }

export interface ChoixEvenement {
  libelle: string
  effets: EffetEvenement[]
}

export interface EvenementDef {
  id: string
  titre: string
  corps: string
  expediteur: string
  tags: {
    actes: number[]
    archetypes?: string[]
    scoreLegaliteMax?: number
    regimesTVA?: RegimeTVAEtat[]
    /** Format 'annee-mois' (ex. '2026-09') : l'événement n'est éligible QUE ce mois-là, et y est alors garanti. */
    dateExacte?: string
  }
  poids: number
  unique: boolean
  negatif: boolean
  choix: ChoixEvenement[]
}

// ————————————————————————————————— Constantes de résolution —————————————————————————————————

// APPROX — ancienneté moyenne des sommes éludées retenue pour les intérêts de retard
// (LEGAL_FR_2026.controles.interetRetardMensuel × 12 mois). Voir LIMITES.md.
const MOIS_ANCIENNETE_MOYENNE_ELUSION = 12

// Contrôle « blanc » (rien à se reprocher) : fatigue administrative, mais dossier assaini.
const CONTROLE_BLANC_ENERGIE = -5
const CONTROLE_BLANC_SCORE_LEGALITE = 2

// APPROX — conversion jours de retard client → mois de jeu (granularité mensuelle du moteur).
const JOURS_PAR_MOIS_DE_JEU = 30

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

function cleMoisCourant(etat: EtatPartie): string {
  return `${etat.meta.annee}-${String(etat.meta.moisCalendaire).padStart(2, '0')}`
}

/** Acte dérivé de l'effectif (approximation P2) : < seuil salariés → acte 1, sinon acte 2. */
function acteCourant(etat: EtatPartie): number {
  return etat.salaries.length < TIRAGE_EVENEMENTS.seuilEffectifActe2 ? 1 : 2
}

// ————————————————————————————————— Tirage —————————————————————————————————

function poidsEffectif(def: EvenementDef, multPoidsNegatifs: number): number {
  return def.poids * (def.negatif ? multPoidsNegatifs : 1)
}

function tiragePondere(pool: EvenementDef[], rng: Rng, multPoidsNegatifs: number): EvenementDef {
  const total = pool.reduce((somme, def) => somme + poidsEffectif(def, multPoidsNegatifs), 0)
  let curseur = rng.next() * total
  for (const def of pool) {
    curseur -= poidsEffectif(def, multPoidsNegatifs)
    if (curseur <= 0) return def
  }
  return pool[pool.length - 1]!
}

/**
 * Tire 0 à 2 événements du mois (pondérés, sans doublon), après filtrage par tags.
 * Un événement dont `dateExacte` correspond au mois calendaire courant est TOUJOURS tiré.
 */
export function tirerEvenements(input: {
  etat: EtatPartie
  defs: EvenementDef[]
  rng: Rng
  multPoidsNegatifs: number
}): EvenementDef[] {
  const { etat, defs, rng, multPoidsNegatifs } = input
  const acte = acteCourant(etat)
  const cleMois = cleMoisCourant(etat)

  const eligibles = defs.filter((def) => {
    if (!def.tags.actes.includes(acte)) return false
    if (def.tags.archetypes !== undefined && !def.tags.archetypes.includes(etat.entreprise.archetypeId)) return false
    if (def.tags.scoreLegaliteMax !== undefined && etat.scoreLegalite > def.tags.scoreLegaliteMax) return false
    if (def.tags.regimesTVA !== undefined && !def.tags.regimesTVA.includes(etat.entreprise.regimeTVA)) return false
    if (def.tags.dateExacte !== undefined && def.tags.dateExacte !== cleMois) return false
    if (def.unique && etat.evenementsVus.includes(def.id)) return false
    return true
  })

  const forces = eligibles.filter((def) => def.tags.dateExacte === cleMois)
  const restants = eligibles.filter((def) => def.tags.dateExacte === undefined)

  const jet = rng.next()
  const nbAleatoire =
    jet < TIRAGE_EVENEMENTS.probaZero
      ? 0
      : jet < TIRAGE_EVENEMENTS.probaZero + TIRAGE_EVENEMENTS.probaUn
        ? 1
        : TIRAGE_EVENEMENTS.maxParMois

  const resultat: EvenementDef[] = [...forces]
  const cible = Math.max(forces.length, nbAleatoire)
  const pool = [...restants]
  while (resultat.length < cible && pool.length > 0) {
    const tire = tiragePondere(pool, rng, multPoidsNegatifs)
    resultat.push(tire)
    pool.splice(pool.indexOf(tire), 1)
  }
  return resultat
}

// ————————————————————————————————— Application des effets —————————————————————————————————

function appliquerControleBlanc(etat: EtatPartie): void {
  etat.fondateur.energie = clamp(etat.fondateur.energie + CONTROLE_BLANC_ENERGIE, 0, 100)
  etat.scoreLegalite = clamp(etat.scoreLegalite + CONTROLE_BLANC_SCORE_LEGALITE, 0, 100)
}

/** Redressement = sommes éludées × (1 + majoration manquement délibéré) + intérêts de retard. */
function montantRedressement(baseEludee: number): number {
  const { majorations, interetRetardMensuel } = LEGAL_FR_2026.controles
  return (
    baseEludee * (1 + majorations.manquementDelibere) +
    baseEludee * interetRetardMensuel * MOIS_ANCIENNETE_MOYENNE_ELUSION
  )
}

/**
 * Applique une liste d'effets à l'état — pure : l'état d'entrée n'est jamais muté,
 * un clone est retourné avec les lignes de flux de trésorerie générées.
 * `evenementId` (optionnel) trace l'origine des effets temporisés dans `effetsActifs`.
 */
export function appliquerEffets(input: {
  etat: EtatPartie
  effets: EffetEvenement[]
  rng: Rng
  evenementId?: string
}): { etat: EtatPartie; lignes: LigneFlux[] } {
  const etat = structuredClone(input.etat)
  const lignes: LigneFlux[] = []
  const origine = input.evenementId ?? 'evenement'

  for (const effet of input.effets) {
    switch (effet.type) {
      case 'TRESO_DELTA': {
        etat.treso += effet.montant
        lignes.push({
          libelle: effet.montant >= 0 ? 'Événement — encaissement exceptionnel' : 'Événement — décaissement exceptionnel',
          montant: effet.montant,
        })
        break
      }
      case 'TRESO_DELTA_PCT_CA_ANNUEL': {
        // APPROX — assis sur le CA facturé de l'année en cours, à défaut le CA N-1.
        const base = etat.compteurs.caFactureAnnee > 0 ? etat.compteurs.caFactureAnnee : etat.compteurs.caN1
        const montant = effet.pct * base
        etat.treso += montant
        lignes.push({
          libelle: montant >= 0 ? 'Événement — encaissement exceptionnel' : 'Événement — décaissement exceptionnel',
          montant,
        })
        break
      }
      case 'REPUTATION_DELTA': {
        etat.entreprise.reputation = clamp(etat.entreprise.reputation + effet.delta, 0, 5)
        break
      }
      case 'ENERGIE_DELTA': {
        etat.fondateur.energie = clamp(etat.fondateur.energie + effet.delta, 0, 100)
        break
      }
      case 'SCORE_LEGALITE_DELTA': {
        etat.scoreLegalite = clamp(etat.scoreLegalite + effet.delta, 0, 100)
        break
      }
      case 'DEMANDE_MULT':
      case 'COUT_MULT':
      case 'CAPACITE_MULT': {
        etat.effetsActifs.push({
          evenementId: origine,
          type: effet.type,
          facteur: effet.facteur,
          moisFin: etat.meta.mois + effet.moisDuree,
        })
        break
      }
      case 'CLIENT_RETARD': {
        const impayees = etat.factures.filter((facture) => !facture.payee)
        if (impayees.length === 0) break
        const nbVisees = Math.min(impayees.length, Math.max(1, Math.round(effet.ratioFactures * impayees.length)))
        const decalageMois = Math.max(1, Math.round(effet.joursRetard / JOURS_PAR_MOIS_DE_JEU))
        const candidates = [...impayees]
        for (let i = 0; i < nbVisees; i++) {
          const index = input.rng.int(0, candidates.length - 1)
          const visee = candidates.splice(index, 1)[0]
          if (visee !== undefined) visee.moisEcheance += decalageMois
        }
        break
      }
      case 'DEPENSE': {
        etat.treso -= effet.montant
        lignes.push({ libelle: effet.libelle, montant: -effet.montant })
        break
      }
      case 'CA_DISSIMULE': {
        etat.treso += effet.montant
        etat.irregularites.caDissimule += effet.montant
        // APPROX — cotisations éludées estimées au taux micro-social de la catégorie
        // (proxy SERVICES_BIC hors micro) ; TVA éludée au taux de vente si non-franchise,
        // le montant dissimulé étant traité comme du HT.
        const categorie = etat.entreprise.categorieMicro ?? 'SERVICES_BIC'
        etat.irregularites.cotisationsEludees += effet.montant * LEGAL_FR_2026.micro.cotisations[categorie]
        if (etat.entreprise.regimeTVA !== 'FRANCHISE') {
          etat.irregularites.tvaEludee += effet.montant * LEGAL_FR_2026.tva.taux[etat.entreprise.tauxTVAVentes]
        }
        lignes.push({ libelle: 'Encaissement non déclaré (événement)', montant: effet.montant })
        break
      }
      case 'COTISATIONS_ELUDEES': {
        etat.irregularites.cotisationsEludees += effet.montant
        break
      }
      case 'TVA_ELUDEE': {
        etat.irregularites.tvaEludee += effet.montant
        break
      }
      case 'CONTROLE_URSSAF': {
        const base = etat.irregularites.cotisationsEludees
        if (base <= 0) {
          appliquerControleBlanc(etat)
        } else {
          const redressement = montantRedressement(base)
          etat.treso -= redressement
          etat.irregularites.cotisationsEludees = 0
          lignes.push({ libelle: 'Redressement URSSAF — majorations et intérêts de retard', montant: -redressement })
        }
        break
      }
      case 'CONTROLE_FISCAL': {
        // APPROX — impôt éludé sur le CA dissimulé approximé au taux normal d'IS,
        // quel que soit le régime réel d'imposition.
        const impotElude = etat.irregularites.caDissimule * LEGAL_FR_2026.is.tauxNormal
        const base = etat.irregularites.tvaEludee + impotElude
        if (base <= 0) {
          appliquerControleBlanc(etat)
        } else {
          const redressement = montantRedressement(base)
          etat.treso -= redressement
          etat.irregularites.tvaEludee = 0
          etat.irregularites.caDissimule = 0
          lignes.push({ libelle: 'Redressement fiscal — majorations et intérêts de retard', montant: -redressement })
        }
        break
      }
    }
  }

  return { etat, lignes }
}

// ————————————————————————————————— Effets temporisés —————————————————————————————————

/** Retire les effets multiplicateurs arrivés à échéance (moisFin ≤ mois courant). Pur. */
export function purgerEffetsExpires(etat: EtatPartie): EtatPartie {
  return { ...etat, effetsActifs: etat.effetsActifs.filter((effet) => effet.moisFin > etat.meta.mois) }
}

/** Produit des facteurs actifs du type demandé (1 si aucun effet en cours). */
export function multiplicateurActif(
  etat: EtatPartie,
  type: 'DEMANDE_MULT' | 'COUT_MULT' | 'CAPACITE_MULT',
): number {
  return etat.effetsActifs
    .filter((effet) => effet.type === type && effet.moisFin > etat.meta.mois)
    .reduce((produit, effet) => produit * effet.facteur, 1)
}
