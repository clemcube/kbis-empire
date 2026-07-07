// P5 — M&A (acte IV) : génération de cibles, due diligence, négociation avec earn-out,
// garantie d'actif-passif (GAP), contrôle des concentrations, intégration post-acquisition.
// Moteur pur (R5/R6) : aucune mutation d'entrée, tout aléa passe par le Rng injecté, état
// 100 % sérialisable. Paramètres légaux : GROWTH_2026.ma (fenêtre d'activation de la GAP) et
// GROWTH_2026.holdings.controleConcentrations (seuils français, art. L430-2 C. com.) — R1.
// Les constantes locales ci-dessous sont du DESIGN pur, commentées une à une.

import { GROWTH_2026 } from '../../data/growth2026'
import type { Rng } from '../rng'
import { multiplesSectoriels } from '../finance/valuation'

// DESIGN — dispersion du prix demandé autour de la valorisation sectorielle : ± 20 % seedé.
const PRIX_DEMANDE_DISPERSION = 0.2
// DESIGN — chaque squelette (passif fiscal, litige prud'homal) est présent avec 30 % de proba.
const SQUELETTE_PROBA = 0.3
// DESIGN — montant d'un squelette : 5 à 25 % du prix demandé, seedé.
const SQUELETTE_MONTANT_PCT_MIN = 0.05
const SQUELETTE_MONTANT_PCT_MAX = 0.25
// DESIGN — due diligence : à budget nul l'audit ne révèle que ~40 % des squelettes ; la
// fiabilité croît linéairement jusqu'à ~90 % quand le budget atteint 1,5 % du prix demandé.
const DD_FIABILITE_MIN = 0.4
const DD_FIABILITE_MAX = 0.9
const DD_BUDGET_PLEIN_PCT_PRIX = 0.015
// DESIGN — un vendeur accepte toute offre ≥ 90 % de son prix demandé.
const NEGO_SEUIL_ACCEPTATION_PCT = 0.9
// DESIGN — earn-out : part différée plafonnée à 50 % du prix, versée sur 12 à 24 mois seedés.
const EARN_OUT_PCT_MAX = 0.5
const EARN_OUT_DUREE_MOIS_MIN = 12
const EARN_OUT_DUREE_MOIS_MAX = 24
// DESIGN — intégration post-acquisition : synergies créditées jusqu'à +30 % d'EBITDA combiné,
// choc de culture (0-1) détruisant jusqu'à 20 % — facteur borné de fait à [0,8 ; 1,3].
const SYNERGIES_PCT_MAX = 0.3
const CHOC_CULTURE_IMPACT_MAX = 0.2
// DESIGN — vivier de raisons sociales des cibles générées.
const NOMS_CIBLES: readonly string[] = [
  'Établissements Vairon & Fils',
  'Groupe Mandrin',
  'SAS Toloméa',
  'Ateliers de la Combe',
  'Sofidex Industries',
  'Maison Berthelin',
  'Novactis Services',
  'Compagnie du Roseau',
  'Ferronnerie Gadagne',
  'Almagest Solutions',
]

export interface CibleMA {
  id: string
  nom: string
  archetypeId: string
  ebitdaAnnuel: number
  prixDemande: number
  squelettesCaches: { passifFiscal?: number; litigePrudhomal?: number }
}

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(Math.max(valeur, min), max)
}

/**
 * Génère une cible d'acquisition seedée : EBITDA = celui du vendeur, prix demandé =
 * valorisation sectorielle (multiple de DESIGN de valuation.ts) dispersée de ± 20 %,
 * squelettes cachés (passif fiscal, litige prud'homal) présents chacun avec 30 % de proba
 * pour 5-25 % du prix. Ordre des tirages figé (déterminisme R6) : dispersion du prix,
 * passif fiscal (proba puis montant), litige prud'homal (proba puis montant), nom, id.
 */
export function genererCible(input: {
  rng: Rng
  archetypeId: string
  ebitdaVendeur: number
}): CibleMA {
  const prixDemande =
    input.ebitdaVendeur *
    multiplesSectoriels(input.archetypeId) *
    (1 + input.rng.range(-PRIX_DEMANDE_DISPERSION, PRIX_DEMANDE_DISPERSION))
  const squelettesCaches: CibleMA['squelettesCaches'] = {}
  if (input.rng.next() < SQUELETTE_PROBA) {
    squelettesCaches.passifFiscal =
      prixDemande * input.rng.range(SQUELETTE_MONTANT_PCT_MIN, SQUELETTE_MONTANT_PCT_MAX)
  }
  if (input.rng.next() < SQUELETTE_PROBA) {
    squelettesCaches.litigePrudhomal =
      prixDemande * input.rng.range(SQUELETTE_MONTANT_PCT_MIN, SQUELETTE_MONTANT_PCT_MAX)
  }
  const nom = input.rng.pick(NOMS_CIBLES)
  return {
    id: `cible-${input.rng.int(100_000, 999_999)}`,
    nom,
    archetypeId: input.archetypeId,
    ebitdaAnnuel: input.ebitdaVendeur,
    prixDemande,
    squelettesCaches,
  }
}

