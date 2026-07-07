// Types transverses du moteur. Le moteur est pur : zéro import React, zéro effet de bord (R5).
// Les types paramétrant les tables légales vivent dans src/data/legalFR2026.ts — ré-exportés ici
// pour que le moteur n'importe qu'un seul point d'entrée de types.

export type {
  MicroCategorie,
  ProfilConsulaire,
  CategorieFranchiseTVA,
  TauxTVA,
  StatutJuridique,
} from '../data/legalFR2026'

export type { CodePays, CodeDevise } from '../data/countries2026'

/** Mois de jeu, indexé à partir de 1 (mois 1 = premier mois d'activité). */
export type MoisDeJeu = number

/** Montant en euros, non arrondi (l'arrondi est une affaire d'affichage — CLAUDE.md). */
export type Euros = number
