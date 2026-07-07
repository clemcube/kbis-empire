// Simulateur de statut — cœur pédagogique de la Phase 0 : comparer au € près, pour UN MÊME
// projet, micro / micro + versement libératoire / EI au réel / EURL-IR / EURL-IS / SASU.
// Ce module ORCHESTRE les modules P1 (microSocial, tnsContribs, ir, is, dividends, acre) :
// il ne recode aucun barème, aucun taux (R1) et n'importe pas React (R5).
import type { CategorieFranchiseTVA, MicroCategorie } from '../types'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { calcMicroSocial, eligibleVersementLiberatoire } from '../fiscal/microSocial'
import { cotisationsTNS } from '../fiscal/tnsContribs'
import { irBareme } from '../fiscal/ir'
import { calcIS } from '../fiscal/is'
import { dividendesPFU, dividendesSARLGerantMajoritaire } from '../fiscal/dividends'
import { acreFacteurExoneration } from '../social/acre'

export interface ScenarioSimulation {
  caAnnuel: number
  chargesAnnuelles: number
  categorieMicro: MicroCategorie
  parts: number
  are: boolean
  acre: boolean
  remunerationNetteCibleAnnuelle?: number
  capitalSocial?: number
}

export type StatutSimule = 'MICRO' | 'MICRO_VL' | 'EI_REEL' | 'EURL_IR' | 'EURL_IS' | 'SASU'

export type CompatibiliteARE = 'MAINTIEN_INTEGRAL' | 'PARTIEL' | 'SANS_OBJET'

export interface ResultatStatut {
  statut: StatutSimule
  eligible: boolean
  motifIneligibilite: string | null
  cotisationsSociales: number
  impotRevenu: number
  impotSocietes: number
  prelevementsDividendes: number
  netEnPoche: number
  tauxPrelevementGlobal: number
  compatibiliteARE: CompatibiliteARE
  noteProtectionSociale: string
  alertes: string[]
}

// ————————————————— Paramètres de SIMULATION (design, pas des valeurs légales) —————————————————
// APPROX — seuil d'alerte « plafond micro approché » : 90 % du plafond (choix pédagogique).
const SEUIL_ALERTE_PLAFOND_MICRO = 0.9
// APPROX — à défaut de cible explicite, la rémunération nette du dirigeant est fixée à la moitié
// du bénéfice disponible (paramètre de simulation, pas une règle légale).
const PART_REMU_DEFAUT = 0.5
// APPROX — capital social par défaut du scénario société si non renseigné (usage courant).
const CAPITAL_SOCIAL_DEFAUT = 1_000
// La simulation porte sur le premier exercice : l'ACRE (12 mois légaux) couvre toute la période.
const MOIS_CREATION = 1
// Point fixe cotisations TNS : convergence < 1 €, borné (≥ 30 itérations contractuelles).
const ITERATIONS_POINT_FIXE_MAX = 60
const CONVERGENCE_EUROS = 1

const CATEGORIE_FRANCHISE_TVA: Record<MicroCategorie, CategorieFranchiseTVA> = {
  VENTES: 'VENTES',
  MEUBLE_TOURISME_NC: 'VENTES',
  SERVICES_BIC: 'SERVICES',
  BNC_SSI: 'SERVICES',
  BNC_CIPAV: 'SERVICES',
}

const NOTE_MICRO =
  'Micro-social : droits (retraite, indemnités journalières) proportionnels au chiffre ' +
  'd’affaires déclaré — chiffre d’affaires nul, droits nuls ; aucune assurance chômage.'
const NOTE_TNS =
  'Travailleur non salarié (SSI) : maladie et retraite financées par les cotisations, ' +
  'indemnités journalières limitées, aucune assurance chômage — les cotisations minimales ' +
  'valident des trimestres même à revenu faible.'
const NOTE_TNS_DIVIDENDES =
  NOTE_TNS +
  ' La fraction de dividendes soumise à cotisations TNS génère elle aussi des droits sociaux.'
const NOTE_ASSIMILE =
  'Assimilé salarié : protection du régime général (maladie, retraite, prévoyance) via le ' +
  'bulletin de paie — sans assurance chômage, et zéro rémunération signifie zéro droit acquis.'

function euros(montant: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(montant)
}

function tauxGlobal(netEnPoche: number, scenario: ScenarioSimulation): number {
  return 1 - netEnPoche / Math.max(scenario.caAnnuel - scenario.chargesAnnuelles, 1)
}

