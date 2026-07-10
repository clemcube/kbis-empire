// P8 — Détection des SUCCÈS (achievements) : même patron éprouvé que saviezVous.ts —
// conditions PURES dérivées de (état avant, état après, rapport du tour), AUCUN RNG (R6),
// coût O(succès) par clôture (R9). Différence assumée avec les cartes « Le saviez-vous ? » :
// la mémoire des succès débloqués est une MÉTA-PROGRESSION persistée ENTRE les runs
// (IndexedDB « kbis:meta », hors EtatPartie) — c'est donc le STORE qui appelle
// achievementsDuMois après chaque clôture avec la liste des ids déjà acquis, et qui pose
// rapport.achievements (le moteur reste pur et n'accède jamais à la méta, R5).
// Les seuils légaux (11, 50) sont DÉRIVÉS de GROWTH_2026.seuils (R1, via seuilEffectif) ;
// les paramètres de design viennent de src/data/achievements.ts et GUICHET_DESIGN.

import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_DESIGN,
  DUREE_SPRINT_MOIS,
  type AchievementDef,
  type ConditionAchievement,
} from '../../data/achievements'
import { COUNTRIES_2026 } from '../../data/countries2026'
import { GUICHET_DESIGN } from '../../data/guichetDesign'
import { seuilEffectif } from '../social/thresholds'
import { effectifTotal, filialeEtrangerePresente } from './acte'
import { ID_EFFET_GREVE_NAO, PREFIXE_LIBELLE_DIVIDENDE } from './saviezVous'
import type { EtatPartie, RapportMensuel, ReleveObligation } from './state'

// ————— Libellés PARTAGÉS entre l'émission (turnResolver / eventEngine) et la détection —
// un seul point de vérité, dépendance à sens unique (les émetteurs importent ce module,
// jamais l'inverse). Ne jamais renommer : la détection et l'affichage en dépendent. —————

/** Ligne de flux du redressement URSSAF post-contrôle (engine/events/eventEngine.ts). */
export const LIBELLE_REDRESSEMENT_URSSAF = 'Redressement URSSAF — majorations et intérêts de retard'
/** Échéance/décaissement de l'impôt complémentaire Pilier 2 (turnResolver, acte V). */
export const LIBELLE_TOP_UP_PILIER2 = 'Impôt complémentaire Pilier 2 (imposition minimale mondiale)'

/** Convention du projet (pas une valeur légale) : pays des filiales sans champ pays. */
const PAYS_DOMESTIQUE = 'FR'
/** Id du pool réel de l'événement de contrôle URSSAF (src/data/events.ts — aligné saviezVous). */
const ID_EVENEMENT_CONTROLE_URSSAF = 'ctrl-urssaf'
/** Libellés de décaissement qui matérialisent une sanction (pénalité, majoration,
 * redressement) — couvre guichet.ts, turnResolver.ts et eventEngine.ts. */
const LIBELLE_SANCTION = /énalité|ajoration|edressement/

export interface EntreesDetectionAchievements {
  /** État AVANT le tour (l'argument de resoudreTour) — sert aux détections de transition. */
  avant: EtatPartie
  /** État APRÈS le tour (résultat de resoudreTour — bascule de mois déjà appliquée). */
  apres: EtatPartie
  /** Rapport du tour publié par resoudreTour. */
  rapport: RapportMensuel
}

function releves(etat: EtatPartie): ReleveObligation[] {
  return Object.values(etat.guichet?.releve ?? {})
}

function sprintFini(etat: EtatPartie): boolean {
  return (
    etat.meta.modeRun === 'SPRINT' &&
    etat.meta.mois > DUREE_SPRINT_MOIS &&
    etat.gameOver === null
  )
}

/** Un rapport « propre » : aucune échéance impayée, aucun décaissement de sanction. */
function rapportSansSanction(rapport: RapportMensuel): boolean {
  return (
    rapport.echeancesImpayees.length === 0 &&
    !rapport.decaissements.some((ligne) => LIBELLE_SANCTION.test(ligne.libelle))
  )
}

