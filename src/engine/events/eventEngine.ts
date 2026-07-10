// Moteur d'événements (actes I-V) — tirage pondéré déterministe et application pure des effets.
// Règle R5 : fonctions pures, zéro effet de bord, toute stochasticité passe par le Rng fourni,
// aucune mutation des entrées (les états retournés sont de nouveaux objets).
// Règle R1 : les seules valeurs légales référencées viennent de LEGAL_FR_2026 / COUNTRIES_2026 ;
// les paramètres de DESIGN du tirage (probabilités, seuils d'acte) vivent dans src/data/events.ts.

import type { Rng } from '../rng'
import type { MoisDeJeu } from '../types'
import type { EtatPartie, LigneFlux, RegimeTVAEtat } from '../sim/state'
import type { Directeur, PosteDirecteur } from '../org/orgchart'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { COUNTRIES_2026, type CodePays } from '../../data/countries2026'
import { TIRAGE_EVENEMENTS } from '../../data/events'
import { LIBELLE_REDRESSEMENT_URSSAF } from '../sim/achievements'

// ————————————————————————————————— Types —————————————————————————————————

/**
 * Extension acte III de l'état de partie — champs OPTIONNELS pour rester compatible avec
 * les sauvegardes et les appels P2/P3 (un EtatPartie nu est un EtatEvenements valide).
 * Tout reste du JSON pur (sérialisable tel quel).
 */
export interface ExtensionEtatActe3 {
  /** Climat social 0-100 (absent = CLIMAT_SOCIAL_DEFAUT). Mémoire longue des choix sociaux. */
  climatSocial?: number
  /** Directeurs en poste (organigramme acte III — engine/org/orgchart). */
  directeurs?: Directeur[]
}

/**
 * Vue MINIMALE et structurelle d'une acquisition (acte IV) — le module M&A (engine/group)
 * porte le type complet ; l'effet GAP_ACTIVEE n'a besoin que de ces champs. Tout type
 * d'acquisition de l'intégrateur qui expose `id` reste assignable.
 */
export interface AcquisitionEvenements {
  id: string
  /** Fraction du prix d'acquisition révélée en passif caché (GAP) — cumulée, consommée par le module M&A. */
  passifRevelePct?: number
}

/** Guerre des prix en cours : multiplicateur appliqué aux prix des CONCURRENTS tant que moisFin > mois courant. */
export interface GuerreDesPrixActive {
  facteurPrixConcurrents: number
  moisFin: MoisDeJeu
}

/**
 * Extension acte IV de l'état de partie — champs OPTIONNELS (compat sauvegardes P2-P4).
 * Ce sont des SIGNAUX posés par les événements et consommés par l'intégrateur P5
 * (turnResolver / engine/group) ; sans intégrateur, seules les alertes sont visibles.
 */
export interface ExtensionEtatActe4 {
  /** Le banquier d'affaires a signalé une cible : l'intégrateur génère le dossier M&A au tour suivant. */
  cibleMASignalee?: boolean
  /** Un test de covenant est FORCÉ à la clôture du tour (bris de covenant — pool bancaire). */
  covenantTestForce?: boolean
  /** Un jugement de cession vient d'ouvrir UNE fenêtre de reprise à la barre (événement
   * `reprise-a-la-barre`) — flag consommé par la décision `reprendreALaBarre` du turnResolver. */
  repriseALaBarreDisponible?: boolean
  /** Acquisitions du groupe, la plus récente en dernier (vue structurelle — voir AcquisitionEvenements). */
  acquisitions?: AcquisitionEvenements[]
  /**
   * Filiales détenues — sert de défaut au filtre `groupeRequis` quand le tirage ne reçoit pas
   * `groupe`. Le champ optionnel `pays` (code A15 — posé par l'intégrateur P6) sert de défaut
   * au filtre `filialesEtrangeresRequises` (acte V) ; les états P5 (sans pays) dérivent false.
   */
  filiales?: { id: string; pays?: string }[]
  /** Guerre des prix active (GUERRE_DES_PRIX) — la plus récente remplace la précédente (design). */
  guerreDesPrix?: GuerreDesPrixActive
}

/** Choc de change actif sur un pays : multiplicateur des flux CONVERTIS de ce pays tant que moisFin > mois courant. */
export interface ChocChangeActif {
  pays: CodePays
  facteur: number
  moisFin: MoisDeJeu
}

