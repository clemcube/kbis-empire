// P2 — Score V1 (actes I-II) : valeur patrimoniale approchée, pondérée par la légalité.
// Moteur pur (R5), aucun paramètre légal ici : le multiple de valorisation et les paliers de
// titres sont des choix de DESIGN.

import type { EtatPartie } from './state'

// APPROX — multiple de valorisation design : une TPE saine vaut ≈ 4 × son EBITDA annuel.
const MULTIPLE_EBITDA = 4
const PALIER_SURVIVANT = 50_000
const PALIER_PATRON = 500_000
const MOIS_PAR_AN = 12

/**
 * Score = (tréso + patrimoine net prélevé + EBITDA annuel estimé × 4) × (scoreLegalite / 100),
 * plancher 0. L'EBITDA annuel est estimé en annualisant le résultat cumulé de l'année en cours
 * (APPROX — en janvier, le cumul contient l'année civile complète qui vient d'être clôturée).
 */
export function calculerScoreV1(etat: EtatPartie): { score: number; titre: string } {
  const moisCumules = etat.meta.moisCalendaire === 1 ? MOIS_PAR_AN : etat.meta.moisCalendaire - 1
  const ebitdaAnnuelEstime = (etat.compteurs.resultatCumuleAnnee / moisCumules) * MOIS_PAR_AN
  const valeur =
    (etat.treso + etat.fondateur.patrimoineNetPreleve + ebitdaAnnuelEstime * MULTIPLE_EBITDA) *
    (etat.scoreLegalite / 100)
  const score = Math.max(0, valeur)

  const titre =
    etat.gameOver !== null
      ? 'Radié'
      : score < PALIER_SURVIVANT
        ? 'Survivant'
        : score < PALIER_PATRON
          ? 'Patron'
          : 'Bâtisseur'

  return { score, titre }
}