/** Table EXHAUSTIVE des conditions (vérifiée par le typage Record) — prédicats purs. */
const CONDITIONS: Record<
  ConditionAchievement,
  (i: EntreesDetectionAchievements) => boolean
> = {
  // ————— Guichet réel (§5.4) —————
  PREMIERE_DECLARATION_A_L_HEURE: ({ apres }) =>
    releves(apres).some((r) => r.aLHeure >= 1),
  // « Année blanche » : la fenêtre de 12 mois est CELLE du déblocage du mandat (§5.3/§5.4
  // sont liés par design) — une taxation d'office suppose une manquante, le compteur couvre.
  ANNEE_SANS_MANQUEMENT: ({ apres }) =>
    apres.meta.difficulte !== 'DECOUVERTE' &&
    (apres.guichet?.moisConsecutifsSansManquement ?? 0) >=
      GUICHET_DESIGN.moisSansManquementPourMandat,
  TAXATION_OFFICE_SUBIE: ({ apres }) => releves(apres).some((r) => r.taxeesOffice >= 1),
  PIEGES_IGNORES_CUMUL: ({ apres }) =>
    (apres.guichet?.piegesIgnores ?? 0) >= ACHIEVEMENTS_DESIGN.piegesIgnoresRequis,
  MANDAT_EC_FIDELE: ({ apres }) =>
    (apres.guichet?.mandatEC?.moisConsecutifsActifs ?? 0) >=
    ACHIEVEMENTS_DESIGN.moisMandatConfiance,
  // ————— Acte I —————
  PREMIER_ENCAISSEMENT: ({ apres }) =>
    apres.compteurs.caEncaisseAnnee > 0 || apres.compteurs.caN1 > 0,
  PREMIER_BENEFICE: ({ apres }) => apres.compteurs.resultatCumuleAnnee > 0,
  SORTIE_REGIME_MICRO: ({ avant, apres }) =>
    avant.entreprise.categorieMicro !== null && apres.entreprise.categorieMicro === null,
  SORTIE_FRANCHISE_TVA: ({ avant, apres }) =>
    avant.entreprise.regimeTVA === 'FRANCHISE' && apres.entreprise.regimeTVA !== 'FRANCHISE',
  // ————— Acte II —————
  PREMIERE_EMBAUCHE: ({ apres }) => effectifTotal(apres) >= 1,
  SEUIL_11_FRANCHI: ({ apres }) => effectifTotal(apres) >= seuilEffectif('s11'),
  // Contrôle URSSAF traité ce tour (le pli tiré au tour précédent attendait sa réponse) et
  // AUCUN redressement décaissé : le contrôle était blanc.
  CONTROLE_URSSAF_BLANC: ({ avant, rapport }) =>
    avant.evenementsEnAttente.some((a) => a.evenementId === ID_EVENEMENT_CONTROLE_URSSAF) &&
    !rapport.decaissements.some((l) => l.libelle === LIBELLE_REDRESSEMENT_URSSAF),
  // ————— Acte III —————
  SEUIL_50_FRANCHI: ({ apres }) => effectifTotal(apres) >= seuilEffectif('s50'),
  PREMIERE_LEVEE: ({ apres }) =>
    apres.capTable?.parts.some((part) => part.role === 'INVESTISSEUR') === true,
  PARTICIPATION_CONSTATEE: ({ apres }) => (apres.participationDueN1 ?? 0) > 0,
  // NAO refermée ce tour (accord du joueur ou résolution forcée) sans effet de grève actif.
  NAO_SANS_GREVE: ({ avant, apres }) =>
    avant.naoEnCours !== undefined &&
    apres.naoEnCours === undefined &&
    apres.naoAnneeFaite !== undefined &&
    !apres.effetsActifs.some((effet) => effet.evenementId === ID_EFFET_GREVE_NAO),
  CLIMAT_EXEMPLAIRE: ({ apres }) =>
    (apres.climatSocial ?? 0) >= ACHIEVEMENTS_DESIGN.climatEmployeurModele,
  // ————— Acte IV —————
  HOLDING_CREEE: ({ apres }) => apres.groupe?.holdingCreee === true,
  PREMIER_LBO: ({ apres }) => apres.lboEnCours !== undefined,
  PREMIERE_ACQUISITION: ({ apres }) => (apres.groupe?.filiales ?? []).length >= 1,
  INTEGRATION_FISCALE_OPTEE: ({ apres }) => apres.groupe?.integrationFiscaleActive === true,
  WAIVER_OBTENU: ({ apres }) => (apres.lboEnCours?.waiversUtilises ?? 0) >= 1,
  DIVIDENDE_REMONTE: ({ rapport }) =>
    rapport.encaissements.some((l) => l.libelle.startsWith(PREFIXE_LIBELLE_DIVIDENDE)),
  RJ_SURVECU: ({ avant, apres }) =>
    avant.procedure !== undefined && apres.procedure === undefined && apres.gameOver === null,
  // ————— Acte V —————
  PREMIERE_FILIALE_ETRANGERE: ({ apres }) => filialeEtrangerePresente(apres),
  IPO_REALISEE: ({ apres }) => apres.bourse !== undefined,
  OPA_REPOUSSEE: ({ avant, apres }) =>
    avant.opaEnCours !== undefined && apres.opaEnCours === undefined && apres.gameOver === null,
  PILIER_2_ACQUITTE: ({ rapport }) =>
    rapport.decaissements.some((l) => l.libelle === LIBELLE_TOP_UP_PILIER2),
  // Le nombre de pays du jeu est DÉRIVÉ du fichier de vérité A15 (R1) — jamais en dur.
  NEUF_PAYS: ({ apres }) => {
    const pays = new Set<string>([PAYS_DOMESTIQUE])
    for (const filiale of apres.groupe?.filiales ?? []) {
      pays.add(filiale.pays ?? PAYS_DOMESTIQUE)
    }
    return pays.size >= Object.keys(COUNTRIES_2026).length
  },
  // ————— Fin de run —————
  SPRINT_FINI: ({ apres }) => sprintFini(apres),
  SPRINT_CAUCHEMAR_FINI: ({ apres }) =>
    sprintFini(apres) && apres.meta.difficulte === 'CAUCHEMAR',
  // Scan de l'historique UNIQUEMENT à la fin du run (court-circuit sur sprintFini) : le
  // rapport du tour courant est déjà poussé dans l'historique par resoudreTour.
  RUN_SANS_PENALITE: ({ apres }) =>
    sprintFini(apres) &&
    releves(apres).every((r) => r.tardives === 0 && r.taxeesOffice === 0) &&
    apres.historique.every(rapportSansSanction),
  RADIATION_SUBIE: ({ apres }) => apres.gameOver === 'RADIATION',
}

/**
 * Les succès NOUVEAUX du mois : tous ceux dont la condition mord ce tour-ci et qui ne
 * figurent pas déjà dans la méta (dejaDebloques — persistée ENTRE les runs, jamais
 * re-débloqué). Ordre stable : celui du fichier de données. L'appelant (store) pose
 * rapport.achievements = ids et persiste la méta enrichie (IndexedDB kbis:meta).
 */
export function achievementsDuMois(
  input: EntreesDetectionAchievements,
  dejaDebloques: readonly string[],
): AchievementDef[] {
  const acquis = new Set(dejaDebloques)
  const nouveaux: AchievementDef[] = []
  for (const succes of ACHIEVEMENTS) {
    if (acquis.has(succes.id)) continue
    if (CONDITIONS[succes.condition](input)) nouveaux.push(succes)
  }
  return nouveaux
}