/**
 * Rétrécit la valeur `areZeroRemu` de la matrice LEGAL_FR_2026.statuts vers le type du
 * comparatif ('SELON_GERANCE' — SARL pluripersonnelle — n'apparaît pas dans les six lignes).
 */
function compatibiliteDepuisMatrice(valeur: string): CompatibiliteARE {
  if (valeur === 'MAINTIEN_INTEGRAL') return 'MAINTIEN_INTEGRAL'
  if (valeur === 'PARTIEL') return 'PARTIEL'
  return 'SANS_OBJET'
}

/** Alertes valables quel que soit le statut : franchise en base de TVA, arbitrage ARCE/ARE. */
function alertesCommunes(scenario: ScenarioSimulation): string[] {
  const alertes: string[] = []
  const franchise = LEGAL_FR_2026.tva.franchise[CATEGORIE_FRANCHISE_TVA[scenario.categorieMicro]]
  if (scenario.caAnnuel > franchise.majore) {
    alertes.push(
      `Chiffre d’affaires au-delà du seuil majoré de franchise en base (${euros(franchise.majore)}) : ` +
        'la TVA devient exigible dès le dépassement en cours d’année.',
    )
  } else if (scenario.caAnnuel > franchise.base) {
    alertes.push(
      `Chiffre d’affaires au-delà du seuil de franchise en base (${euros(franchise.base)}, ` +
        `toléré jusqu’à ${euros(franchise.majore)}) : préparez la facturation de la TVA.`,
    )
  }
  if (scenario.are && scenario.acre) {
    const tauxArce = Math.round(LEGAL_FR_2026.aidesCreateur.arce.tauxDuReliquat * 100)
    alertes.push(
      `L’ACRE ouvre droit à l’ARCE (capital de ${tauxArce} % du reliquat d’ARE), mais l’ARCE ` +
        'éteint le versement mensuel de l’ARE : capital ou maintien, il faut choisir.',
    )
  }
  return alertes
}

// ————————————————————————————— MICRO / MICRO + versement libératoire —————————————————————————————

function ligneMicro(scenario: ScenarioSimulation, versementLiberatoire: boolean): ResultatStatut {
  const { micro } = LEGAL_FR_2026
  const plafond = micro.plafondsCA[scenario.categorieMicro]
  const detail = calcMicroSocial({
    categorie: scenario.categorieMicro,
    ca: scenario.caAnnuel,
    acre: scenario.acre,
    versementLiberatoire,
  })
  const abattement = scenario.caAnnuel - detail.revenuImposable
  const rfrParPartApproxime = detail.revenuImposable / scenario.parts

  const sousPlafond = scenario.caAnnuel <= plafond
  let eligible = sousPlafond
  let motifIneligibilite: string | null = sousPlafond
    ? null
    : `Chiffre d’affaires (${euros(scenario.caAnnuel)}) au-delà du plafond micro de la ` +
      `catégorie (${euros(plafond)}) : le régime micro est fermé, place au réel.`
  if (versementLiberatoire && sousPlafond && !eligibleVersementLiberatoire(rfrParPartApproxime)) {
    eligible = false
    motifIneligibilite =
      `Revenu fiscal de référence approximé (${euros(rfrParPartApproxime)} par part) au-delà du ` +
      `seuil de ${euros(micro.versementLiberatoire.seuilRFRParPart)} par part : versement ` +
      'libératoire refusé, imposition au barème.'
  }

  const irBaremeMicro = irBareme({ revenuImposable: detail.revenuImposable, parts: scenario.parts })
  const impotRevenu = versementLiberatoire ? detail.versementLiberatoire : irBaremeMicro.impot
  const netEnPoche =
    scenario.caAnnuel -
    scenario.chargesAnnuelles -
    detail.cotisations -
    detail.cfp -
    detail.taxesConsulaires -
    impotRevenu

  const alertes = alertesCommunes(scenario)
  if (scenario.chargesAnnuelles > abattement) {
    alertes.push(
      `Charges réelles (${euros(scenario.chargesAnnuelles)}) supérieures à l’abattement ` +
        `forfaitaire (${euros(abattement)}) : en micro, l’administration ne veut pas voir vos ` +
        'factures — chaque euro de charge au-delà de l’abattement est imposé comme du revenu. ' +
        'Un régime réel les déduirait intégralement.',
    )
  }
  if (sousPlafond && scenario.caAnnuel >= plafond * SEUIL_ALERTE_PLAFOND_MICRO) {
    alertes.push(
      `Chiffre d’affaires à plus de ${Math.round(SEUIL_ALERTE_PLAFOND_MICRO * 100)} % du plafond ` +
        `micro (${euros(plafond)}) : ${micro.sortieRegimeApresAnneesDepassement} années civiles ` +
        'consécutives de dépassement et le régime bascule au réel.',
    )
  }
  if (versementLiberatoire) {
    alertes.push(
      'Éligibilité au versement libératoire appréciée sur un revenu fiscal de référence N-2 ' +
        'approximé par le revenu imposable du scénario (approximation assumée — LIMITES.md).',
    )
  }

  return {
    statut: versementLiberatoire ? 'MICRO_VL' : 'MICRO',
    eligible,
    motifIneligibilite,
    cotisationsSociales: detail.cotisations,
    impotRevenu,
    impotSocietes: 0,
    prelevementsDividendes: 0,
    netEnPoche,
    tauxPrelevementGlobal: tauxGlobal(netEnPoche, scenario),
    compatibiliteARE: scenario.are
      ? compatibiliteDepuisMatrice(LEGAL_FR_2026.statuts.MICRO.areZeroRemu)
      : 'SANS_OBJET',
    noteProtectionSociale: NOTE_MICRO,
    alertes,
  }
}

