// P2 — Prêts : annuités constantes, création (bancaire / d'honneur), amortissement mensuel,
// décision d'octroi. Moteur pur (R5) : aucune mutation d'entrée. Les paramètres légaux
// (fourchette de taux bancaire, apport minimal, bornes du prêt d'honneur) viennent de
// LEGAL_FR_2026.aidesCreateur (R1) ; le ratio prudentiel montant/CA est un paramètre de design.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import type { Pret } from '../sim/state'

const MOIS_PAR_AN = 12
// APPROX — ratio prudentiel de DESIGN (pas une règle légale) : les banques du jeu refusent
// tout prêt supérieur à 1,5 × le CA annualisé de l'entreprise. Exporté : bornesPret
// (engine/nego/bornes) partage la MÊME mécanique d'octroi (un seul point de vérité).
export const RATIO_MAX_PRET_SUR_CA = 1.5

/** Mensualité d'une annuité constante ; taux 0 → amortissement linéaire montant/durée. */
export function mensualiteAnnuiteConstante(
  montant: number,
  tauxAnnuel: number,
  dureeMois: number,
): number {
  if (tauxAnnuel === 0) return montant / dureeMois
  const tauxMensuel = tauxAnnuel / MOIS_PAR_AN
  return (montant * tauxMensuel) / (1 - (1 + tauxMensuel) ** -dureeMois)
}

/**
 * Crée un prêt : HONNEUR → taux 0 et montant borné [min, max] du prêt d'honneur légal ;
 * BANCAIRE → taux fourni, sinon milieu de la fourchette LEGAL_FR_2026.aidesCreateur.pretBancaire.
 */
export function creerPret(input: {
  id: string
  type: 'BANCAIRE' | 'HONNEUR'
  montant: number
  dureeMois: number
  tauxAnnuel?: number
}): Pret {
  const { pretHonneur, pretBancaire } = LEGAL_FR_2026.aidesCreateur
  const montant =
    input.type === 'HONNEUR'
      ? Math.min(Math.max(input.montant, pretHonneur.min), pretHonneur.max)
      : input.montant
  const tauxAnnuel =
    input.type === 'HONNEUR'
      ? pretHonneur.taux
      : (input.tauxAnnuel ?? (pretBancaire.tauxMin + pretBancaire.tauxMax) / 2)
  return {
    id: input.id,
    type: input.type,
    principalRestant: montant,
    tauxAnnuel,
    mensualite: mensualiteAnnuiteConstante(montant, tauxAnnuel, input.dureeMois),
    moisRestants: input.dureeMois,
  }
}

/**
 * Avance le prêt d'un mois : décompose la mensualité en intérêts (principal restant × taux
 * mensuel) et principal (borné au principal restant), décrémente le compteur. Prêt soldé
 * (moisRestants ≤ 0) → inchangé. Aucune mutation d'entrée.
 */
export function avancerPret(pret: Pret): { pret: Pret; interets: number; principal: number } {
  if (pret.moisRestants <= 0) return { pret, interets: 0, principal: 0 }
  const interets = pret.principalRestant * (pret.tauxAnnuel / MOIS_PAR_AN)
  const principal = Math.min(pret.mensualite - interets, pret.principalRestant)
  return {
    pret: {
      ...pret,
      principalRestant: pret.principalRestant - principal,
      moisRestants: pret.moisRestants - 1,
    },
    interets,
    principal,
  }
}

/**
 * Décision d'octroi d'un prêt bancaire. Refus si : apport < apport minimal légal (% du montant),
 * montant > ratio prudentiel × CA annualisé (design), ou prêt bancaire déjà en cours.
 */
export function evaluerDemandePret(input: {
  montant: number
  apportDisponible: number
  caAnnualise: number
  dejaPretBancaire: boolean
}): { accorde: boolean; motifRefus: string | null } {
  const { apportMinPct } = LEGAL_FR_2026.aidesCreateur.pretBancaire
  if (input.apportDisponible < apportMinPct * input.montant) {
    return {
      accorde: false,
      motifRefus: `Apport insuffisant : la banque exige au moins ${Math.round(apportMinPct * 100)} % du montant emprunté`,
    }
  }
  if (input.montant > RATIO_MAX_PRET_SUR_CA * input.caAnnualise) {
    return {
      accorde: false,
      motifRefus: "Montant trop élevé par rapport au chiffre d'affaires annualisé",
    }
  }
  if (input.dejaPretBancaire) {
    return { accorde: false, motifRefus: 'Un prêt bancaire est déjà en cours de remboursement' }
  }
  return { accorde: true, motifRefus: null }
}
