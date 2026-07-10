// Annexe A13 — Holding : apport-cession (art. 150-0 B ter CGI), pacte Dutreil (art. 787 B CGI),
// management fees (acte anormal de gestion — jurisprudence).
// Moteur pur (R5/R6) : aucune valeur légale en dur (R1) — tout vient de GROWTH_2026.holdings ;
// les coefficients de risque des management fees sont des paramètres de DESIGN commentés.

import { GROWTH_2026 } from '../../data/growth2026'

const HOLDINGS = GROWTH_2026.holdings
const MOIS_PAR_AN = 12 // conversion calendaire, pas une valeur légale

// ---------------------------------------------------------------------------
// 1. Apport-cession — art. 150-0 B ter CGI
// ---------------------------------------------------------------------------

export interface CreerHoldingInput {
  valorisationTitresApportes: number
}

export interface CreerHoldingResultat {
  plusValueEnReport: number
}

/**
 * Apport des titres de l'opérationnelle à une holding contrôlée par l'apporteur :
 * la plus-value d'apport est placée en report d'imposition (pas d'impôt immédiat).
 */
export function creerHolding(input: CreerHoldingInput): CreerHoldingResultat {
  // APPROX : prix de revient des titres apportés supposé nul (société créée au nominal
  // symbolique par le fondateur) — la PV en report égale la valorisation d'apport.
  // Voir LIMITES.md.
  return { plusValueEnReport: Math.max(0, input.valorisationTitresApportes) }
}

export interface VerifierReport150OBTerInput {
  plusValueEnReport: number
  /** Mois de la cession des titres apportés, compté depuis l'apport — null si aucune cession. */
  cessionTitresApportesMois: number | null
  moisDepuisApport: number
  /** Fraction du produit de cession réinvestie dans une activité économique éligible (0-1). */
  reinvestissementPct: number
  moisDepuisCession: number
}

export interface VerifierReport150OBTerResultat {
  reportMaintenu: boolean
  /** PV dont le report tombe (déchéance) — l'imposition (PFU) est appliquée par l'intégrateur. */
  plusValueImposable: number
}

/**
 * Contrôle du report 150-0 B ter : si la holding cède les titres apportés moins de 3 ans
 * après l'apport, elle doit réinvestir ≥ 60 % du produit dans une activité économique
 * dans les 2 ans, sinon le report tombe et la PV redevient imposable.
 */
export function verifierReport150OBTer(
  input: VerifierReport150OBTerInput,
): VerifierReport150OBTerResultat {
  const regle = HOLDINGS.apportCession150OBTer
  const maintenu: VerifierReport150OBTerResultat = { reportMaintenu: true, plusValueImposable: 0 }
  if (input.cessionTitresApportesMois === null) return maintenu
  // Cession ≥ 3 ans après l'apport : report maintenu sans condition de réinvestissement.
  if (input.cessionTitresApportesMois >= regle.delaiCessionSansDecheanceAnnees * MOIS_PAR_AN) {
    return maintenu
  }
  // Cession < 3 ans : réinvestissement ≥ 60 % du produit dans le délai de 2 ans.
  if (input.reinvestissementPct >= regle.reinvestissementMinPct) return maintenu
  // APPROX : tant que le délai de réinvestissement court, le report est provisoirement
  // maintenu — la déchéance n'est constatée qu'à l'expiration du délai. Les autres causes
  // de fin de report (donation, transfert de domicile…) ne sont pas modélisées ;
  // `moisDepuisApport` est porté par le contrat d'appel pour l'intégrateur (chronologie)
  // mais la règle ne dépend que du mois de cession et du délai écoulé depuis. Voir LIMITES.md.
  if (input.moisDepuisCession >= regle.delaiReinvestissementAnnees * MOIS_PAR_AN) {
    return { reportMaintenu: false, plusValueImposable: Math.max(0, input.plusValueEnReport) }
  }
  return maintenu
}

// ---------------------------------------------------------------------------
// 2. Pacte Dutreil — art. 787 B CGI
// ---------------------------------------------------------------------------

export interface PacteDutreilInput {
  valeurTransmise: number
}

export interface PacteDutreilResultat {
  abattement: number
  baseImposable: number
}

/** Transmission sous pacte Dutreil : abattement de 75 % sur la valeur des titres transmis. */
export function pacteDutreil(input: PacteDutreilInput): PacteDutreilResultat {
  const valeur = Math.max(0, input.valeurTransmise)
  // APPROX : les engagements de conservation (2 ans collectif + 4 ans individuel) sont
  // supposés respectés — leur suivi et la remise en cause de l'abattement relèvent de
  // l'intégrateur ; le barème des DMTG n'est pas appliqué ici. Voir LIMITES.md.
  const abattement = valeur * HOLDINGS.pacteDutreil.abattement
  return { abattement, baseImposable: valeur - abattement }
}

// ---------------------------------------------------------------------------
// 3. Management fees — acte anormal de gestion
// ---------------------------------------------------------------------------

export interface ManagementFeesInput {
  montantAnnuel: number
  conventionEcrite: boolean
  prestationsReelles: boolean
  prixMarcheEstime: number
}

export interface ManagementFeesResultat {
  deductibles: boolean
  /** Probabilité de redressement en cas de contrôle, 0-1 (calibrage design). */
  risqueRedressement: number
}

// Paramètres de DESIGN (calibrage jeu) — l'acte anormal de gestion est une notion
// jurisprudentielle sans seuil chiffré légal : aucun de ces coefficients n'est une valeur légale.
const FEES_DESIGN = {
  ratioPrixMarcheMax: 1.5, // design — au-delà de 1,5× le prix de marché, surfacturation présumée
  risqueBase: 0.05, // design — aléa résiduel de contrôle même en règle
  risqueSansConvention: 0.6, // design — absence de convention écrite
  risqueSurfacturation: 0.7, // design — fees hors de proportion avec le prix de marché
  risquePrestationsFictives: 0.9, // design — prestations fictives, acte anormal caractérisé
} as const

/** Seuil de surfacturation des management fees (DESIGN, aligné sur `managementFees`) —
 * exporté pour que l'intégrateur réintègre la fraction EXCÉDENTAIRE en cas de redressement. */
export const FEES_RATIO_PRIX_MARCHE_MAX = FEES_DESIGN.ratioPrixMarcheMax

/**
 * Déductibilité des management fees facturés par la holding : exige une convention écrite,
 * des prestations réelles et un prix de marché (GROWTH_2026.holdings.managementFees.exigences).
 * Toute exigence manquante rend les fees non déductibles (acte anormal de gestion).
 */
export function managementFees(input: ManagementFeesInput): ManagementFeesResultat {
  // APPROX : la jurisprudence est réduite à trois causes binaires alignées sur les
  // exigences de l'annexe A13 ; le seuil de surfacturation (1,5×) et les coefficients de
  // risque sont des paramètres de design, pas des règles chiffrées. Voir LIMITES.md.
  const surfacturation =
    input.montantAnnuel > input.prixMarcheEstime * FEES_DESIGN.ratioPrixMarcheMax
  const risquesEncourus: number[] = []
  if (!input.conventionEcrite) risquesEncourus.push(FEES_DESIGN.risqueSansConvention)
  if (!input.prestationsReelles) risquesEncourus.push(FEES_DESIGN.risquePrestationsFictives)
  if (surfacturation) risquesEncourus.push(FEES_DESIGN.risqueSurfacturation)
  const deductibles = risquesEncourus.length === 0
  const risqueRedressement = deductibles ? FEES_DESIGN.risqueBase : Math.max(...risquesEncourus)
  return { deductibles, risqueRedressement }
}