// ————————————————————————————— EI au réel / EURL à l'IR (TNS à l'IR) —————————————————————————————

/**
 * Point fixe amorti : revenu = bénéfice − cotisationsTNS(revenu). L'amortissement (pas de 1/2)
 * garantit la convergence même dans la zone de dégressivité ACRE (0,75 → 1 PASS), où la pente
 * de cotisationsTNS(revenu) peut dépasser 1.
 */
function pointFixeRevenuTNS(
  benefice: number,
  acre: boolean,
): { revenu: number; cotisations: number } {
  let revenu = benefice
  let cotisations = 0
  for (let i = 0; i < ITERATIONS_POINT_FIXE_MAX; i++) {
    const facteurAcre = acre
      ? acreFacteurExoneration({
          revenuAnnuelEstime: Math.max(0, revenu),
          moisDepuisCreation: MOIS_CREATION,
        })
      : 0
    cotisations = cotisationsTNS({ revenuNet: Math.max(0, revenu), facteurAcre }).total
    const residu = benefice - cotisations - revenu
    if (Math.abs(residu) < CONVERGENCE_EUROS) break
    revenu += residu / 2
  }
  return { revenu, cotisations }
}

function ligneTNSalIR(scenario: ScenarioSimulation, statut: 'EI_REEL' | 'EURL_IR'): ResultatStatut {
  const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
  const { revenu, cotisations } = pointFixeRevenuTNS(benefice, scenario.acre)
  const ir = irBareme({ revenuImposable: Math.max(0, revenu), parts: scenario.parts })
  const netEnPoche = revenu - ir.impot

  const alertes = alertesCommunes(scenario)
  alertes.push(
    'Impôt sur le revenu assis sur le bénéfice net de la totalité des cotisations TNS ' +
      '(la part de CSG non déductible n’est pas réintégrée — simplification, LIMITES.md).',
  )
  if (benefice <= 0) {
    alertes.push(
      'Bénéfice nul ou déficitaire : les cotisations TNS minimales restent dues — le réel ' +
        'protège vos trimestres de retraite, pas votre trésorerie.',
    )
  }
  if (statut === 'EURL_IR') {
    alertes.push(
      'L’EURL à associé unique personne physique relève de l’impôt sur le revenu PAR DÉFAUT, ' +
        'sans limite de durée (son option fiscale est l’IS) — l’option « IR pendant 5 exercices » ' +
        'ne concerne que les sociétés à l’IS par défaut : SASU, SAS, SARL.',
    )
  }

  return {
    statut,
    eligible: true,
    motifIneligibilite: null,
    cotisationsSociales: cotisations,
    impotRevenu: ir.impot,
    impotSocietes: 0,
    prelevementsDividendes: 0,
    netEnPoche,
    tauxPrelevementGlobal: tauxGlobal(netEnPoche, scenario),
    compatibiliteARE: scenario.are
      ? compatibiliteDepuisMatrice(
          LEGAL_FR_2026.statuts[statut === 'EI_REEL' ? 'EI_REEL' : 'EURL'].areZeroRemu,
        )
      : 'SANS_OBJET',
    noteProtectionSociale: NOTE_TNS,
    alertes,
  }
}