/** Embargo / sanctions export actifs sur un pays : les flux avec ce pays sont suspendus tant que moisFin > mois courant. */
export interface EmbargoActif {
  pays: CodePays
  moisFin: MoisDeJeu
}

/**
 * Extension acte V de l'état de partie — champs OPTIONNELS, JSON purs (compat sauvegardes
 * P2-P5). Ce sont des SIGNAUX posés par les événements et consommés par l'intégrateur P6
 * (turnResolver / module international) ; sans intégrateur, seules les alertes sont visibles.
 */
export interface ExtensionEtatActe5 {
  /** Une OPA hostile est lancée sur le capital — l'issue (défense, surenchère, perte de contrôle) se joue au lot P6. */
  opaHostileEnCours?: boolean
  /** Le conseil d'administration exige la publication d'un avertissement sur résultats au marché. */
  profitWarningExige?: boolean
  /** Contrôle de l'imposition minimale mondiale (Pilier 2) engagé — le top-up est calculé par le moteur P6 (INTL_2026). */
  controlePilier2?: boolean
  /** Contrôle des prix de transfert engagé — réintégrations et pénalités calculées par le moteur P6 (INTL_2026). */
  controlePrixTransfert?: boolean
  /** Chocs de change actifs — un nouveau choc sur le MÊME pays remplace le précédent (design), les pays coexistent. */
  chocsChange?: ChocChangeActif[]
  /** Embargos / sanctions export actifs — même règle de remplacement par pays. */
  embargos?: EmbargoActif[]
}

export type EtatEvenements = EtatPartie & ExtensionEtatActe3 & ExtensionEtatActe4 & ExtensionEtatActe5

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
  // ————— Effets acte III (P4) —————
  | { type: 'CLIMAT_SOCIAL_DELTA'; delta: number }
  | { type: 'GREVE'; joursParMois: number; moisDuree: number }
  | { type: 'DEPART_DIRECTEUR'; poste: PosteDirecteur }
  | { type: 'SUBVENTION'; libelle: string; montant: number }
  | { type: 'AUDIT_CAC' }
  // ————— Effets acte IV (P5) —————
  | { type: 'CIBLE_MA_SURGIT' }
  | { type: 'GAP_ACTIVEE'; passifPct: number }
  | { type: 'BRIS_COVENANT_TEST' }
  | { type: 'GUERRE_DES_PRIX'; facteurPrixConcurrents: number; moisDuree: number }
  // ————— Effets acte V (P8 amorce — signaux consommés par l'intégrateur P6) —————
  | { type: 'OPA_HOSTILE_LANCEE' }
  | { type: 'PROFIT_WARNING_EXIGE' }
  | { type: 'CONTROLE_PILIER2' }
  | { type: 'CONTROLE_PRIX_TRANSFERT' }
  | { type: 'CHOC_CHANGE'; pays: CodePays; facteur: number; moisDuree: number }
  | { type: 'EMBARGO_PAYS'; pays: CodePays; moisDuree: number }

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
    /** Effectif minimal (salariés) requis pour que l'événement soit éligible (acte III). */
    effectifMin?: number
    /** L'événement exige un GROUPE constitué (holding/filiales) — filtré par le paramètre `groupe` du tirage (acte IV). */
    groupeRequis?: boolean
    /** L'événement exige au moins une filiale HORS de France — filtré par `filialesEtrangeres` du tirage (acte V). */
    filialesEtrangeresRequises?: boolean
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

// Climat social par défaut quand l'état ne le porte pas encore (design — partie qui démarre
// sans historique social : ni euphorie ni fronde).
const CLIMAT_SOCIAL_DEFAUT = 70

// Résolution AUDIT_CAC (design) : sous ce score de légalité OU en présence d'irrégularités
// traçables, le commissaire aux comptes certifie AVEC RÉSERVES ; sinon certification sans
// réserve, qui assainit légèrement le dossier.
const AUDIT_CAC_SEUIL_SCORE_RESERVES = 60
const AUDIT_CAC_SCORE_RESERVES = -5
const AUDIT_CAC_SCORE_CERTIFICATION = 2

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

function cleMoisCourant(etat: EtatPartie): string {
  return `${etat.meta.annee}-${String(etat.meta.moisCalendaire).padStart(2, '0')}`
}

