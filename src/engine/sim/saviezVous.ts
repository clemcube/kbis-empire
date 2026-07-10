// P7 — Détection des « premières fois » pédagogiques (docs/PEDAGOGIE.md) : à chaque clôture,
// le turnResolver demande LA carte « Le saviez-vous ? » du mois. Choix d'architecture
// (le moins invasif) : la détection vit ICI, dans le moteur — les conditions sont DÉRIVÉES de
// l'état (avant/après) et du rapport du tour, sans compteur dédié ; la « première fois » est
// garantie par la mémoire persistée EtatPartie.saviezVousVus (une carte n'est jamais montrée
// deux fois), et « une carte max par mois » par la sélection unique. Fonctions PURES (R5),
// zéro RNG (R6 : détection 100 % dérivée), coût O(cartes) par clôture (R9).
// Les seuils légaux (11, 50) sont DÉRIVÉS des clés de GROWTH_2026.seuils (R1, via
// seuilEffectif) ; les plafonds micro sont lus dans LEGAL_FR_2026.

import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import {
  SAVIEZ_VOUS,
  type CarteSaviezVous,
  type DeclencheurSaviezVous,
} from '../../data/saviezVous'
import { seuilEffectif } from '../social/thresholds'
import { acteCourant, effectifTotal, filialeEtrangerePresente } from './acte'
import type { EtatPartie, RapportMensuel, TypeDeclaration } from './state'

// ————— Libellés PARTAGÉS entre l'émission (turnResolver) et la détection (ici) — un seul
// point de vérité, dépendance à sens unique (le turnResolver importe ce module, jamais
// l'inverse). Ne jamais renommer : la détection et l'affichage en dépendent. —————

/** Libellé du décaissement des honoraires annuels du commissaire aux comptes (turnResolver). */
export const LIBELLE_HONORAIRES_CAC = 'Honoraires du commissaire aux comptes'
/** Id de l'effet actif CAPACITE_MULT posé par une grève NAO (turnResolver). */
export const ID_EFFET_GREVE_NAO = 'nao-greve'
/** Préfixe des libellés d'encaissement d'un dividende remonté d'une filiale (turnResolver). */
export const PREFIXE_LIBELLE_DIVIDENDE = 'Dividende remonté'

/** Convention du projet (pas une valeur légale) : pays des filiales sans champ pays. */
const PAYS_DOMESTIQUE = 'FR'
/** APPROX design — un délai de paiement « long » ≈ une échéance à ≥ 2 mois de l'émission
 * (granularité mensuelle du jeu, proxy du plafond légal de 60 jours). */
const DELAI_LONG_MOIS = 2

export interface EntreesDetectionSaviezVous {
  /** État AVANT le tour (l'argument de resoudreTour) — sert aux détections de transition. */
  avant: EtatPartie
  /** État APRÈS le tour (clôture faite, bascule de mois non encore appliquée). */
  apres: EtatPartie
  /** Rapport du tour, AVANT pose du champ saviezVous. */
  rapport: RapportMensuel
}

function dues(etat: EtatPartie, type: TypeDeclaration): number {
  return etat.guichet?.releve[type]?.dues ?? 0
}

/** Une mécanique « mord-elle » ce mois-ci ? — condition par déclencheur, dérivée de l'état.
 * La table est EXHAUSTIVE sur DeclencheurSaviezVous (vérifiée par le typage Record). */
