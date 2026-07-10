// P8 — ACHIEVEMENTS : succès de méta-progression (persistés ENTRE les runs, IndexedDB
// « kbis:meta » — jamais dans EtatPartie ni dans une sauvegarde de partie). Fichier de
// DONNÉES : ids stables, titres et descriptions pince-sans-rire, zéro montant ni taux légal
// en dur (R2) — les seuils qui servent aux conditions vivent dans les fichiers de vérité
// (R1 : seuilEffectif, GUICHET_DESIGN, COUNTRIES_2026) ou dans les paramètres de DESIGN
// ci-dessous. La détection est PURE et sans RNG : src/engine/sim/achievements.ts (même
// patron que saviezVous). Les 5 premiers ids sont RÉSERVÉS par docs/GUICHET-REEL.md §5.4 —
// ne jamais les renommer (méta persistée).

// ————————————————————————————————— Paramètres de design —————————————————————————————————

/** Durée d'un run SPRINT en mois (design de la spec — pas une valeur légale). Point de
 * vérité unique : importé par le store (fin de run) ET par la détection des succès. */
export const DUREE_SPRINT_MOIS = 60

/** Paramètres de DESIGN des conditions de succès (aucune valeur légale — R1). */
export const ACHIEVEMENTS_DESIGN = {
  /** §5.4 GUICHET-REEL — plis pièges ignorés pour « L'arnaque ne prend pas » (CAUCHEMAR). */
  piegesIgnoresRequis: 5,
  /** §5.4 GUICHET-REEL — mois consécutifs de mandat EC actif pour « Mandat de confiance ». */
  moisMandatConfiance: 12,
  /** Climat social minimal (0-100, échelle du jeu) pour « Employeur modèle » (acte III+). */
  climatEmployeurModele: 90,
} as const

// ————————————————————————————————— Types —————————————————————————————————

/**
 * Conditions typées des succès — union FERMÉE : chaque condition correspond à un prédicat
 * PUR du moteur (src/engine/sim/achievements.ts, Record exhaustif vérifié par le typage).
 * Dérivation d'état/rapport uniquement, AUCUN RNG (R6).
 */
export const CONDITIONS_ACHIEVEMENTS = [
  // Guichet réel (§5.4 — ids réservés)
  'PREMIERE_DECLARATION_A_L_HEURE',
  'ANNEE_SANS_MANQUEMENT',
  'TAXATION_OFFICE_SUBIE',
  'PIEGES_IGNORES_CUMUL',
  'MANDAT_EC_FIDELE',
  // Acte I — le créateur
  'PREMIER_ENCAISSEMENT',
  'PREMIER_BENEFICE',
  'SORTIE_REGIME_MICRO',
  'SORTIE_FRANCHISE_TVA',
  // Acte II — l'employeur
  'PREMIERE_EMBAUCHE',
  'SEUIL_11_FRANCHI',
  'CONTROLE_URSSAF_BLANC',
  // Acte III — la PME structurée
  'SEUIL_50_FRANCHI',
  'PREMIERE_LEVEE',
  'PARTICIPATION_CONSTATEE',
  'NAO_SANS_GREVE',
  'CLIMAT_EXEMPLAIRE',
  // Acte IV — le groupe
  'HOLDING_CREEE',
  'PREMIER_LBO',
  'PREMIERE_ACQUISITION',
  'INTEGRATION_FISCALE_OPTEE',
  'WAIVER_OBTENU',
  'DIVIDENDE_REMONTE',
  'RJ_SURVECU',
  // Acte V — la multinationale
  'PREMIERE_FILIALE_ETRANGERE',
  'IPO_REALISEE',
  'OPA_REPOUSSEE',
  'PILIER_2_ACQUITTE',
  'NEUF_PAYS',
  // Fin de run
  'SPRINT_FINI',
  'SPRINT_CAUCHEMAR_FINI',
  'RUN_SANS_PENALITE',
  'RADIATION_SUBIE',
] as const

export type ConditionAchievement = (typeof CONDITIONS_ACHIEVEMENTS)[number]

export interface AchievementDef {
  /** Id stable — JAMAIS renommé (méta persistée entre les runs, exports JSON). */
  id: string
  titre: string
  /** Une à deux phrases pince-sans-rire — zéro montant ni taux légal (R2). */
  description: string
  /** Condition typée, évaluée par le moteur (src/engine/sim/achievements.ts). */
  condition: ConditionAchievement
  /** Succès caché tant qu'il n'est pas débloqué (échecs honteux, boss non spoilés). */
  secret?: true
}