// Code du pays domestique (convention du projet, pas une valeur légale) : une filiale sans
// pays renseigné ou domiciliée en France ne compte pas comme filiale ÉTRANGÈRE.
const PAYS_DOMESTIQUE = 'FR'

/**
 * Acte dérivé de l'effectif (approximation P2, fallback P4-P6 — l'acte RÉEL de la partie vient
 * de sim/acte.ts et se passe en paramètre) : < seuilEffectifActe2 → acte 1 ;
 * < seuilEffectifActe3 → acte 2 ; < seuilEffectifActe4 → acte 3 ;
 * < seuilEffectifActe5 → acte 4 ; sinon acte 5.
 */
function acteDeriveDeLEffectif(effectif: number): number {
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe2) return 1
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe3) return 2
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe4) return 3
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe5) return 4
  return 5
}

// ————————————————————————————————— Tirage —————————————————————————————————

function poidsEffectif(
  def: EvenementDef,
  multPoidsNegatifs: number,
  multPoidsParId?: Readonly<Record<string, number>>,
): number {
  return def.poids * (def.negatif ? multPoidsNegatifs : 1) * (multPoidsParId?.[def.id] ?? 1)
}

function tiragePondere(
  pool: EvenementDef[],
  rng: Rng,
  multPoidsNegatifs: number,
  multPoidsParId?: Readonly<Record<string, number>>,
): EvenementDef {
  const total = pool.reduce(
    (somme, def) => somme + poidsEffectif(def, multPoidsNegatifs, multPoidsParId),
    0,
  )
  let curseur = rng.next() * total
  for (const def of pool) {
    curseur -= poidsEffectif(def, multPoidsNegatifs, multPoidsParId)
    if (curseur <= 0) return def
  }
  return pool[pool.length - 1]!
}

/**
 * Tire 0 à 2 événements du mois (pondérés, sans doublon), après filtrage par tags.
 * Un événement dont `dateExacte` correspond au mois calendaire courant est TOUJOURS tiré.
 * `effectif` (optionnel, compat P2/P3) : effectif retenu pour le filtre `effectifMin` —
 * à défaut, le nombre de salariés de l'état.
 * `acte` (optionnel, P4) : acte RÉEL de la partie (sim/acte.ts — une levée de fonds fait
 * passer en acte 3 sans franchir les 50) — à défaut, dérivé de l'effectif.
 * `groupe` (optionnel, P5) : la partie a un groupe constitué (holding/filiales) — filtre le
 * tag `groupeRequis`. À défaut, dérivé de l'état (`filiales` non vide) ; l'intégrateur P5
 * passe la valeur RÉELLE.
 * `filialesEtrangeres` (optionnel, P8/P6) : la partie a au moins une filiale hors de France —
 * filtre le tag `filialesEtrangeresRequises`. À défaut, dérivé de l'état (une filiale dont le
 * champ optionnel `pays` diffère du pays domestique) ; l'intégrateur P6 passe la valeur RÉELLE.
 */
