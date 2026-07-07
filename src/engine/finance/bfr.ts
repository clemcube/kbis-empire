// P2 — Besoin en fonds de roulement et projection naïve de trésorerie (actes I-II).
// Moteur pur (R5) : fonctions sans effet de bord, aucune mutation d'entrée.

import type { EtatPartie } from '../sim/state'

/** Nombre de rapports utilisés pour lisser le flux net moyen (paramètre de design). */
const NB_RAPPORTS_MOYENNE = 3

/**
 * BFR = stocks + créances clients TTC (factures émises non payées).
 * APPROX : en P2 les fournisseurs sont payés comptant — aucune dette fournisseur (ni dette
 * fiscale/sociale courante) ne vient en déduction du BFR.
 */
export function calculerBFR(etat: EtatPartie): number {
  const creancesClientsTTC = etat.factures
    .filter((facture) => !facture.payee)
    .reduce((somme, facture) => somme + facture.montantHT * (1 + facture.tauxTVA), 0)
  return etat.entreprise.stocksValeur + creancesClientsTTC
}

/**
 * Projection naïve de trésorerie sur nMois : le flux net moyen des 3 derniers rapports de
 * l'historique (encaissements − décaissements) est appliqué mois après mois à partir de la
 * trésorerie courante. Historique vide → projection plate.
 */
export function projectionTreso(etat: EtatPartie, nMois: number): number[] {
  const derniersRapports = etat.historique.slice(-NB_RAPPORTS_MOYENNE)
  const fluxNetMoyen =
    derniersRapports.length === 0
      ? 0
      : derniersRapports.reduce(
          (somme, rapport) => somme + (rapport.totalEncaissements - rapport.totalDecaissements),
          0,
        ) / derniersRapports.length

  const projection: number[] = []
  let treso = etat.treso
  for (let i = 0; i < nMois; i++) {
    treso += fluxNetMoyen
    projection.push(treso)
  }
  return projection
}
