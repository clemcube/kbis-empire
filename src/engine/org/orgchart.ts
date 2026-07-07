// P4 — Organigramme (acte III) : les quatre postes de direction et le vivier de candidats.
// Fonctions PURES (R5) : aucune mutation, toute stochasticité passe par le RNG seedé (R6).
// Le SMIC est un paramètre d'entrée (smicMensuel) : il vient de LEGAL_FR_2026 côté appelant — R1.
//
// Intention de design : embaucher un directeur est un arbitrage, pas un no-brainer.
// Un bon directeur coûte cher (salaire corrélé à la compétence), mais il rend les
// politiques de délégation (policies.ts) réellement exécutées et libère l'énergie du
// dirigeant (founderEnergy.ts) — une décision intéressante à chaque poste, chaque mois.

import type { Rng } from '../rng'

export type PosteDirecteur = 'COMMERCIAL' | 'PRODUCTION' | 'RH' | 'FINANCE'

export const POSTES_DIRECTEURS: readonly PosteDirecteur[] = [
  'COMMERCIAL',
  'PRODUCTION',
  'RH',
  'FINANCE',
]

export interface Directeur {
  id: string
  poste: PosteDirecteur
  nom: string
  brutMensuel: number
  /** Compétence 0-1 : module la qualité d'exécution des politiques déléguées. */
  competence: number
  /** Mois de jeu de l'embauche — 0 pour un candidat pas encore recruté (l'appelant le fixe au recrutement). */
  moisEmbauche: number
}

// ————————————————— Paramètres de DESIGN du marché des cadres (pas de valeurs légales) —————————————————

/** Compétence tirée dans [0.4, 0.95] : même le candidat le plus faible sait travailler, aucun n'est parfait. */
const COMPETENCE_MIN = 0.4
const COMPETENCE_MAX = 0.95
/** Salaire demandé : de 3× SMIC (junior) à 6× SMIC (pointure) — corrélé linéairement à la compétence. */
const MULTIPLICATEUR_SMIC_MIN = 3
const MULTIPLICATEUR_SMIC_MAX = 6
/** Bruit de négociation ±0.2× SMIC : deux candidats de même niveau ne demandent pas exactement pareil. */
const BRUIT_MULTIPLICATEUR = 0.2
/** Trois candidats par recherche : assez pour choisir, pas assez pour trouver la perle à coup sûr. */
const NB_CANDIDATS = 3

/** Viviers de noms par poste (design — pur habillage narratif). */
const NOMS_CANDIDATS: Record<PosteDirecteur, readonly string[]> = {
  COMMERCIAL: ['Sonia Verdier', 'Marc-Antoine Lopez', 'Inès Rahmani', 'Julien Castel', 'Awa Diallo'],
  PRODUCTION: ['Rémi Fabre', 'Catherine Wojcik', 'Karim Bensaïd', 'Elsa Morvan', 'Paulo Ferreira'],
  RH: ['Nathalie Charpentier', 'Yannick Le Goff', 'Salomé Nguyen', 'Bruno Delatte', 'Mélissa Kone'],
  FINANCE: ['Éric Vasseur', 'Clara Steinmetz', 'Abdel Mansouri', 'Hélène Rousset', 'Thibaud Girard'],
}

/**
 * Tire 3 candidats déterministes pour un poste de direction (même rng ⇒ mêmes candidats).
 * Compétence et salaire demandé sont corrélés : la pente vaut
 * (MULTIPLICATEUR_SMIC_MAX − MULTIPLICATEUR_SMIC_MIN) / (COMPETENCE_MAX − COMPETENCE_MIN)
 * ≈ 5.45× SMIC par point de compétence — avec un bruit de négociation de ±0.2× SMIC,
 * un écart de compétence > 0.08 garantit un salaire demandé strictement supérieur.
 */
export function candidatsDirecteurs(input: {
  poste: PosteDirecteur
  rng: Rng
  smicMensuel: number
}): Directeur[] {
  const { poste, rng, smicMensuel } = input
  if (smicMensuel <= 0) throw new Error(`candidatsDirecteurs : smicMensuel invalide (${smicMensuel})`)
  const candidats: Directeur[] = []
  for (let i = 0; i < NB_CANDIDATS; i++) {
    const competence = rng.range(COMPETENCE_MIN, COMPETENCE_MAX)
    const t = (competence - COMPETENCE_MIN) / (COMPETENCE_MAX - COMPETENCE_MIN)
    const multiplicateur = Math.min(
      MULTIPLICATEUR_SMIC_MAX,
      Math.max(
        MULTIPLICATEUR_SMIC_MIN,
        MULTIPLICATEUR_SMIC_MIN +
          t * (MULTIPLICATEUR_SMIC_MAX - MULTIPLICATEUR_SMIC_MIN) +
          rng.range(-BRUIT_MULTIPLICATEUR, BRUIT_MULTIPLICATEUR),
      ),
    )
    candidats.push({
      id: `dir-${poste.toLowerCase()}-${rng.int(1000, 9999)}-${i}`,
      poste,
      nom: rng.pick(NOMS_CANDIDATS[poste]),
      brutMensuel: Math.round(smicMensuel * multiplicateur),
      competence,
      moisEmbauche: 0,
    })
  }
  return candidats
}

/**
 * Couverture de délégation par poste : compétence du directeur en poste, 0 si vacant.
 * Si plusieurs directeurs occupent le même poste (transition, doublon), on retient le
 * meilleur (design : le plus compétent porte la politique).
 */
export function couvertureDelegation(directeurs: Directeur[]): Record<PosteDirecteur, number> {
  const couverture: Record<PosteDirecteur, number> = {
    COMMERCIAL: 0,
    PRODUCTION: 0,
    RH: 0,
    FINANCE: 0,
  }
  for (const directeur of directeurs) {
    if (directeur.competence > couverture[directeur.poste]) {
      couverture[directeur.poste] = directeur.competence
    }
  }
  return couverture
}