export function tirerEvenements(input: {
  etat: EtatPartie
  defs: EvenementDef[]
  rng: Rng
  multPoidsNegatifs: number
  effectif?: number
  acte?: number
  groupe?: boolean
  /** P5bis — multiplicateur de poids CIBLÉ par id d'événement (récidive déclarative du
   * Guichet réel : ctrl-urssaf / ctrl-fiscal pèsent plus tant que la fenêtre reste chargée). */
  multPoidsParId?: Readonly<Record<string, number>>
  filialesEtrangeres?: boolean
}): EvenementDef[] {
  const { etat, defs, rng, multPoidsNegatifs, multPoidsParId } = input
  const effectif = input.effectif ?? etat.salaries.length
  const acte = input.acte ?? acteDeriveDeLEffectif(effectif)
  const groupe = input.groupe ?? (((etat as EtatEvenements).filiales?.length ?? 0) > 0)
  const filialesEtrangeres =
    input.filialesEtrangeres ??
    ((etat as EtatEvenements).filiales?.some(
      (filiale) => filiale.pays !== undefined && filiale.pays !== PAYS_DOMESTIQUE,
    ) ??
      false)
  const cleMois = cleMoisCourant(etat)

  const eligibles = defs.filter((def) => {
    if (!def.tags.actes.includes(acte)) return false
    if (def.tags.groupeRequis === true && !groupe) return false
    if (def.tags.filialesEtrangeresRequises === true && !filialesEtrangeres) return false
    if (def.tags.archetypes !== undefined && !def.tags.archetypes.includes(etat.entreprise.archetypeId)) return false
    if (def.tags.scoreLegaliteMax !== undefined && etat.scoreLegalite > def.tags.scoreLegaliteMax) return false
    if (def.tags.regimesTVA !== undefined && !def.tags.regimesTVA.includes(etat.entreprise.regimeTVA)) return false
    if (def.tags.dateExacte !== undefined && def.tags.dateExacte !== cleMois) return false
    if (def.tags.effectifMin !== undefined && effectif < def.tags.effectifMin) return false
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
    const tire = tiragePondere(pool, rng, multPoidsNegatifs, multPoidsParId)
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
 * `alertes` : messages à remonter dans le rapport mensuel (réserves d'audit…) — champ
 * additionnel, les appelants P2/P3 qui déstructurent { etat, lignes } restent valides.
 */
export function appliquerEffets(input: {
  etat: EtatEvenements
  effets: EffetEvenement[]
  rng: Rng
  evenementId?: string
}): { etat: EtatEvenements; lignes: LigneFlux[]; alertes: string[] } {
  const etat = structuredClone(input.etat)
  const lignes: LigneFlux[] = []
  const alertes: string[] = []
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
          lignes.push({ libelle: LIBELLE_REDRESSEMENT_URSSAF, montant: -redressement })
        }
        break
      }
      case 'CONTROLE_FISCAL': {
        // APPROX — impôt éludé sur le CA dissimulé approximé au taux normal d'IS,
        // quel que soit le régime réel d'imposition. P5bis : l'IS éludé par sous-déclaration
        // du solde (Guichet réel, irregularites.isElude) rejoint l'assiette du redressement.
        const impotElude = etat.irregularites.caDissimule * LEGAL_FR_2026.is.tauxNormal
        const base = etat.irregularites.tvaEludee + impotElude + (etat.irregularites.isElude ?? 0)
        if (base <= 0) {
          appliquerControleBlanc(etat)
        } else {
          const redressement = montantRedressement(base)
          etat.treso -= redressement
          etat.irregularites.tvaEludee = 0
          etat.irregularites.caDissimule = 0
          etat.irregularites.isElude = 0
          lignes.push({ libelle: 'Redressement fiscal — majorations et intérêts de retard', montant: -redressement })
        }
        break
      }
      case 'CLIMAT_SOCIAL_DELTA': {
        etat.climatSocial = clamp((etat.climatSocial ?? CLIMAT_SOCIAL_DEFAUT) + effet.delta, 0, 100)
        break
      }
      case 'GREVE': {
        // APPROX — granularité mensuelle du moteur : les jours de grève sont traduits en
        // effet actif CAPACITE_MULT de facteur 1 − jours/30 (borné [0, 1]) pendant moisDuree.
        const facteur = clamp(1 - effet.joursParMois / JOURS_PAR_MOIS_DE_JEU, 0, 1)
        etat.effetsActifs.push({
          evenementId: origine,
          type: 'CAPACITE_MULT',
          facteur,
          moisFin: etat.meta.mois + effet.moisDuree,
        })
        break
      }
      case 'DEPART_DIRECTEUR': {
        // Retire le directeur du poste s'il existe — sans organigramme (état P2/P3), no-op.
        if (etat.directeurs !== undefined) {
          etat.directeurs = etat.directeurs.filter((directeur) => directeur.poste !== effet.poste)
        }
        break
      }
      case 'SUBVENTION': {
        etat.treso += effet.montant
        lignes.push({ libelle: effet.libelle, montant: effet.montant })
        break
      }
      case 'AUDIT_CAC': {
        // Certification avec réserves si le dossier est douteux (score de légalité sous le
        // seuil de design) OU si des irrégularités traçables subsistent ; sinon certification
        // sans réserve, qui crédibilise légèrement le dossier.
        const irregularitesTotales =
          etat.irregularites.cotisationsEludees +
          etat.irregularites.tvaEludee +
          etat.irregularites.caDissimule
        if (etat.scoreLegalite < AUDIT_CAC_SEUIL_SCORE_RESERVES || irregularitesTotales > 0) {
          etat.scoreLegalite = clamp(etat.scoreLegalite + AUDIT_CAC_SCORE_RESERVES, 0, 100)
          alertes.push(
            'Audit du commissaire aux comptes : certification AVEC RÉSERVES — le rapport, transmis au greffe, mentionne des points « appelant votre vigilance ».',
          )
        } else {
          etat.scoreLegalite = clamp(etat.scoreLegalite + AUDIT_CAC_SCORE_CERTIFICATION, 0, 100)
        }
        break
      }
      case 'CIBLE_MA_SURGIT': {
        // Signal pur : l'intégrateur P5 (engine/group) génère le dossier de cible au tour
        // suivant à partir du flag. L'alerte garantit un retour joueur même sans intégrateur.
        etat.cibleMASignalee = true
        alertes.push(
          'Votre banquier d’affaires confirme avoir identifié une cible d’acquisition « présentant un profil de complémentarité remarquable ». Le dossier vous sera présenté au prochain tour.',
        )
        break
      }
      case 'GAP_ACTIVEE': {
        // Un passif antérieur à la cession se révèle sur la DERNIÈRE acquisition : on le marque
        // sur l'état (fraction du prix, cumulée) — l'indemnisation au titre de la garantie
        // d'actif-passif est résolue par le module M&A (fenêtre GROWTH_2026.ma).
        const acquisitions = etat.acquisitions
        const derniere = acquisitions !== undefined ? acquisitions[acquisitions.length - 1] : undefined
        if (derniere !== undefined) {
          derniere.passifRevelePct = (derniere.passifRevelePct ?? 0) + effet.passifPct
          alertes.push(
            'Garantie d’actif-passif : un passif antérieur à la cession se révèle sur votre dernière acquisition. La mise en œuvre de la garantie est engagée auprès du cédant.',
          )
        } else {
          alertes.push(
            'Garantie d’actif-passif invoquée sans acquisition au bilan : votre avocat classe le dossier sans suite, non sans facturer l’ouverture de celui-ci.',
          )
        }
        break
      }
      case 'BRIS_COVENANT_TEST': {
        // Force une vérification de covenant à la clôture du tour (consommée par l'intégrateur LBO).
        etat.covenantTestForce = true
        alertes.push(
          'Le pool bancaire exige un calcul contradictoire de vos ratios : le covenant sera testé à la clôture de ce tour.',
        )
        break
      }
      case 'GUERRE_DES_PRIX': {
        // Les concurrents baissent leurs prix : multiplicateur sur LEURS prix, borné dans le
        // temps. Design : une nouvelle guerre des prix remplace la précédente (le fonds le plus
        // agressif donne le ton) — pas de cumul multiplicatif.
        etat.guerreDesPrix = {
          facteurPrixConcurrents: effet.facteurPrixConcurrents,
          moisFin: etat.meta.mois + effet.moisDuree,
        }
        break
      }
      case 'OPA_HOSTILE_LANCEE': {
        // Signal pur : l'issue de l'OPA (défense, surenchère, perte de contrôle) se joue dans
        // le moteur au lot P6. L'alerte garantit un retour joueur même sans intégrateur.
        etat.opaHostileEnCours = true
        alertes.push(
          'Une offre publique d’acquisition HOSTILE est déposée sur votre capital : le seuil de dépôt obligatoire est franchi. Le conseil d’administration siège désormais en continu — l’issue se jouera dans les prochains tours.',
        )
        break
      }
      case 'PROFIT_WARNING_EXIGE': {
        etat.profitWarningExige = true
        alertes.push(
          'Le conseil d’administration exige la publication d’un avertissement sur résultats : l’information devra être communiquée au marché dans les délais et les formes prescrits.',
        )
        break
      }
      case 'CONTROLE_PILIER2': {
        // Signal pur : le calcul de l'impôt complémentaire (top-up sur le TEI minimal de
        // INTL_2026.pilier2) appartient au moteur P6, juridiction par juridiction.
        etat.controlePilier2 = true
        alertes.push(
          'Contrôle au titre de l’imposition minimale mondiale (Pilier 2) : le taux effectif d’imposition de chacune de vos juridictions sera examiné, et tout écart donnera lieu à impôt complémentaire.',
        )
        break
      }
      case 'CONTROLE_PRIX_TRANSFERT': {
        // Signal pur : les réintégrations (bornes de pleine concurrence INTL_2026.prixTransfert)
        // sont calculées par le moteur P6.
        etat.controlePrixTransfert = true
        alertes.push(
          'Contrôle des prix de transfert engagé : la politique intragroupe sera confrontée aux comparables de pleine concurrence, flux par flux.',
        )
        break
      }
      case 'CHOC_CHANGE': {
        // Design : un nouveau choc sur le MÊME pays remplace le précédent (pas de cumul) ;
        // les chocs sur des pays différents coexistent. Le facteur s'applique aux flux
        // convertis du pays — consommé par le module international P6 via facteurChocChange.
        const chocs = (etat.chocsChange ?? []).filter((choc) => choc.pays !== effet.pays)
        chocs.push({ pays: effet.pays, facteur: effet.facteur, moisFin: etat.meta.mois + effet.moisDuree })
        etat.chocsChange = chocs
        alertes.push(
          `Choc de change — ${COUNTRIES_2026[effet.pays].nom} : les flux convertis de cette zone sont affectés pendant ${effet.moisDuree} mois.`,
        )
        break
      }
      case 'EMBARGO_PAYS': {
        // Même règle de remplacement par pays. La suspension effective des flux export est
        // appliquée par le module international P6 via embargoActif.
        const embargos = (etat.embargos ?? []).filter((embargo) => embargo.pays !== effet.pays)
        embargos.push({ pays: effet.pays, moisFin: etat.meta.mois + effet.moisDuree })
        etat.embargos = embargos
        alertes.push(
          `Mesures restrictives — ${COUNTRIES_2026[effet.pays].nom} : les flux avec ce pays sont suspendus pendant ${effet.moisDuree} mois.`,
        )
        break
      }
    }
  }

  return { etat, lignes, alertes }
}

