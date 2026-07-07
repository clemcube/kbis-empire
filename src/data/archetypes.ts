// Volet économique — paramètres de DESIGN du marché (actes I-II).
// AUCUN paramètre légal ici (règle R1) : uniquement des choix d'équilibrage de jeu.
// Chaque valeur est documentée avec son intention de design : la simulation doit
// surprendre sans être injuste, et chaque mécanique doit créer au moins une décision
// intéressante par mois (prix, marketing, réaction aux concurrents).
//
// Les élasticités par segment (sensibilitePrix/Reputation/Marketing) vivent dans les
// définitions de segments des archétypes (SegmentMarche) — ce fichier porte les
// constantes transverses du moteur de marché (MARCHE_DESIGN) ET les 12 archétypes
// complets de l'annexe C (ARCHETYPES, DIFFICULTES), plus bas.

import type { MicroCategorie, StatutJuridique, TauxTVA } from '../engine/types'
import type { Concurrent, SegmentMarche } from '../engine/sim/state'

export const MARCHE_DESIGN = {
  /**
   * Macro-cycle : marche aléatoire lente autour de 1.
   * Pas fixe de ±0.01/mois — assez lent pour être lisible (un cycle complet prend des
   * années de jeu), borné à ±15 % pour que la conjoncture ne soit jamais une excuse :
   * un bon joueur survit à 0.85, un mauvais coule même à 1.15.
   */
  macro: { pas: 0.01, min: 0.85, max: 1.15 },

  /**
   * Bruit mensuel de demande : ×[0.95, 1.05).
   * ±5 % suffit à empêcher la prévision parfaite (surprise) sans jamais ruiner un plan
   * correct (justice). Un tirage par segment et par mois, toujours via le RNG seedé.
   */
  bruitDemande: { min: 0.95, amplitude: 0.1 },

  /**
   * Heuristiques des concurrents typés. Chaque type crée une pression différente et
   * donc une décision différente pour le joueur :
   * - AGRESSIF_PRIX force le joueur à choisir entre suivre (marge) ou se différencier ;
   * - PREMIUM rend la course à la réputation coûteuse à ignorer sur la durée ;
   * - SUIVEUR amortit les guerres de prix (le marché « respire ») ;
   * - PLATEFORME crée une érosion lente : l'immobilisme se paie mois après mois ;
   * - FONDS_PREDATEUR est inactif en actes I-II (mécanique des actes IV-V).
   */
  concurrents: {
    AGRESSIF_PRIX: {
      /** Baisse de prix tirée uniformément dans [1 %, 3 %] quand sa part recule. */
      baisseMin: 0.01,
      baisseMax: 0.03,
      /** Plancher : 0.75 × prix de référence — il ne vend jamais à perte absurde. */
      plancherPrixRelatif: 0.75,
    },
    PREMIUM: {
      /** +0.02 réputation/mois : rattrapable, mais seulement si on s'y met tôt. */
      gainReputationMensuel: 0.02,
      /** Réputation sur l'échelle 0-5 du jeu. */
      plafondReputation: 5,
    },
    SUIVEUR: {
      /** Converge chaque mois de 10 % vers le prix moyen du marché (joueur inclus). */
      vitesseConvergence: 0.1,
    },
    PLATEFORME: {
      /** Érosion continue : baisse tirée uniformément dans [0 %, 1 %] chaque mois. */
      baisseMin: 0,
      baisseMax: 0.01,
      /** Plancher design : 0.5 × prix de référence — évite une dérive vers 0 absurde. */
      plancherPrixRelatif: 0.5,
    },
    FONDS_PREDATEUR: {
      /** Inactif en actes I-II — s'anime en actes IV-V (LBO, rachats hostiles). */
      actif: false,
    },
  },

  /**
   * Sensibilités neutres pour la répartition inter-concurrents hors segment (R9 :
   * en actes I-II la part concurrentielle globale est agrégée au niveau du marché).
   */
  sensibilitesNeutres: { sensibilitePrix: 1, sensibiliteReputation: 1, sensibiliteMarketing: 1 },
} as const

/**
 * Paramètres de DESIGN de la spirale de faillite (pas des valeurs légales) — le game over doit
 * être ATTEIGNABLE : les dettes fiscales et sociales ne se reportent pas indéfiniment sans
 * conséquence. Calibration : assignation rapide mais évitable (payer une seule échéance fiscale
 * remet le compteur à zéro), liquidation seulement quand le passif devient écrasant.
 */
export const SIM_DESIGN = {
  /** Mois CONSÉCUTIFS avec au moins une échéance URSSAF/TVA/IS/CFE impayée avant que les créanciers publics n'assignent en redressement judiciaire. */
  moisImpayesFiscauxAvantAssignation: 3,
  /** Liquidation si l'encours de pénalités reportées dépasse ce multiple des charges mensuelles (loyer + coûts fixes + salaires nets). */
  encoursPenalitesEnMoisDeCharges: 3,
  /** Mois de cessation des paiements ininterrompue avant liquidation judiciaire (45 j de déclaration + ouverture, ramenés à la granularité mensuelle). */
  moisCessationAvantLJ: 2,
} as const

// ————————————————————————————————— ARCHÉTYPES (annexe C, volet économique) —————————————————————————————————
//
// Conventions économiques (contrat avec src/engine/market/) :
// - prixReference : prix unitaire HT « normal » du marché ; le joueur fixe prixVente autour.
// - margeBrute : part du prix HT restant après coûts variables directs (matières, COGS).
// - tailleUnitesMois (segment) : demande totale du segment au prix de référence, TOUS
//   acteurs confondus (le joueur n'en capte qu'une part face aux concurrents).
// - sensibilitePrix : élasticité-prix (> 0) ; le moteur de demande applique
//   (prixVente / prixReference)^(-sensibilitePrix). B2C low-cost ≈ 1.4-2.0, B2B/premium ≈ 0.6-1.2.
// - sensibiliteReputation : poids de la réputation (0-5) dans l'attractivité relative.
// - sensibiliteMarketing : poids du budget marketing relatif (rendements décroissants côté moteur).
// - saisonnalite : 12 multiplicateurs (janv → déc), moyenne ≈ 1 (testée dans [0.95, 1.05]).
// - marketingMensuel (concurrent) : pression marketing PERÇUE sur la zone de chalandise du
//   joueur (une plateforme nationale n'expose qu'une fraction de son budget sur la niche).
//
// CALIBRATION DE CROISIÈRE (testée) : un fondateur seul, au prix de référence, dégage
// capaciteUnitesFondateur × prixReference × margeBrute ≈ 1,2-2 × (loyer + coûts fixes + assurances/12).
// Le jeu se joue dans cette marge : chaque embauche, baisse de prix ou choc saisonnier
// doit rester une vraie décision, jamais un no-brainer.

