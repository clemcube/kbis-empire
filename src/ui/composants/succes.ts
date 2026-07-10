// P8 — helpers de PRÉSENTATION des succès (vitrine, toasts, fin de run) : index par id et
// regroupement par acte. Le regroupement est purement éditorial (mise en page de la vitrine),
// il ne porte aucune règle de jeu — mais il est TYPÉ exhaustivement sur ConditionAchievement :
// tout nouveau succès du fichier de données casse le typecheck tant qu'il n'a pas de rayon.

import { ACHIEVEMENTS } from '../../data/achievements'
import type { AchievementDef, ConditionAchievement } from '../../data/achievements'

/** Index id → définition (ids stables de src/data/achievements.ts). */
export const INDEX_ACHIEVEMENTS: ReadonlyMap<string, AchievementDef> = new Map(
  ACHIEVEMENTS.map((succes) => [succes.id, succes]),
)

/** Nombre total de succès — dénominateur du badge « x/N » de l'accueil. */
export const NB_ACHIEVEMENTS = ACHIEVEMENTS.length

export type GroupeSucces =
  | 'GUICHET'
  | 'ACTE_I'
  | 'ACTE_II'
  | 'ACTE_III'
  | 'ACTE_IV'
  | 'ACTE_V'
  | 'FIN_DE_RUN'

/** Rayons de la vitrine, dans l'ordre d'affichage (libellés alignés sur le codex). */
export const GROUPES_SUCCES: readonly { id: GroupeSucces; titre: string }[] = [
  { id: 'GUICHET', titre: 'Guichet réel — la signature avant tout' },
  { id: 'ACTE_I', titre: 'Acte I — Le créateur' },
  { id: 'ACTE_II', titre: "Acte II — L'employeur" },
  { id: 'ACTE_III', titre: 'Acte III — La PME structurée' },
  { id: 'ACTE_IV', titre: 'Acte IV — Le groupe' },
  { id: 'ACTE_V', titre: 'Acte V — La multinationale' },
  { id: 'FIN_DE_RUN', titre: 'Fins de run' },
]

/** Rayon de chaque condition — Record exhaustif : le typecheck exige une entrée par succès. */
const GROUPE_PAR_CONDITION: Record<ConditionAchievement, GroupeSucces> = {
  PREMIERE_DECLARATION_A_L_HEURE: 'GUICHET',
  ANNEE_SANS_MANQUEMENT: 'GUICHET',
  TAXATION_OFFICE_SUBIE: 'GUICHET',
  PIEGES_IGNORES_CUMUL: 'GUICHET',
  MANDAT_EC_FIDELE: 'GUICHET',
  PREMIER_ENCAISSEMENT: 'ACTE_I',
  PREMIER_BENEFICE: 'ACTE_I',
  SORTIE_REGIME_MICRO: 'ACTE_I',
  SORTIE_FRANCHISE_TVA: 'ACTE_I',
  PREMIERE_EMBAUCHE: 'ACTE_II',
  SEUIL_11_FRANCHI: 'ACTE_II',
  CONTROLE_URSSAF_BLANC: 'ACTE_II',
  SEUIL_50_FRANCHI: 'ACTE_III',
  PREMIERE_LEVEE: 'ACTE_III',
  PARTICIPATION_CONSTATEE: 'ACTE_III',
  NAO_SANS_GREVE: 'ACTE_III',
  CLIMAT_EXEMPLAIRE: 'ACTE_III',
  HOLDING_CREEE: 'ACTE_IV',
  PREMIER_LBO: 'ACTE_IV',
  PREMIERE_ACQUISITION: 'ACTE_IV',
  INTEGRATION_FISCALE_OPTEE: 'ACTE_IV',
  WAIVER_OBTENU: 'ACTE_IV',
  DIVIDENDE_REMONTE: 'ACTE_IV',
  RJ_SURVECU: 'ACTE_IV',
  PREMIERE_FILIALE_ETRANGERE: 'ACTE_V',
  IPO_REALISEE: 'ACTE_V',
  OPA_REPOUSSEE: 'ACTE_V',
  PILIER_2_ACQUITTE: 'ACTE_V',
  NEUF_PAYS: 'ACTE_V',
  SPRINT_FINI: 'FIN_DE_RUN',
  SPRINT_CAUCHEMAR_FINI: 'FIN_DE_RUN',
  RUN_SANS_PENALITE: 'FIN_DE_RUN',
  RADIATION_SUBIE: 'FIN_DE_RUN',
}

/** Succès d'un rayon, dans l'ordre du fichier de données. */
export function succesDuGroupe(groupe: GroupeSucces): AchievementDef[] {
  return ACHIEVEMENTS.filter((succes) => GROUPE_PAR_CONDITION[succes.condition] === groupe)
}

/** Résout une liste d'ids (méta, rapport) en définitions — les ids inconnus (méta importée
 *  d'une version future) sont ignorés sans bruit. */
export function resoudreSucces(ids: readonly string[]): AchievementDef[] {
  const resolus: AchievementDef[] = []
  for (const id of ids) {
    const succes = INDEX_ACHIEVEMENTS.get(id)
    if (succes !== undefined) resolus.push(succes)
  }
  return resolus
}