// ————————————————————————————————— Effets temporisés —————————————————————————————————

/**
 * Retire les effets multiplicateurs arrivés à échéance (moisFin ≤ mois courant), guerre des
 * prix, chocs de change et embargos compris. Pur — générique pour préserver les extensions
 * d'état des appelants P4-P6.
 */
export function purgerEffetsExpires<T extends EtatPartie>(etat: T): T {
  const purge: T = { ...etat, effetsActifs: etat.effetsActifs.filter((effet) => effet.moisFin > etat.meta.mois) }
  const vue = purge as EtatEvenements
  if (vue.guerreDesPrix !== undefined && vue.guerreDesPrix.moisFin <= etat.meta.mois) {
    delete vue.guerreDesPrix
  }
  if (vue.chocsChange !== undefined) {
    const chocsRestants = vue.chocsChange.filter((choc) => choc.moisFin > etat.meta.mois)
    if (chocsRestants.length === 0) delete vue.chocsChange
    else vue.chocsChange = chocsRestants
  }
  if (vue.embargos !== undefined) {
    const embargosRestants = vue.embargos.filter((embargo) => embargo.moisFin > etat.meta.mois)
    if (embargosRestants.length === 0) delete vue.embargos
    else vue.embargos = embargosRestants
  }
  return purge
}