/**
 * Due diligence : la fiabilité de l'audit croît linéairement avec le budget, de
 * DD_FIABILITE_MIN (budget nul) à DD_FIABILITE_MAX (budget ≥ 1,5 % du prix demandé — DESIGN).
 * Chaque squelette caché est révélé indépendamment avec cette probabilité (seedé).
 */
export function dueDiligence(input: {
  cible: CibleMA
  budgetAudit: number
  rng: Rng
}): { squelettesReveles: string[]; fiabilite: number } {
  const budgetPlein = input.cible.prixDemande * DD_BUDGET_PLEIN_PCT_PRIX
  const avancement = budgetPlein > 0 ? clamp(input.budgetAudit / budgetPlein, 0, 1) : 1
  const fiabilite = DD_FIABILITE_MIN + avancement * (DD_FIABILITE_MAX - DD_FIABILITE_MIN)
  const squelettesReveles: string[] = []
  for (const [type, montant] of Object.entries(input.cible.squelettesCaches)) {
    if (montant !== undefined && montant > 0 && input.rng.next() < fiabilite) {
      squelettesReveles.push(type)
    }
  }
  return { squelettesReveles, fiabilite }
}

/**
 * Négociation : le vendeur accepte toute offre ≥ 90 % du prix demandé (DESIGN) — refus sec
 * en dessous (prixFinal 0, pas d'earn-out). L'earn-out (fraction du prix différée,
 * conditionnée aux résultats futurs) réduit le cash au closing : cashUpfront =
 * prixFinal × (1 − pct) ; sa durée est seedée dans les bornes de DESIGN 12-24 mois.
 */
export function negocierAcquisition(input: {
  cible: CibleMA
  offre: number
  earnOutPct?: number
  rng: Rng
}): {
  accepte: boolean
  prixFinal: number
  cashUpfront: number
  earnOut: { pct: number; dureeMois: number } | null
} {
  const accepte = input.offre >= input.cible.prixDemande * NEGO_SEUIL_ACCEPTATION_PCT
  if (!accepte) return { accepte: false, prixFinal: 0, cashUpfront: 0, earnOut: null }
  const pct = clamp(input.earnOutPct ?? 0, 0, EARN_OUT_PCT_MAX)
  const earnOut =
    pct > 0
      ? { pct, dureeMois: input.rng.int(EARN_OUT_DUREE_MOIS_MIN, EARN_OUT_DUREE_MOIS_MAX) }
      : null
  return { accepte: true, prixFinal: input.offre, cashUpfront: input.offre * (1 - pct), earnOut }
}

/**
 * Garantie d'actif-passif : un passif antérieur au closing révélé après coup est indemnisé
 * par le vendeur si la révélation tombe dans la fenêtre de garantie, à hauteur du passif
 * plafonné au pourcentage négocié du prix d'acquisition. La durée négociée est ramenée dans
 * la fenêtre légale de place GROWTH_2026.ma.gapActivationFenetreMois (12-36 mois).
 */
export function activerGarantieActifPassif(input: {
  passifRevele: number
  moisApresClosing: number
  gap: { plafondPctPrix: number; prixAcquisition: number; dureeMois: number }
}): { active: boolean; indemnisation: number } {
  const [fenetreMin, fenetreMax] = GROWTH_2026.ma.gapActivationFenetreMois
  const dureeEffective = clamp(input.gap.dureeMois, fenetreMin, fenetreMax)
  const active = input.passifRevele > 0 && input.moisApresClosing <= dureeEffective
  const indemnisation = active
    ? Math.min(input.passifRevele, input.gap.plafondPctPrix * input.gap.prixAcquisition)
    : 0
  return { active, indemnisation }
}

/**
 * Contrôle français des concentrations (seuils GROWTH_2026.holdings.controleConcentrations,
 * art. L430-2 C. com.) : notification à l'Autorité de la concurrence requise si le CA mondial
 * cumulé des parties excède 150 M€ ET qu'au moins deux parties réalisent chacune plus de
 * 50 M€ en France (seuils stricts).
 */
export function controleConcentrations(input: {
  caMondialCumule: number
  caFranceParties: number[]
}): { notificationRequise: boolean } {
  const seuils = GROWTH_2026.holdings.controleConcentrations
  const partiesAuDessus = input.caFranceParties.filter(
    (ca) => ca > seuils.caFranceParPartie,
  ).length
  return {
    notificationRequise:
      input.caMondialCumule > seuils.caMondialCumule && partiesAuDessus >= seuils.nbPartiesMin,
  }
}

/**
 * Intégration post-acquisition : facteur multiplicatif appliqué à l'EBITDA combiné —
 * 1 + synergies (clampées à SYNERGIES_PCT_MAX) − chocCulture (0-1) × CHOC_CULTURE_IMPACT_MAX.
 * Borné de fait à [1 − CHOC_CULTURE_IMPACT_MAX ; 1 + SYNERGIES_PCT_MAX] = [0,8 ; 1,3] (DESIGN).
 */
export function integrationPostAcquisition(input: {
  synergiesPct: number
  chocCulture: number
}): { facteurEbitdaCombine: number } {
  const synergies = clamp(input.synergiesPct, 0, SYNERGIES_PCT_MAX)
  const choc = clamp(input.chocCulture, 0, 1)
  return { facteurEbitdaCombine: 1 + synergies - choc * CHOC_CULTURE_IMPACT_MAX }
}