// ————————————————————————————————— Les succès —————————————————————————————————

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // ————— Guichet réel — ids RÉSERVÉS docs/GUICHET-REEL.md §5.4 —————
  {
    id: 'premier-cerfa',
    titre: 'Premier Cerfa',
    description: `Première déclaration signée dans les délais. L'administration accuse réception de votre bonne volonté — elle reviendra.`,
    condition: 'PREMIERE_DECLARATION_A_L_HEURE',
  },
  {
    id: 'annee-blanche',
    titre: 'Année blanche',
    description: `Douze mois consécutifs sans déclaration manquante ni taxation d'office, hors mode découverte. Les cabinets d'expertise comptable acceptent désormais votre dossier plus vite.`,
    condition: 'ANNEE_SANS_MANQUEMENT',
  },
  {
    id: 'taxe-doffice',
    titre: `Taxé d'office`,
    description: `Faute de déclaration, l'administration a évalué votre base à votre place. Elle n'a pas cherché à vous avantager.`,
    condition: 'TAXATION_OFFICE_SUBIE',
    secret: true,
  },
  {
    id: 'larnaque-ne-prend-pas',
    titre: `L'arnaque ne prend pas`,
    description: `Cinq faux courriers officiels jetés à la corbeille sans régler un centime. Le « Registre National des Sociétés » vous remercie de rien.`,
    condition: 'PIEGES_IGNORES_CUMUL',
  },
  {
    id: 'mandat-de-confiance',
    titre: 'Mandat de confiance',
    description: `Douze mois d'affilée à payer quelqu'un pour signer à votre place. La délégation est un choix de gestion parfaitement valide — le cabinet confirme.`,
    condition: 'MANDAT_EC_FIDELE',
  },
  // ————— Acte I — le créateur —————
  {
    id: 'premier-euro',
    titre: 'Premier euro',
    description: `Un client a payé. Techniquement, c'est du chiffre d'affaires ; sentimentalement, c'est beaucoup plus.`,
    condition: 'PREMIER_ENCAISSEMENT',
  },
  {
    id: 'premier-benefice',
    titre: 'Premier bénéfice',
    description: `Les produits dépassent enfin les charges. Votre comptable parle d'exercice excédentaire, votre banquier de miracle.`,
    condition: 'PREMIER_BENEFICE',
  },
  {
    id: 'hors-du-nid',
    titre: 'Hors du nid',
    description: `Sortie du régime micro. Les vraies liasses commencent — les plafonds, eux, ne vous manqueront pas.`,
    condition: 'SORTIE_REGIME_MICRO',
  },
  {
    id: 'collecteur-agree',
    titre: 'Collecteur agréé',
    description: `Fin de la franchise : vous collectez désormais la TVA pour l'État. Cet argent ne vous a jamais appartenu — essayez de ne pas le dépenser.`,
    condition: 'SORTIE_FRANCHISE_TVA',
  },
  // ————— Acte II — l'employeur —————
  {
    id: 'premier-salarie',
    titre: 'Premier salarié',
    description: `Quelqu'un vous confie sa carrière. La DSN mensuelle vous confie ses subtilités.`,
    condition: 'PREMIERE_EMBAUCHE',
  },
  {
    id: 'comite-daccueil',
    titre: `Comité d'accueil`,
    description: `L'effectif franchit le premier seuil social : le CSE arrive, et les élections avec.`,
    condition: 'SEUIL_11_FRANCHI',
  },
  {
    id: 'controle-blanc',
    titre: 'Contrôle blanc',
    description: `Contrôle URSSAF soldé sans le moindre redressement. L'inspecteur a semblé presque déçu.`,
    condition: 'CONTROLE_URSSAF_BLANC',
  },
  // ————— Acte III — la PME structurée —————
  {
    id: 'seuil-des-50',
    titre: 'Le seuil des 50',
    description: `L'effectif franchit LE seuil. Participation, règlement intérieur, comité renforcé : le droit social passe en vitesse supérieure.`,
    condition: 'SEUIL_50_FRANCHI',
  },
  {
    id: 'premiere-levee',
    titre: 'Table de capitalisation',
    description: `Un investisseur entre au capital. Votre entreprise vaut désormais ce qu'un tableur affirme qu'elle vaut.`,
    condition: 'PREMIERE_LEVEE',
  },
  {
    id: 'partage-des-fruits',
    titre: 'Partage des fruits',
    description: `Une réserve spéciale de participation est constatée. Les salariés découvrent la formule légale — eux non plus n'y comprennent rien.`,
    condition: 'PARTICIPATION_CONSTATEE',
  },
  {
    id: 'paix-sociale',
    titre: 'Paix sociale',
    description: `Négociation annuelle conclue sans un seul jour de grève. Le délégué syndical vous serre la main, sans sourire.`,
    condition: 'NAO_SANS_GREVE',
  },
  {
    id: 'employeur-modele',
    titre: 'Employeur modèle',
    description: `Climat social au beau fixe à l'échelle d'une PME structurée. Personne ne vous croit.`,
    condition: 'CLIMAT_EXEMPLAIRE',
  },
  // ————— Acte IV — le groupe —————
  {
    id: 'tete-de-groupe',
    titre: 'Tête de groupe',
    description: `Holding créée, plus-value en report. Votre organigramme a désormais besoin d'une légende.`,
    condition: 'HOLDING_CREEE',
  },
  {
    id: 'premier-lbo',
    titre: 'Effet de levier',
    description: `Une dette senior finance votre croissance externe. Le pool bancaire vous relira chaque clôture — attentivement.`,
    condition: 'PREMIER_LBO',
  },
  {
    id: 'premiere-acquisition',
    titre: 'Croissance externe',
    description: `Première filiale au groupe. La due diligence n'a probablement pas tout vu.`,
    condition: 'PREMIERE_ACQUISITION',
  },
  {
    id: 'groupe-integre',
    titre: `Une seule feuille d'impôt`,
    description: `Option d'intégration fiscale posée : l'impôt se calcule au niveau du groupe. Un engagement pluriannuel, comme un abonnement qu'on ne peut pas résilier.`,
    condition: 'INTEGRATION_FISCALE_OPTEE',
  },
  {
    id: 'sursis-bancaire',
    titre: 'Sursis bancaire',
    description: `Waiver obtenu après un bris de covenant. Le pool bancaire pardonne — contre rémunération.`,
    condition: 'WAIVER_OBTENU',
  },
  {
    id: 'remontee-de-dividende',
    titre: 'La remontée',
    description: `Un dividende remonte d'une filiale vers la mère. Le régime mère-fille fait le reste, discrètement.`,
    condition: 'DIVIDENDE_REMONTE',
  },
  {
    id: 'redresse-mais-vivant',
    titre: 'Redressé mais vivant',
    description: `Procédure collective refermée sans liquidation. Le tribunal de commerce vous rend les clés — gardez le trousseau à portée.`,
    condition: 'RJ_SURVECU',
  },
  // ————— Acte V — la multinationale —————
  {
    id: 'tete-de-pont',
    titre: 'Tête de pont',
    description: `Première filiale hors de France. Les prix de transfert viennent d'entrer dans votre vie.`,
    condition: 'PREMIERE_FILIALE_ETRANGERE',
  },
  {
    id: 'cloche-euronext',
    titre: 'La cloche',
    description: `Introduction en bourse réalisée. Le marché a désormais un avis sur chacun de vos mois.`,
    condition: 'IPO_REALISEE',
  },
  {
    id: 'forteresse',
    titre: 'Forteresse',
    description: `OPA hostile repoussée. L'initiateur retourne chasser ailleurs — il ne présente pas ses excuses.`,
    condition: 'OPA_REPOUSSEE',
    secret: true,
  },
  {
    id: 'impot-plancher',
    titre: 'Impôt plancher',
    description: `Impôt complémentaire Pilier 2 acquitté : l'imposition minimale mondiale est passée par vous. Bienvenue dans un club très fermé, aux cotisations élevées.`,
    condition: 'PILIER_2_ACQUITTE',
  },
  {
    id: 'neuf-drapeaux',
    titre: 'Neuf drapeaux',
    description: `Une implantation dans chaque pays du jeu. Il ne reste plus rien à conquérir — à part la conformité locale.`,
    condition: 'NEUF_PAYS',
  },
  // ————— Fin de run —————
  {
    id: 'ligne-darrivee',
    titre: `Ligne d'arrivée`,
    description: `Sprint bouclé : soixante mois sans liquidation, radiation ni perte de contrôle. Le greffe vous félicite sobrement.`,
    condition: 'SPRINT_FINI',
  },
  {
    id: 'cauchemar-dompte',
    titre: 'Cauchemar dompté',
    description: `Sprint bouclé en difficulté cauchemar. Les plis pièges, les contrôles et les délais n'auront pas suffi.`,
    condition: 'SPRINT_CAUCHEMAR_FINI',
  },
  {
    id: 'casier-vierge',
    titre: 'Casier vierge',
    description: `Un sprint entier sans une pénalité, une majoration ni un redressement. L'administration n'a aucun dossier à votre nom — elle en tient un quand même.`,
    condition: 'RUN_SANS_PENALITE',
  },
  {
    id: 'raye-de-la-carte',
    titre: 'Rayé de la carte',
    description: `Radiation pour illégalité persistante. Ce succès n'en est pas un — mais l'échec aussi enseigne.`,
    condition: 'RADIATION_SUBIE',
    secret: true,
  },
] as const