// ————————————————————————————— EURL à l'IS (gérant associé unique TNS) —————————————————————————————

function ligneEURLIS(scenario: ScenarioSimulation): ResultatStatut {
  const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
  const remuNette =
    scenario.remunerationNetteCibleAnnuelle ??
    Math.max(0, Math.min(benefice * PART_REMU_DEFAUT, benefice))
  const facteurAcreRemu = scenario.acre
    ? acreFacteurExoneration({ revenuAnnuelEstime: remuNette, moisDepuisCreation: MOIS_CREATION })
    : 0
  // Cotisations TNS assises sur la rémunération nette perçue (convention du moteur P1 : la CSG
  // sur « revenu + cotisations » est déjà gérée dans cotisationsTNS — pas de circularité).
  const cotisationsRemu = cotisationsTNS({ revenuNet: remuNette, facteurAcre: facteurAcreRemu }).total

  const resultatImposable = benefice - remuNette - cotisationsRemu
  const is = calcIS({ benefice: resultatImposable, pmeEligible: true })
  const dividende = Math.max(0, resultatImposable - is.impot)
  const ventilation = dividendesSARLGerantMajoritaire({
    capital: scenario.capitalSocial ?? CAPITAL_SOCIAL_DEFAUT,
    dividende,
  })
  const pfu = dividendesPFU(ventilation.fractionPFU)

  // Fraction > 10 % du capital : cotisations TNS additionnelles au marginal, puis IR au barème
  // marginal sur cette fraction (sans abattement ni option PFU — simplification, LIMITES.md).
  const facteurAcreElargi = scenario.acre
    ? acreFacteurExoneration({
        revenuAnnuelEstime: remuNette + ventilation.fractionTNS,
        moisDepuisCreation: MOIS_CREATION,
      })
    : 0
  const cotisationsSupplementaires =
    ventilation.fractionTNS > 0
      ? cotisationsTNS({
          revenuNet: remuNette + ventilation.fractionTNS,
          facteurAcre: facteurAcreElargi,
        }).total - cotisationsRemu
      : 0
  const irRemuSeule = irBareme({ revenuImposable: Math.max(0, remuNette), parts: scenario.parts })
  const irTotal = irBareme({
    revenuImposable: Math.max(0, remuNette) + ventilation.fractionTNS,
    parts: scenario.parts,
  })
  const irFractionTNS = irTotal.impot - irRemuSeule.impot

  const dividendesNets =
    pfu.net + ventilation.fractionTNS - cotisationsSupplementaires - irFractionTNS
  const netEnPoche = remuNette - irRemuSeule.impot + dividendesNets

  const alertes = alertesCommunes(scenario)
  if (scenario.remunerationNetteCibleAnnuelle === undefined) {
    alertes.push(
      'Rémunération nette du gérant fixée par défaut à la moitié du bénéfice — paramètre de ' +
        'simulation, pas une règle légale : ajustez la cible pour arbitrer rémunération/dividendes.',
    )
  }
  if (ventilation.fractionTNS > 0) {
    alertes.push(
      `Dividendes au-delà de ${euros(ventilation.seuil)} (fraction du capital et comptes ` +
        'courants) : cotisations TNS additionnelles et impôt au barème sur cette fraction, ' +
        'sans abattement ni option au prélèvement forfaitaire (simplification — LIMITES.md).',
    )
  }
  if (resultatImposable < 0) {
    alertes.push(
      'Le bénéfice ne couvre pas la rémunération cible et ses cotisations : résultat ' +
        'déficitaire, aucun dividende distribuable.',
    )
  }
  alertes.push(
    'Taux réduit d’impôt sur les sociétés supposé acquis (capital entièrement libéré et ' +
      'détention par des personnes physiques).',
  )

  return {
    statut: 'EURL_IS',
    eligible: true,
    motifIneligibilite: null,
    cotisationsSociales: cotisationsRemu + cotisationsSupplementaires,
    impotRevenu: irTotal.impot,
    impotSocietes: is.impot,
    prelevementsDividendes: pfu.prelevements,
    netEnPoche,
    tauxPrelevementGlobal: tauxGlobal(netEnPoche, scenario),
    compatibiliteARE: scenario.are
      ? compatibiliteDepuisMatrice(LEGAL_FR_2026.statuts.EURL.areZeroRemu)
      : 'SANS_OBJET',
    noteProtectionSociale: NOTE_TNS_DIVIDENDES,
    alertes,
  }
}