export interface ArchetypeDef {
  id: string
  nom: string
  emoji: string
  description: string
  tauxTVAVentes: TauxTVA
  categorieMicro: MicroCategorie
  margeBrute: number
  prixReference: number
  capexDepart: [number, number]
  apportInitialDefaut: number
  contrainteCle: string
  statutDepartRecommande: StatutJuridique
  capaciteUnitesFondateur: number
  capaciteUnitesParSalarie: number
  brutMensuelEmbaucheDefaut: number
  loyerMensuel: number
  coutsFixesMensuels: number
  assurancesAnnuelles: number
  decouvertAutorise: number
  segments: SegmentMarche[]
  concurrents: Omit<Concurrent, 'partMarche'>[]
  saisonnalite: number[]
  cheminScale: { acte: 3 | 4 | 5; jalon: string }[]
  bossActeV: string
  evenementsDedies: string[]
}

export const ARCHETYPES: Record<string, ArchetypeDef> = {
  'food-truck': {
    id: 'food-truck',
    nom: 'Food-truck',
    emoji: '🚚',
    description:
      'Un camion, une plancha, un emplacement à défendre. Cuisine de rue à panier moyen ' +
      'modeste mais marge solide — tout se joue sur le débit du service de midi.',
    tauxTVAVentes: 'INTERMEDIAIRE', // APPROX — taux restauration unique (alcool à 20 % non ventilé)
    categorieMicro: 'VENTES',
    margeBrute: 0.67,
    prixReference: 12,
    capexDepart: [45_000, 80_000],
    apportInitialDefaut: 12_000, // équilibrage P2 (simulate 100×60 : 0 mort) — était 15 000
    contrainteCle: 'Emplacement et météo : le CA se gagne service par service, sans stock tampon',
    statutDepartRecommande: 'MICRO',
    capaciteUnitesFondateur: 700, // repas/mois (≈ 35 couverts × 20 services)
    capaciteUnitesParSalarie: 550,
    brutMensuelEmbaucheDefaut: 1_850,
    loyerMensuel: 400, // redevances d'emplacements + parking du camion
    coutsFixesMensuels: 3_600, // gaz, carburant, entretien camion, téléphone, compta — équilibrage P2 (était 2 600)
    assurancesAnnuelles: 2_400,
    decouvertAutorise: 3_000,
    segments: [
      {
        id: 'midi-salaries',
        nom: 'Salariés du midi',
        tailleUnitesMois: 2_400,
        sensibilitePrix: 1.6,
        sensibiliteReputation: 0.8,
        sensibiliteMarketing: 0.4,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'soirees-evenements',
        nom: 'Soirées & festivals',
        tailleUnitesMois: 900,
        sensibilitePrix: 1.1,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.6,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'traiteur-entreprises',
        nom: 'Traiteur pour entreprises',
        tailleUnitesMois: 500,
        sensibilitePrix: 0.8,
        sensibiliteReputation: 1.3,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
    ],
    concurrents: [
      { id: 'kebab-rond-point', nom: 'Kebab du Rond-Point', type: 'AGRESSIF_PRIX', prix: 8.5, reputation: 2.4, marketingMensuel: 150 },
      { id: 'gourmet-truck', nom: 'Le Gourmet Roulant', type: 'PREMIUM', prix: 16.5, reputation: 4.3, marketingMensuel: 600 },
      { id: 'pizza-vito', nom: 'Pizza Vito', type: 'SUIVEUR', prix: 11.5, reputation: 3.0, marketingMensuel: 250 },
    ],
    saisonnalite: [0.85, 0.85, 0.95, 1.05, 1.15, 1.2, 1.15, 1.05, 1.1, 1.0, 0.9, 0.85],
    cheminScale: [
      { acte: 3, jalon: 'Flotte de 3 camions + laboratoire de production central' },
      { acte: 4, jalon: 'Franchise régionale (12 licences) + dark kitchens' },
      { acte: 5, jalon: 'Réseau européen de 120 points de vente mobiles' },
    ],
    bossActeV: 'Vorax Food Group — géant mondial du fast-food qui déploie ses camions premium sur chaque emplacement rentable',
    evenementsDedies: ['food-truck-emplacement', 'food-truck-festival', 'canicule'],
  },

  'e-commerce-niche': {
    id: 'e-commerce-niche',
    nom: 'E-commerce de niche',
    emoji: '📦',
    description:
      'Une boutique en ligne sur une niche passionnée. Le cash dort dans le stock, ' +
      'Noël fait l’année, et les plateformes géantes rôdent.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'VENTES',
    margeBrute: 0.5,
    prixReference: 45,
    capexDepart: [8_000, 25_000],
    apportInitialDefaut: 10_000, // équilibrage P2 — était 12 000
    contrainteCle: 'BFR de stock : le cash dort dans les cartons pendant que les pubs brûlent le budget',
    statutDepartRecommande: 'MICRO',
    capaciteUnitesFondateur: 260, // commandes/mois (préparation, SAV, contenu)
    capaciteUnitesParSalarie: 300,
    brutMensuelEmbaucheDefaut: 1_900,
    loyerMensuel: 600, // petit entrepôt / cellule de stockage
    coutsFixesMensuels: 3_600, // CMS, outils, emballages fixes, photo produit, compta — équilibrage P2 (était 2 700)
    assurancesAnnuelles: 1_200,
    decouvertAutorise: 4_000,
    segments: [
      {
        id: 'b2c-france',
        nom: 'Particuliers France',
        tailleUnitesMois: 1_100,
        sensibilitePrix: 1.8,
        sensibiliteReputation: 1.0,
        sensibiliteMarketing: 0.7,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'b2c-ue',
        nom: 'Particuliers UE',
        tailleUnitesMois: 450,
        sensibilitePrix: 2.0,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.8,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'revendeurs-b2b',
        nom: 'Revendeurs & concept-stores',
        tailleUnitesMois: 250,
        sensibilitePrix: 1.2,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
    ],
    concurrents: [
      { id: 'dropshop-discount', nom: 'DropShop Discount', type: 'AGRESSIF_PRIX', prix: 34, reputation: 2.2, marketingMensuel: 3_000 },
      { id: 'maison-heritage', nom: 'Maison Héritage', type: 'PREMIUM', prix: 68, reputation: 4.4, marketingMensuel: 4_500 },
      { id: 'vendeurs-atlas', nom: 'Marketplace Atlas', type: 'PLATEFORME', prix: 40, reputation: 3.6, marketingMensuel: 12_000 },
    ],
    saisonnalite: [0.9, 0.85, 0.9, 0.95, 0.95, 0.85, 0.8, 0.85, 1.0, 1.1, 1.35, 1.5],
    cheminScale: [
      { acte: 3, jalon: 'Entrepôt 800 m² + logistique externalisée, lancement de la marque propre' },
      { acte: 4, jalon: 'Expansion UE multi-langues + rachat d’un concurrent de niche' },
      { acte: 5, jalon: 'Marque omnicanale internationale, boutiques en propre' },
    ],
    bossActeV: 'Zimo Express — plateforme asiatique ultra-low-cost qui inonde le marché de clones à −70 %',
    evenementsDedies: ['ecom-taxe-colis', 'ecom-colis-perdus'],
  },

  'saas-b2b': {
    id: 'saas-b2b',
    nom: 'SaaS B2B',
    emoji: '☁️',
    description:
      'Un logiciel en abonnement pour les pros. Marge de rêve, mais chaque client coûte ' +
      'cher à acquérir et peut partir du jour au lendemain.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'SERVICES_BIC',
    margeBrute: 0.87,
    prixReference: 89, // abonnement mensuel HT par client
    capexDepart: [5_000, 15_000],
    apportInitialDefaut: 9_000, // équilibrage P2 — était 10 000 (archétype déjà tendu, touche douce)
    contrainteCle: 'Churn et coût d’acquisition : la croissance se paie des mois avant de rapporter',
    statutDepartRecommande: 'SASU',
    capaciteUnitesFondateur: 55, // clients servables seul (support + produit)
    capaciteUnitesParSalarie: 45,
    brutMensuelEmbaucheDefaut: 3_200,
    loyerMensuel: 300, // coworking
    coutsFixesMensuels: 2_400, // hébergement, licences, outils, compta — équilibrage P2 (était 2 200)
    assurancesAnnuelles: 1_200,
    decouvertAutorise: 2_000,
    segments: [
      {
        id: 'tpe-self-service',
        nom: 'TPE en self-service',
        tailleUnitesMois: 220,
        sensibilitePrix: 1.7,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.6,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.15,
      },
      {
        id: 'pme-contrats',
        nom: 'PME sous contrat annuel',
        tailleUnitesMois: 130,
        sensibilitePrix: 1.0,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.4,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.2,
      },
      {
        id: 'eti-grands-comptes',
        nom: 'ETI & grands comptes',
        tailleUnitesMois: 50,
        sensibilitePrix: 0.6,
        sensibiliteReputation: 1.5,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 60,
        probaRetardPaiement: 0.3,
      },
    ],
    concurrents: [
      { id: 'stackpilot-us', nom: 'StackPilot (US)', type: 'PREMIUM', prix: 139, reputation: 4.5, marketingMensuel: 15_000 },
      { id: 'cheapflow', nom: 'CheapFlow', type: 'AGRESSIF_PRIX', prix: 49, reputation: 2.6, marketingMensuel: 4_000 },
      { id: 'agencetool-lite', nom: 'AgenceTool Lite', type: 'SUIVEUR', prix: 85, reputation: 3.1, marketingMensuel: 1_500 },
    ],
    saisonnalite: [1.1, 1.0, 1.0, 1.0, 0.95, 0.95, 0.9, 0.8, 1.05, 1.1, 1.1, 1.05],
    cheminScale: [
      { acte: 3, jalon: 'Série A, équipe de 25, ARR 2 M€' },
      { acte: 4, jalon: 'Expansion Europe + rachat d’un concurrent vertical' },
      { acte: 5, jalon: 'Leader de catégorie, IPO en préparation' },
    ],
    bossActeV: 'OmniCloud Inc. — hyperscaler américain qui intègre ta fonctionnalité gratuitement dans sa suite',
    evenementsDedies: ['saas-churn-grand-compte', 'saas-faille-securite'],
  },

  'atelier-laser': {
    id: 'atelier-laser',
    nom: 'Atelier de découpe laser',
    emoji: '⚙️',
    description:
      'Sous-traitance de découpe et pliage pour l’industrie. Machine en leasing, ' +
      'donneurs d’ordre qui paient à 60 jours : la tréso est un sport de combat.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'SERVICES_BIC',
    margeBrute: 0.4,
    prixReference: 850, // commande moyenne HT
    capexDepart: [120_000, 180_000], // machine fibre — financée en leasing (mensualités via Pret)
    apportInitialDefaut: 24_000, // équilibrage P2 — était 30 000
    contrainteCle: 'Leasing lourd + B2B à 60 jours : la machine tourne, la trésorerie attend',
    statutDepartRecommande: 'SASU',
    capaciteUnitesFondateur: 14, // commandes/mois (programmation + production + livraison)
    capaciteUnitesParSalarie: 12,
    brutMensuelEmbaucheDefaut: 2_400,
    loyerMensuel: 1_200, // atelier 300 m²
    coutsFixesMensuels: 2_100, // énergie, maintenance, consommables fixes (hors mensualité leasing) — équilibrage P2 (était 1 400)
    assurancesAnnuelles: 3_600,
    decouvertAutorise: 10_000,
    segments: [
      {
        id: 'donneurs-ordre-industriels',
        nom: 'Donneurs d’ordre industriels',
        tailleUnitesMois: 55,
        sensibilitePrix: 1.1,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 60,
        probaRetardPaiement: 0.3,
      },
      {
        id: 'pme-mecanique-locales',
        nom: 'PME mécaniques locales',
        tailleUnitesMois: 35,
        sensibilitePrix: 1.3,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.25,
      },
      {
        id: 'makers-particuliers',
        nom: 'Makers & particuliers',
        tailleUnitesMois: 15,
        sensibilitePrix: 1.8,
        sensibiliteReputation: 0.7,
        sensibiliteMarketing: 0.5,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
    ],
    concurrents: [
      { id: 'decoupe-industrielle-est', nom: 'Découpe Industrielle de l’Est', type: 'AGRESSIF_PRIX', prix: 690, reputation: 2.9, marketingMensuel: 800 },
      { id: 'precilase-aero', nom: 'Précilase Aéro', type: 'PREMIUM', prix: 1_250, reputation: 4.5, marketingMensuel: 1_800 },
      { id: 'toleries-reunies', nom: 'Tôleries Réunies', type: 'SUIVEUR', prix: 870, reputation: 3.2, marketingMensuel: 400 },
    ],
    saisonnalite: [1.05, 1.05, 1.1, 1.05, 1.05, 1.0, 0.95, 0.6, 1.1, 1.1, 1.05, 0.9],
    cheminScale: [
      { acte: 3, jalon: '2e machine fibre + équipe de nuit, certification ISO 9001' },
      { acte: 4, jalon: 'Rachat d’un atelier de pliage + bureau d’études intégré' },
      { acte: 5, jalon: 'Groupe de sous-traitance multi-sites, marchés aéronautique et défense' },
    ],
    bossActeV: 'Steelmann AG — groupe industriel intégré qui internalise la découpe de tous tes donneurs d’ordre',
    evenementsDedies: ['laser-panne-machine', 'laser-gros-appel-offres'],
  },

  'conseil-b2b': {
    id: 'conseil-b2b',
    nom: 'Conseil B2B',
    emoji: '💼',
    description:
      'Consultant indépendant : quasi aucun capital, marge maximale — mais le seul actif ' +
      'est ton temps, et la prospection en dévore la moitié.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'BNC_SSI',
    margeBrute: 0.95,
    prixReference: 600, // TJM HT
    capexDepart: [0, 2_000],
    apportInitialDefaut: 4_500, // équilibrage P2 — était 5 000
    contrainteCle: 'Le temps facturable est la seule matière première — et il est borné à ~8 jours/mois',
    statutDepartRecommande: 'MICRO',
    capaciteUnitesFondateur: 8, // jours facturables/mois (le reste : prospection, avant-vente, admin)
    capaciteUnitesParSalarie: 10,
    brutMensuelEmbaucheDefaut: 3_400,
    loyerMensuel: 400, // coworking + salles de réunion
    coutsFixesMensuels: 2_850, // véhicule, outils, compta, prospection récurrente — équilibrage P2 (était 2 200)
    assurancesAnnuelles: 1_200,
    decouvertAutorise: 2_000,
    segments: [
      {
        id: 'pme-locales',
        nom: 'PME locales',
        tailleUnitesMois: 30,
        sensibilitePrix: 1.2,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.4,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
      {
        id: 'eti-regionales',
        nom: 'ETI régionales',
        tailleUnitesMois: 18,
        sensibilitePrix: 0.9,
        sensibiliteReputation: 1.4,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.25,
      },
      {
        id: 'grands-comptes',
        nom: 'Grands comptes',
        tailleUnitesMois: 12,
        sensibilitePrix: 0.6,
        sensibiliteReputation: 1.5,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 60,
        probaRetardPaiement: 0.35,
      },
    ],
    concurrents: [
      { id: 'freelance-junior-network', nom: 'Réseau Freelances Juniors', type: 'AGRESSIF_PRIX', prix: 420, reputation: 2.5, marketingMensuel: 300 },
      { id: 'cabinet-meridian', nom: 'Cabinet Méridian', type: 'PREMIUM', prix: 980, reputation: 4.4, marketingMensuel: 2_500 },
      { id: 'consultants-associes', nom: 'Consultants & Associés', type: 'SUIVEUR', prix: 620, reputation: 3.2, marketingMensuel: 600 },
    ],
    saisonnalite: [1.05, 1.05, 1.1, 1.05, 1.05, 1.0, 0.9, 0.55, 1.15, 1.15, 1.1, 0.85],
    cheminScale: [
      { acte: 3, jalon: 'Cabinet de 10 consultants + offre packagée récurrente' },
      { acte: 4, jalon: 'Croissance externe : rachat d’un cabinet complémentaire' },
      { acte: 5, jalon: 'Réseau international, marque de conseil reconnue' },
    ],
    bossActeV: 'Quadrivium Global — Big Four qui casse les prix grâce à ses agents IA',
    evenementsDedies: ['conseil-marche-public', 'conseil-livre-blanc'],
  },

  'salon-coiffure': {
    id: 'salon-coiffure',
    nom: 'Salon de coiffure',
    emoji: '✂️',
    description:
      'Un salon de quartier : clientèle fidèle, marge élevée sur la prestation, ' +
      'mais chaque fauteuil vide est du chiffre perdu à jamais.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'SERVICES_BIC',
    margeBrute: 0.88,
    prixReference: 42, // prestation moyenne HT
    capexDepart: [40_000, 70_000],
    apportInitialDefaut: 16_000, // équilibrage P2 — était 20 000
    contrainteCle: 'Capacité périssable : un créneau non réservé est perdu, la masse salariale reste',
    statutDepartRecommande: 'EURL',
    capaciteUnitesFondateur: 190, // prestations/mois (≈ 9-10/jour)
    capaciteUnitesParSalarie: 170,
    brutMensuelEmbaucheDefaut: 1_900,
    loyerMensuel: 1_500, // local commercial en centre-ville
    coutsFixesMensuels: 3_750, // eau, électricité, produits fixes, redevances musique, compta — équilibrage P2 (était 2 600)
    assurancesAnnuelles: 1_500,
    decouvertAutorise: 4_000,
    segments: [
      {
        id: 'femmes-quartier',
        nom: 'Clientèle femmes du quartier',
        tailleUnitesMois: 750,
        sensibilitePrix: 1.3,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.5,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'hommes-barbier',
        nom: 'Hommes & barbier',
        tailleUnitesMois: 550,
        sensibilitePrix: 1.6,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.5,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'evenementiel-mariages',
        nom: 'Événementiel & mariages',
        tailleUnitesMois: 100,
        sensibilitePrix: 0.8,
        sensibiliteReputation: 1.4,
        sensibiliteMarketing: 0.4,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.15,
      },
    ],
    concurrents: [
      { id: 'lowcost-coiff', nom: 'LowCost’Coiff', type: 'AGRESSIF_PRIX', prix: 25, reputation: 2.3, marketingMensuel: 900 },
      { id: 'atelier-figaro', nom: 'L’Atelier Figaro', type: 'PREMIUM', prix: 65, reputation: 4.5, marketingMensuel: 1_200 },
      { id: 'salon-du-centre', nom: 'Salon du Centre', type: 'SUIVEUR', prix: 40, reputation: 3.0, marketingMensuel: 300 },
    ],
    saisonnalite: [0.9, 0.9, 0.95, 1.0, 1.05, 1.15, 1.0, 0.85, 1.0, 1.0, 1.05, 1.15],
    cheminScale: [
      { acte: 3, jalon: '3 salons + académie de formation interne' },
      { acte: 4, jalon: 'Master-franchise nationale (40 salons)' },
      { acte: 5, jalon: 'Chaîne européenne + marque de cosmétiques en propre' },
    ],
    bossActeV: 'GlobalCuts Corp. — franchise mondiale de barbershops à abonnement illimité',
    evenementsDedies: ['coiffure-depart-employe-fichier', 'coiffure-tendance-virale'],
  },

  plombier: {
    id: 'plombier',
    nom: 'Plombier-chauffagiste',
    emoji: '🚿',
    description:
      'Artisan du bâtiment : dépannages bien payés, chantiers qui traînent, ' +
      'décennale obligatoire et hiver qui fait l’année.',
    tauxTVAVentes: 'INTERMEDIAIRE', // APPROX — taux unique travaux logement > 2 ans (neuf à 20 % non ventilé)
    categorieMicro: 'SERVICES_BIC',
    margeBrute: 0.57,
    prixReference: 320, // intervention moyenne HT
    capexDepart: [15_000, 35_000], // camionnette équipée + outillage
    apportInitialDefaut: 10_000, // équilibrage P2 — était 12 000
    contrainteCle: 'Décennale obligatoire, urgences imprévisibles : impossible de lisser le planning',
    statutDepartRecommande: 'MICRO',
    capaciteUnitesFondateur: 26, // interventions/mois
    capaciteUnitesParSalarie: 22,
    brutMensuelEmbaucheDefaut: 2_200,
    loyerMensuel: 400, // garage-atelier
    coutsFixesMensuels: 3_000, // véhicule, carburant, outillage, téléphone, compta — équilibrage P2 (était 2 200)
    assurancesAnnuelles: 2_400, // dont RC pro + décennale (fourchette légale A4 : 1 500-3 000 €/an)
    decouvertAutorise: 3_000,
    segments: [
      {
        id: 'depannage-particuliers',
        nom: 'Dépannage particuliers',
        tailleUnitesMois: 110,
        sensibilitePrix: 1.4,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.6,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'renovation-chantiers',
        nom: 'Chantiers de rénovation',
        tailleUnitesMois: 60,
        sensibilitePrix: 1.1,
        sensibiliteReputation: 1.0,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.3,
      },
      {
        id: 'syndics-bailleurs',
        nom: 'Syndics & bailleurs',
        tailleUnitesMois: 40,
        sensibilitePrix: 0.9,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.25,
      },
    ],
    concurrents: [
      { id: 'allo-depann-express', nom: 'Allô Dépann’Express', type: 'AGRESSIF_PRIX', prix: 240, reputation: 2.2, marketingMensuel: 1_500 },
      { id: 'maison-hydraulique', nom: 'La Maison Hydraulique', type: 'PREMIUM', prix: 450, reputation: 4.4, marketingMensuel: 800 },
      { id: 'sanitherm', nom: 'Sanitherm', type: 'SUIVEUR', prix: 330, reputation: 3.1, marketingMensuel: 350 },
    ],
    saisonnalite: [1.2, 1.15, 1.05, 0.95, 0.9, 0.85, 0.85, 0.8, 1.0, 1.1, 1.15, 1.2],
    cheminScale: [
      { acte: 3, jalon: 'Équipe de 8 + astreinte 24/7 sous contrat' },
      { acte: 4, jalon: 'Multiservices bâtiment (CVC, électricité) multi-agences' },
      { acte: 5, jalon: 'Groupe régional de services à l’habitat, contrats grands comptes' },
    ],
    bossActeV: 'Domexia — groupe multiservices national adossé à un énergéticien, qui verrouille les contrats d’entretien',
    evenementsDedies: ['batiment-intemperies', 'batiment-sous-traitant'],
  },

  boulangerie: {
    id: 'boulangerie',
    nom: 'Boulangerie artisanale',
    emoji: '🥖',
    description:
      'Fonds de commerce lourd, fournil dès 4 h du matin, clientèle quotidienne fidèle — ' +
      'mais la canicule vide la rue et les invendus partent à la poubelle.',
    tauxTVAVentes: 'REDUIT', // APPROX — taux unique alimentaire (snacking/consommation immédiate à 10 % non ventilé)
    categorieMicro: 'VENTES',
    margeBrute: 0.72,
    prixReference: 4.5, // panier moyen HT
    capexDepart: [150_000, 250_000], // fonds de commerce + fournil
    apportInitialDefaut: 32_000, // équilibrage P2 — était 40 000
    contrainteCle: 'Fonds de commerce lourd, marge au gramme, invendus quotidiens',
    statutDepartRecommande: 'EURL',
    capaciteUnitesFondateur: 2_200, // paniers servis/mois seul (production + vente)
    capaciteUnitesParSalarie: 1_300,
    brutMensuelEmbaucheDefaut: 2_100,
    loyerMensuel: 1_800,
    coutsFixesMensuels: 3_450, // énergie du four, eau, maintenance, compta — équilibrage P2 (était 3 000)
    assurancesAnnuelles: 2_400,
    decouvertAutorise: 8_000,
    segments: [
      {
        id: 'quartier-quotidien',
        nom: 'Clientèle de quartier',
        tailleUnitesMois: 7_500,
        sensibilitePrix: 1.5,
        sensibiliteReputation: 1.0,
        sensibiliteMarketing: 0.3,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'cafes-restaurants',
        nom: 'Cafés & restaurants',
        tailleUnitesMois: 1_200,
        sensibilitePrix: 1.1,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
      {
        id: 'collectivites-ecoles',
        nom: 'Collectivités & écoles',
        tailleUnitesMois: 800,
        sensibilitePrix: 0.9,
        sensibiliteReputation: 1.0,
        sensibiliteMarketing: 0.1,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.15,
      },
    ],
    concurrents: [
      { id: 'hyper-du-centre', nom: 'Hyper du Centre (rayon pain)', type: 'AGRESSIF_PRIX', prix: 3.1, reputation: 2.4, marketingMensuel: 2_500 },
      { id: 'maison-levain-dor', nom: 'Maison Levain d’Or', type: 'PREMIUM', prix: 6.8, reputation: 4.6, marketingMensuel: 500 },
      { id: 'croustipain-franchise', nom: 'Croustipain (franchise)', type: 'SUIVEUR', prix: 4.3, reputation: 2.9, marketingMensuel: 1_200 },
    ],
    saisonnalite: [1.05, 1.0, 1.05, 1.05, 1.0, 0.95, 0.8, 0.7, 1.05, 1.1, 1.1, 1.15],
    cheminScale: [
      { acte: 3, jalon: '2e fournil + tournées de livraison CHR structurées' },
      { acte: 4, jalon: 'Meunerie partenaire + 5 boutiques en propre' },
      { acte: 5, jalon: 'Groupe de boulangeries premium, export du savoir-faire' },
    ],
    bossActeV: 'PanemCorp — industriel de la viennoiserie surgelée qui ouvre un terminal de cuisson à chaque coin de rue',
    evenementsDedies: ['boulangerie-prix-beurre', 'boulangerie-concours-baguette', 'boulangerie-voisin-fournil'],
  },

  'marketplace-services': {
    id: 'marketplace-services',
    nom: 'Marketplace de services',
    emoji: '🤝',
    description:
      'Une plateforme qui met en relation pros et clients contre commission. ' +
      'Problème de l’œuf et de la poule : sans offre pas de demande, sans volume pas de commission.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'SERVICES_BIC',
    // Unité = transaction ; prixReference = commission moyenne perçue (take rate ≈ 15 % d'une
    // mission de ~120 €). margeBrute 0.70 = ce qui reste après frais de paiement/support par transaction.
    margeBrute: 0.7,
    prixReference: 18,
    capexDepart: [10_000, 30_000], // développement du MVP
    apportInitialDefaut: 13_000, // équilibrage P2 — était 15 000 (archétype déjà tendu, touche douce)
    contrainteCle: 'Effet réseau à amorcer : chaque transaction subventionnée aujourd’hui achète le volume de demain',
    statutDepartRecommande: 'SASU',
    capaciteUnitesFondateur: 320, // transactions modérées/servies par mois, seul
    capaciteUnitesParSalarie: 280,
    brutMensuelEmbaucheDefaut: 2_800,
    loyerMensuel: 250, // coworking
    coutsFixesMensuels: 2_300, // hébergement, outils, juridique, compta — équilibrage P2 (était 2 100)
    assurancesAnnuelles: 1_400,
    decouvertAutorise: 3_000,
    segments: [
      {
        id: 'particuliers-urbains',
        nom: 'Particuliers urbains',
        tailleUnitesMois: 1_400,
        sensibilitePrix: 1.7,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.8,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'entreprises-clientes',
        nom: 'Entreprises clientes',
        tailleUnitesMois: 500,
        sensibilitePrix: 1.0,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.4,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
      {
        id: 'collectivites-locales',
        nom: 'Collectivités locales',
        tailleUnitesMois: 100,
        sensibilitePrix: 0.7,
        sensibiliteReputation: 1.3,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.25,
      },
    ],
    concurrents: [
      { id: 'servicehub-global', nom: 'ServiceHub Global', type: 'PLATEFORME', prix: 15, reputation: 3.8, marketingMensuel: 25_000 },
      { id: 'jobber-flash', nom: 'Jobber Flash', type: 'AGRESSIF_PRIX', prix: 12, reputation: 2.5, marketingMensuel: 6_000 },
      { id: 'annuaire-pro-local', nom: 'Annuaire Pro Local', type: 'SUIVEUR', prix: 17, reputation: 2.8, marketingMensuel: 1_000 },
    ],
    saisonnalite: [1.0, 0.95, 1.05, 1.05, 1.0, 0.95, 0.85, 0.75, 1.2, 1.1, 1.05, 1.05],
    cheminScale: [
      { acte: 3, jalon: 'Effet réseau : 10 000 pros actifs, monétisation SaaS des offreurs' },
      { acte: 4, jalon: 'Verticalisation : assurance, paiement et financement intégrés' },
      { acte: 5, jalon: 'Super-app des services, expansion UE' },
    ],
    bossActeV: 'HyperServe — super-app mondiale qui subventionne chaque transaction à perte pour assécher le marché',
    evenementsDedies: ['marketplace-desintermediation', 'marketplace-effet-reseau'],
  },

  greentech: {
    id: 'greentech',
    nom: 'Greentech — efficacité énergétique',
    emoji: '🌱',
    description:
      'Audit et installation de solutions d’efficacité énergétique. Cycle de vente long, ' +
      'clients publics qui paient tard, et un modèle suspendu aux aides d’État.',
    tauxTVAVentes: 'NORMAL', // APPROX — la rénovation énergétique des particuliers relèverait du taux réduit (non ventilé)
    categorieMicro: 'SERVICES_BIC',
    margeBrute: 0.45,
    prixReference: 2_400, // projet moyen HT
    capexDepart: [30_000, 60_000],
    apportInitialDefaut: 20_000, // équilibrage P2 — était 25 000
    contrainteCle: 'Cycle de vente long et dépendance aux aides publiques : un décret peut retourner le marché',
    statutDepartRecommande: 'SASU',
    capaciteUnitesFondateur: 4, // projets livrés/mois seul (audit + pose + dossier d'aides)
    capaciteUnitesParSalarie: 3,
    brutMensuelEmbaucheDefaut: 2_600,
    loyerMensuel: 700, // bureau + petit atelier
    coutsFixesMensuels: 2_300, // véhicule, instruments de mesure, logiciels, compta — équilibrage P2 (était 1 800)
    assurancesAnnuelles: 2_400, // RC pro + décennale (fourchette légale A4)
    decouvertAutorise: 5_000,
    segments: [
      {
        id: 'pme-tertiaire',
        nom: 'PME du tertiaire',
        tailleUnitesMois: 14,
        sensibilitePrix: 1.0,
        sensibiliteReputation: 1.2,
        sensibiliteMarketing: 0.4,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.25,
      },
      {
        id: 'collectivites',
        nom: 'Collectivités',
        tailleUnitesMois: 8,
        sensibilitePrix: 0.7,
        sensibiliteReputation: 1.3,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 60,
        probaRetardPaiement: 0.3,
      },
      {
        id: 'particuliers-maison',
        nom: 'Particuliers (maison individuelle)',
        tailleUnitesMois: 6,
        sensibilitePrix: 1.5,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.6,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
    ],
    concurrents: [
      { id: 'voltinstall-national', nom: 'VoltInstall National', type: 'AGRESSIF_PRIX', prix: 1_900, reputation: 2.7, marketingMensuel: 8_000 },
      { id: 'therm-expert-conseil', nom: 'Therm’Expert Conseil', type: 'PREMIUM', prix: 3_400, reputation: 4.4, marketingMensuel: 2_000 },
      { id: 'elec-habitat-services', nom: 'Élec’Habitat Services', type: 'SUIVEUR', prix: 2_450, reputation: 3.0, marketingMensuel: 900 },
    ],
    saisonnalite: [1.05, 1.0, 1.05, 1.0, 0.9, 0.85, 0.8, 0.75, 1.15, 1.2, 1.2, 1.05],
    cheminScale: [
      { acte: 3, jalon: 'Bureau d’études intégré + 20 chantiers/mois' },
      { acte: 4, jalon: 'Industrialisation : atelier d’assemblage + R&D brevetée' },
      { acte: 5, jalon: 'Champion européen de l’efficacité énergétique (CBAM, appels d’offres UE)' },
    ],
    bossActeV: 'Voltaris Energy — énergéticien géant qui rachète le secteur et brade l’installation pour vendre son électricité',
    evenementsDedies: ['green-subvention-modifiee', 'green-marche-public'],
  },

  'agro-bio': {
    id: 'agro-bio',
    nom: 'Maraîchage bio & circuits courts',
    emoji: '🥕',
    description:
      'Paniers bio en vente directe et circuits courts. La météo décide de la récolte, ' +
      'la certification ne pardonne pas, et l’hiver ne produit rien.',
    tauxTVAVentes: 'REDUIT',
    categorieMicro: 'VENTES', // APPROX — le régime agricole (micro-BA) est modélisé comme micro-BIC ventes
    margeBrute: 0.5,
    prixReference: 26, // panier / caisse HT
    capexDepart: [25_000, 60_000], // serres, irrigation, matériel
    apportInitialDefaut: 17_000, // équilibrage P2 — était 20 000 (hiver déjà punitif, touche douce)
    contrainteCle: 'La météo décide, la certification bio ne pardonne pas, l’hiver ne produit rien',
    statutDepartRecommande: 'MICRO',
    capaciteUnitesFondateur: 340, // paniers/mois en pleine saison de croisière
    capaciteUnitesParSalarie: 260,
    brutMensuelEmbaucheDefaut: 1_850,
    loyerMensuel: 500, // fermage + local de vente
    coutsFixesMensuels: 2_450, // eau, carburant, certification bio, marchés, compta — équilibrage P2 (était 2 200)
    assurancesAnnuelles: 1_800,
    decouvertAutorise: 4_000,
    segments: [
      {
        id: 'amap-marches',
        nom: 'AMAP & marchés',
        tailleUnitesMois: 1_200,
        sensibilitePrix: 1.2,
        sensibiliteReputation: 1.3,
        sensibiliteMarketing: 0.4,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
      {
        id: 'magasins-bio',
        nom: 'Magasins bio indépendants',
        tailleUnitesMois: 500,
        sensibilitePrix: 1.0,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 30,
        probaRetardPaiement: 0.2,
      },
      {
        id: 'restauration-collective',
        nom: 'Restauration collective',
        tailleUnitesMois: 300,
        sensibilitePrix: 0.8,
        sensibiliteReputation: 0.9,
        sensibiliteMarketing: 0.1,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.3,
      },
    ],
    concurrents: [
      { id: 'rayon-bio-gms', nom: 'Rayon bio de la GMS', type: 'AGRESSIF_PRIX', prix: 18, reputation: 2.5, marketingMensuel: 4_000 },
      { id: 'ferme-trois-chenes', nom: 'Ferme des Trois Chênes', type: 'PREMIUM', prix: 34, reputation: 4.6, marketingMensuel: 300 },
      { id: 'coop-terroir', nom: 'Coop’Terroir', type: 'SUIVEUR', prix: 25, reputation: 3.3, marketingMensuel: 700 },
    ],
    saisonnalite: [0.7, 0.7, 0.85, 1.0, 1.15, 1.25, 1.25, 1.2, 1.2, 1.1, 0.9, 0.7],
    cheminScale: [
      { acte: 3, jalon: 'Atelier de transformation + 3 magasins de producteurs' },
      { acte: 4, jalon: 'Coopérative de 30 fermes + marque nationale' },
      { acte: 5, jalon: 'Filière bio intégrée, export UE' },
    ],
    bossActeV: 'AgriGlobal Foods — géant de l’agroalimentaire qui lance une gamme « bio » industrielle à prix cassé',
    evenementsDedies: ['agro-secheresse', 'agro-prime-conversion'],
  },

  'studio-jeu-video': {
    id: 'studio-jeu-video',
    nom: 'Studio de jeu vidéo',
    emoji: '🎮',
    description:
      'Petit studio indé : la prestation pour éditeurs paie les factures pendant que ' +
      'le jeu maison avance la nuit. Des mois de production avant le premier euro.',
    tauxTVAVentes: 'NORMAL',
    categorieMicro: 'BNC_SSI',
    margeBrute: 0.8,
    // Unité = jour de production vendu (mix work-for-hire + ventes du jeu maison lissées).
    prixReference: 420,
    capexDepart: [10_000, 25_000], // postes de travail, licences moteurs, devkits
    apportInitialDefaut: 10_000, // équilibrage P2 — était 12 000 (archétype déjà tendu, touche douce)
    contrainteCle: 'Des mois de production avant le premier euro de revenu : la prestation finance le rêve',
    statutDepartRecommande: 'SASU',
    capaciteUnitesFondateur: 13, // jours de production vendables/mois
    capaciteUnitesParSalarie: 11,
    brutMensuelEmbaucheDefaut: 2_900,
    loyerMensuel: 400, // bureau partagé
    coutsFixesMensuels: 2_500, // licences, serveurs de build, matériel, compta — équilibrage P2 (était 2 300)
    assurancesAnnuelles: 900,
    decouvertAutorise: 2_000,
    segments: [
      {
        id: 'editeurs-work-for-hire',
        nom: 'Éditeurs (work-for-hire)',
        tailleUnitesMois: 50,
        sensibilitePrix: 1.0,
        sensibiliteReputation: 1.3,
        sensibiliteMarketing: 0.3,
        b2b: true,
        delaiPaiementJours: 45,
        probaRetardPaiement: 0.25,
      },
      {
        id: 'studios-sous-traitance',
        nom: 'Studios plus gros (sous-traitance)',
        tailleUnitesMois: 25,
        sensibilitePrix: 1.2,
        sensibiliteReputation: 1.1,
        sensibiliteMarketing: 0.2,
        b2b: true,
        delaiPaiementJours: 60,
        probaRetardPaiement: 0.3,
      },
      {
        id: 'ventes-directes-joueurs',
        nom: 'Joueurs (ventes directes)',
        tailleUnitesMois: 20,
        sensibilitePrix: 1.6,
        sensibiliteReputation: 1.4,
        sensibiliteMarketing: 0.7,
        b2b: false,
        delaiPaiementJours: 0,
        probaRetardPaiement: 0.02,
      },
    ],
    concurrents: [
      { id: 'devfarm-offshore', nom: 'DevFarm Offshore', type: 'AGRESSIF_PRIX', prix: 280, reputation: 2.4, marketingMensuel: 2_000 },
      { id: 'pixelforge-aa', nom: 'PixelForge AA', type: 'PREMIUM', prix: 640, reputation: 4.5, marketingMensuel: 5_000 },
      { id: 'indie-collectif', nom: 'Le Collectif Indé', type: 'SUIVEUR', prix: 400, reputation: 3.0, marketingMensuel: 400 },
    ],
    saisonnalite: [0.95, 0.9, 0.95, 0.9, 0.95, 1.15, 1.15, 0.95, 0.95, 1.0, 1.05, 1.2],
    cheminScale: [
      { acte: 3, jalon: 'Équipe de 12, premier hit + contrat d’édition signé' },
      { acte: 4, jalon: 'Auto-édition + rachat d’un studio junior, live-ops' },
      { acte: 5, jalon: 'Groupe multi-studios, licence phare mondiale' },
    ],
    bossActeV: 'Titanplay Interactive — méga-éditeur qui rachète les studios et sature les stores de clones free-to-play',
    // Ids historiques stables (préfixe freelance-dev) : missions work-for-hire et meetup dev.
    evenementsDedies: ['freelance-dev-mission-longue', 'freelance-dev-conference'],
  },
}

// Multiplicateurs de difficulté (design pur) : DECOUVERTE adoucit la demande et les aléas,
// CAUCHEMAR les durcit. REALISTE = référence neutre.
export const DIFFICULTES: Record<
  'DECOUVERTE' | 'REALISTE' | 'CAUCHEMAR',
  { multDemande: number; multProbaRetard: number; multPoidsEvenementsNegatifs: number; tresoDepartBonus: number }
> = {
  DECOUVERTE: { multDemande: 1.15, multProbaRetard: 0.7, multPoidsEvenementsNegatifs: 0.7, tresoDepartBonus: 5_000 },
  REALISTE: { multDemande: 1, multProbaRetard: 1, multPoidsEvenementsNegatifs: 1, tresoDepartBonus: 0 },
  CAUCHEMAR: { multDemande: 0.85, multProbaRetard: 1.4, multPoidsEvenementsNegatifs: 1.4, tresoDepartBonus: 0 },
}
