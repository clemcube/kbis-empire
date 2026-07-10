// GUICHET RÉEL (P5bis) — paramètres de DESIGN du guichet déclaratif (docs/GUICHET-REEL.md §9.2).
// Séparation stricte du légal (R1) : AUCUNE valeur de ce fichier n'est un taux, seuil ou
// montant légal — les pénalités et bases légales vivent dans src/data/legalFR2026.ts.
// Les plis pièges sont des données de FICTION (calquées sur les vraies arnaques aux créateurs
// d'entreprise), pas des événements du pool (aucun tirage du RNG d'événements, R6).

export const GUICHET_DESIGN = {
  /** Score de légalité perdu par déclaration manquante — plus sévère que les 2 points d'un
   * impayé : ne pas déclarer est pire que déclarer sans payer (hiérarchie assumée, §4.1). */
  legaliteParDeclarationManquante: 3,
  legaliteTaxationOffice: 8,
  /** Multiplicateur du poids des événements ctrl-urssaf / ctrl-fiscal tant que la fenêtre
   * glissante de manquements reste au seuil : l'administration vous a repéré (§4.4). */
  multPoidsControleRecidive: 3,
  seuilRecidiveManquantes12Mois: 3,
  /** Déblocage du mandat expert-comptable : mois consécutifs sans déclaration manquante. */
  moisSansManquementPourMandat: 12,
  /** Raccourci pour les profils détenant l'achievement « Année blanche » (hook P8). */
  moisSansManquementPourMandatSiAnneeBlanche: 6,
  /** Honoraires mensuels du mandat EC par régime — prix de marché, pas légal. */
  honorairesECMensuels: { MICRO: 80, REEL: 250, ACTE_3: 600 },
  moisHonorairesImpayesAvantResiliation: 2,
  /** CAUCHEMAR uniquement — probabilité mensuelle d'un pli piège (fork rng 'guichet-pieges'). */
  probaPliPiegeParMois: 0.15,
  /** Ordres de grandeur des vraies arnaques aux créateurs (registre payant, faux SEPA, annuaire). */
  piegesMontants: [149, 290, 390],
} as const

/** Modèle de pli piège : faux courrier d'apparence officielle. Les indices sont TOUJOURS
 * présents (mention légale absente, IBAN hors FR, urgence artificielle) — ignorer le pli est
 * la bonne réponse, c'est une compétence anti-arnaque réelle, pas une loterie. */
export interface ModelePliPiege {
  id: string
  expediteur: string
  formulaire: string
  corps: string
  /** Index dans GUICHET_DESIGN.piegesMontants. */
  montantIndex: 0 | 1 | 2
  indices: string[]
}

export const PLIS_PIEGES: readonly ModelePliPiege[] = [
  {
    id: 'annuaire-professionnel',
    expediteur: 'Registre des Sociétés et des Indépendants — service des inscriptions',
    formulaire: 'Bulletin d’inscription à l’annuaire professionnel obligatoire',
    corps:
      'Suite à votre immatriculation, votre inscription à l’annuaire professionnel doit être ' +
      'régularisée SOUS 48 HEURES. Passé ce délai, votre référencement sera suspendu. ' +
      'Retournez le présent bulletin accompagné de votre règlement.',
    montantIndex: 0,
    indices: [
      'Aucune mention légale (SIREN de l’expéditeur, adresse de l’administration) au bas du courrier.',
      'Aucun annuaire professionnel n’est légalement obligatoire ni payant.',
      'Urgence artificielle « sous 48 heures » — une administration notifie des délais en jours francs.',
    ],
  },
  {
    id: 'registre-national-societes',
    expediteur: 'Registre National des Sociétés — cellule de conformité',
    formulaire: 'Avis de parution au Registre National des Sociétés',
    corps:
      'Votre société doit s’acquitter des frais de parution au Registre National des Sociétés ' +
      'au titre de l’exercice en cours. À défaut de règlement sous 48 heures, une pénalité ' +
      'forfaitaire sera appliquée. Règlement par virement à notre compte de gestion.',
    montantIndex: 1,
    indices: [
      'Le « Registre National des Sociétés » n’existe pas — le registre officiel est le RNE, tenu par l’INPI, et l’avis Sirene est gratuit.',
      'IBAN de règlement hors de France (LT — Lituanie).',
      'Menace de pénalité sans référence à aucun texte (les vrais avis citent l’article du code).',
    ],
  },
  {
    id: 'faux-mandat-sepa-urssaf',
    expediteur: 'URSSAF — service recouvrement (centre de traitement B.P. 91)',
    formulaire: 'Mandat de prélèvement SEPA — régularisation de votre compte cotisant',
    corps:
      'Une anomalie de télépaiement a été détectée sur votre compte cotisant. Afin d’éviter ' +
      'la majoration de vos cotisations, retournez le mandat SEPA ci-joint complété sous 48 heures ' +
      'et procédez au règlement immédiat de la régularisation.',
    montantIndex: 2,
    indices: [
      'IBAN du mandat hors de France (ES) — l’URSSAF ne fait jamais régler sur un compte étranger.',
      'L’URSSAF notifie les régularisations sur votre espace en ligne, jamais par mandat SEPA à retourner.',
      'Urgence artificielle « sous 48 heures » et menace de majoration sans décompte joint.',
    ],
  },
] as const
