// Moteur d'événements (actes I-IV) — tirage pondéré déterministe et application pure des effets.
// Règle R5 : fonctions pures, zéro effet de bord, toute stochasticité passe par le Rng fourni,
// aucune mutation des entrées (les états retournés sont de nouveaux objets).
// Règle R1 : les seules valeurs légales référencées viennent de LEGAL_FR_2026 ; les paramètres
// de DESIGN du tirage (probabilités, seuil d'acte) vivent dans src/data/events.ts.

import type { Rng } from '../rng'
import type { MoisDeJeu } from '../types'
import type { EtatPartie, LigneFlux, RegimeTVAEtat } from '../sim/state'
import type { Directeur, PosteDirecteur } from '../org/orgchart'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { TIRAGE_EVENEMENTS } from '../../data/events'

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
  /** Filiales détenues — sert de défaut au filtre `groupeRequis` quand le tirage ne reçoit pas `groupe`. */
  filiales?: { id: string }[]
  /** Guerre des prix active (GUERRE_DES_PRIX) — la plus récente remplace la précédente (design). */
  guerreDesPrix?: GuerreDesPrixActive
}

export type EtatEvenements = EtatPartie & ExtensionEtatActe3 & ExtensionEtatActe4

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

/**
 * Acte dérivé de l'effectif (approximation P2, fallback P4/P5 — l'acte RÉEL de la partie vient
 * de sim/acte.ts et se passe en paramètre) : < seuilEffectifActe2 → acte 1 ;
 * < seuilEffectifActe3 → acte 2 ; < seuilEffectifActe4 → acte 3 ; sinon acte 4.
 */
function acteDeriveDeLEffectif(effectif: number): number {
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe2) return 1
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe3) return 2
  if (effectif < TIRAGE_EVENEMENTS.seuilEffectifActe4) return 3
  return 4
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
}): EvenementDef[] {
  const { etat, defs, rng, multPoidsNegatifs, multPoidsParId } = input
  const effectif = input.effectif ?? etat.salaries.length
  const acte = input.acte ?? acteDeriveDeLEffectif(effectif)
  const groupe = input.groupe ?? (((etat as EtatEvenements).filiales?.length ?? 0) > 0)
  const cleMois = cleMoisCourant(etat)

  const eligibles = defs.filter((def) => {
    if (!def.tags.actes.includes(acte)) return false
    if (def.tags.groupeRequis === true && !groupe) return false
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
          lignes.push({ libelle: 'Redressement URSSAF — majorations et intérêts de retard', montant: -redressement })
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
    }
  }

  return { etat, lignes, alertes }
}

// ————————————————————————————————— Effets temporisés —————————————————————————————————

/**
 * Retire les effets multiplicateurs arrivés à échéance (moisFin ≤ mois courant), guerre des
 * prix comprise. Pur — générique pour préserver les extensions d'état des appelants P4/P5.
 */
export function purgerEffetsExpires<T extends EtatPartie>(etat: T): T {
  const purge: T = { ...etat, effetsActifs: etat.effetsActifs.filter((effet) => effet.moisFin > etat.meta.mois) }
  const guerre = (purge as EtatEvenements).guerreDesPrix
  if (guerre !== undefined && guerre.moisFin <= etat.meta.mois) {
    delete (purge as EtatEvenements).guerreDesPrix
  }
  return purge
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