/**
 * Facteur de choc de change actif pour un pays (1 si aucun choc en cours) — appliqué aux flux
 * CONVERTIS de ce pays par le module international de l'intégrateur P6.
 */
export function facteurChocChange(etat: EtatPartie, pays: CodePays): number {
  const chocs = (etat as EtatEvenements).chocsChange
  const actif = chocs?.find((choc) => choc.pays === pays && choc.moisFin > etat.meta.mois)
  return actif?.facteur ?? 1
}

/**
 * Vrai si un embargo / des sanctions export sont actifs sur le pays — les flux avec ce pays
 * sont suspendus par le module international de l'intégrateur P6.
 */
export function embargoActif(etat: EtatPartie, pays: CodePays): boolean {
  const embargos = (etat as EtatEvenements).embargos
  return embargos?.some((embargo) => embargo.pays === pays && embargo.moisFin > etat.meta.mois) ?? false
}

/**
 * Facteur de guerre des prix appliqué aux prix des CONCURRENTS (1 si aucune guerre active) —
 * consommé par le module marché de l'intégrateur P5.
 */
export function facteurGuerreDesPrix(etat: EtatPartie): number {
  const guerre = (etat as EtatEvenements).guerreDesPrix
  if (guerre === undefined || guerre.moisFin <= etat.meta.mois) return 1
  return guerre.facteurPrixConcurrents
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