// ————————————————————————————— SASU (président assimilé salarié, IS) —————————————————————————————

function ligneSASU(scenario: ScenarioSimulation): ResultatStatut {
  const benefice = scenario.caAnnuel - scenario.chargesAnnuelles
  const remuNette =
    scenario.remunerationNetteCibleAnnuelle ??
    (scenario.are ? 0 : Math.max(0, Math.min(benefice * PART_REMU_DEFAUT, benefice)))
  const cotisations = remuNette * LEGAL_FR_2026.assimileSalarie.chargesSurNetDefaut

  const resultatImposable = benefice - remuNette - cotisations
  const is = calcIS({ benefice: resultatImposable, pmeEligible: true })
  const dividende = Math.max(0, resultatImposable - is.impot)
  const pfu = dividendesPFU(dividende)
  const ir = irBareme({ revenuImposable: Math.max(0, remuNette), parts: scenario.parts })
  const netEnPoche = remuNette - ir.impot + pfu.net

  const remuNulle = remuNette === 0
  const compatibiliteARE: CompatibiliteARE = !scenario.are
    ? 'SANS_OBJET'
    : remuNulle
      ? compatibiliteDepuisMatrice(LEGAL_FR_2026.statuts.SASU.areZeroRemu)
      : 'PARTIEL'

  const alertes = alertesCommunes(scenario)
  if (scenario.are && remuNulle) {
    alertes.push(
      'Zéro rémunération = maintien intégral de l’ARE : l’assimilé salarié sans bulletin de ' +
        'paie ne cotise pas et conserve toute son allocation — la stratégie classique de la ' +
        'première année en SASU.',
    )
  }
  if (remuNette > 0) {
    alertes.push(
      'Impôt sur le revenu calculé sur la rémunération nette, sans l’abattement forfaitaire ' +
        'pour frais professionnels des salariés (non modélisé) : impôt légèrement surestimé.',
    )
    alertes.push(
      'Cotisations d’assimilé salarié estimées via le paramètre calibré « charges sur net » ' +
        '(approximation de la fiche de paie complète — LIMITES.md).',
    )
  }
  if (scenario.acre && remuNette > 0) {
    alertes.push(
      'L’exonération ACRE de l’assimilé salarié n’est pas modélisée : cotisations affichées ' +
        'sans ACRE (approximation prudente — LIMITES.md).',
    )
  }
  alertes.push(
    'Taux réduit d’impôt sur les sociétés supposé acquis (capital entièrement libéré et ' +
      'détention par des personnes physiques).',
  )

  return {
    statut: 'SASU',
    eligible: true,
    motifIneligibilite: null,
    cotisationsSociales: cotisations,
    impotRevenu: ir.impot,
    impotSocietes: is.impot,
    prelevementsDividendes: pfu.prelevements,
    netEnPoche,
    tauxPrelevementGlobal: tauxGlobal(netEnPoche, scenario),
    compatibiliteARE,
    noteProtectionSociale: NOTE_ASSIMILE,
    alertes,
  }
}

// ————————————————————————————————————— Entrées publiques —————————————————————————————————————

/** Les six lignes du comparatif, dans l'ordre pédagogique : du plus simple au plus structuré. */
export function simulerStatuts(scenario: ScenarioSimulation): ResultatStatut[] {
  return [
    ligneMicro(scenario, false),
    ligneMicro(scenario, true),
    ligneTNSalIR(scenario, 'EI_REEL'),
    ligneTNSalIR(scenario, 'EURL_IR'),
    ligneEURLIS(scenario),
    ligneSASU(scenario),
  ]
}

/** Net en poche maximal parmi les statuts éligibles (tous les statuts si aucun n'est éligible). */
export function meilleurStatut(resultats: ResultatStatut[]): ResultatStatut {
  const eligibles = resultats.filter((r) => r.eligible)
  const candidats = eligibles.length > 0 ? eligibles : resultats
  return candidats.reduce((meilleur, r) => (r.netEnPoche > meilleur.netEnPoche ? r : meilleur))
}