const CONDITIONS: Record<DeclencheurSaviezVous, (i: EntreesDetectionSaviezVous) => boolean> = {
  // ————— Acte I — la vie déclarative du créateur —————
  PREMIERE_DECLARATION_URSSAF: ({ apres }) => dues(apres, 'URSSAF_MICRO') >= 1,
  PREMIERE_DECLARATION_CA_NUL: ({ apres }) =>
    (apres.guichet?.declarations ?? []).some(
      (d) => d.type === 'URSSAF_MICRO' && d.montantPreRempli === 0,
    ),
  PREMIERE_PENALITE_DECLARATIVE: ({ rapport }) =>
    (rapport.guichet?.manquantes.length ?? 0) > 0,
  TAXATION_OFFICE: ({ rapport }) => (rapport.guichet?.taxeesOffice.length ?? 0) > 0,
  PREMIERE_TVA: ({ apres }) =>
    dues(apres, 'CA3') >= 1 || dues(apres, 'ACOMPTE_TVA_RSI') >= 1,
  PREMIERE_CA12: ({ apres }) => dues(apres, 'CA12') >= 1,
  SORTIE_FRANCHISE_TVA: ({ avant, apres }) =>
    avant.entreprise.regimeTVA === 'FRANCHISE' && apres.entreprise.regimeTVA !== 'FRANCHISE',
  DEPASSEMENT_PLAFOND_MICRO: ({ apres }) =>
    (apres.entreprise.categorieMicro !== null &&
      apres.compteurs.caEncaisseAnnee >
        LEGAL_FR_2026.micro.plafondsCA[apres.entreprise.categorieMicro]) ||
    (apres.compteurs.anneesDepassementPlafondMicro ?? 0) >= 1,
  PREMIER_ACOMPTE_IS: ({ apres }) => dues(apres, 'ACOMPTE_IS') >= 1,
  PREMIER_SOLDE_IS: ({ apres }) => dues(apres, 'SOLDE_IS') >= 1,
  PREMIERE_CFE: ({ apres }) =>
    dues(apres, 'AVIS_CFE') >= 1 || dues(apres, 'CFE_1447C') >= 1,
  ARNAQUE_EVITEE: ({ apres }) => (apres.guichet?.piegesIgnores ?? 0) >= 1,
  PREMIERE_FACTURE_IMPAYEE: ({ apres }) =>
    apres.factures.some((f) => !f.payee && f.retardJours > 0),
  PREMIER_DELAI_PAIEMENT_LONG: ({ apres }) =>
    apres.factures.some((f) => !f.payee && f.moisEcheance - f.moisEmission >= DELAI_LONG_MOIS),
  MANDAT_EXPERT_COMPTABLE: ({ apres }) => apres.guichet?.mandatEC?.actif === true,
  // ————— Acte II — l'employeur et la société —————
  ENTREE_ACTE_2: ({ apres }) => acteCourant(apres) >= 2,
  PREMIERE_EMBAUCHE: ({ apres }) => effectifTotal(apres) >= 1,
  PREMIERE_DSN: ({ apres }) => dues(apres, 'DSN') >= 1,
  PREMIER_CONTROLE_URSSAF: ({ apres }) => apres.evenementsVus.includes('ctrl-urssaf'),
  PREMIER_CONTROLE_FISCAL: ({ apres }) => apres.evenementsVus.includes('ctrl-fiscal'),
  PREMIERS_DIVIDENDES: ({ rapport }) =>
    rapport.encaissements.some((l) => l.libelle.startsWith(PREFIXE_LIBELLE_DIVIDENDE)),
  FRANCHISSEMENT_SEUIL_11: ({ apres }) => effectifTotal(apres) >= seuilEffectif('s11'),
  // ————— Acte III — la PME structurée —————
  ENTREE_ACTE_3: ({ apres }) => acteCourant(apres) >= 3,
  FRANCHISSEMENT_SEUIL_50: ({ apres }) => effectifTotal(apres) >= seuilEffectif('s50'),
  PREMIERE_PARTICIPATION: ({ apres }) => (apres.participationDueN1 ?? 0) > 0,
  PREMIERE_NAO: ({ apres }) =>
    apres.naoEnCours !== undefined || apres.naoAnneeFaite !== undefined,
  NOMINATION_CAC: ({ rapport }) =>
    rapport.decaissements.some((l) => l.libelle === LIBELLE_HONORAIRES_CAC),
  PREMIERE_GREVE: ({ apres }) =>
    apres.effetsActifs.some((effet) => effet.evenementId === ID_EFFET_GREVE_NAO),
  PREMIERE_LEVEE: ({ apres }) =>
    apres.capTable?.parts.some((part) => part.role === 'INVESTISSEUR') === true,
  // Mécanique OSS/export UE non branchée dans la boucle mensuelle à ce jour : la carte ne
  // peut pas se déclencher (documenté LIMITES.md, R8) — elle attend le lot export.
  PREMIER_EXPORT_UE: () => false,
  // ————— Acte IV — le groupe —————
  ENTREE_ACTE_4: ({ apres }) => acteCourant(apres) >= 4,
  CREATION_HOLDING: ({ apres }) => apres.groupe?.holdingCreee === true,
  INTEGRATION_FISCALE_OPTEE: ({ apres }) => apres.groupe?.integrationFiscaleActive === true,
  PREMIER_LBO: ({ apres }) => apres.lboEnCours !== undefined,
  BRIS_COVENANT: ({ apres }) => (apres.lboEnCours?.brisConsecutifs ?? 0) >= 1,
  PREMIERE_ACQUISITION: ({ apres }) =>
    (apres.groupe?.filiales ?? []).some(
      (f) => f.pays === undefined || f.pays === PAYS_DOMESTIQUE,
    ),
  CESSATION_PAIEMENTS: ({ apres }) => apres.cessation.active,
  OUVERTURE_PROCEDURE_COLLECTIVE: ({ apres }) => apres.procedure !== undefined,
  // ————— Acte V — la multinationale —————
  ENTREE_ACTE_5: ({ apres }) => acteCourant(apres) >= 5,
  PREMIERE_FILIALE_ETRANGERE: ({ apres }) => filialeEtrangerePresente(apres),
}

/**
 * LA carte « Le saviez-vous ? » du mois, ou null : première carte (ordre pédagogique du
 * fichier de données, acte I → V) dont le déclencheur mord ce mois-ci ET qui n'a jamais été
 * montrée (apres.saviezVousVus). Une seule carte par mois ; l'appelant (turnResolver) pose
 * rapport.saviezVous = carte.id et mémorise l'id dans l'état.
 */
export function carteSaviezVousDuMois(input: EntreesDetectionSaviezVous): CarteSaviezVous | null {
  const dejaVues = new Set(input.apres.saviezVousVus ?? [])
  for (const carte of SAVIEZ_VOUS) {
    if (dejaVues.has(carte.id)) continue
    if (CONDITIONS[carte.declencheur](input)) return carte
  }
  return null
}
