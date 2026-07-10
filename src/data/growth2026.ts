// SOURCE UNIQUE DE VÉRITÉ LÉGALE — Annexes A11-A14 et A16 (seuils de croissance, participation,
// holdings & groupes, financement, vie de grande entreprise). Année 2026.
// Règles R1/R8 : voir src/data/legalFR2026.ts.

export type StadeFinancement =
  | 'LOVE_MONEY'
  | 'SEED'
  | 'SERIE_A'
  | 'SERIE_BC'
  | 'DETTE_PRIVEE'
  | 'IPO'

export const GROWTH_2026 = {
  // ————————————————————————————————— A11. Seuils de croissance —————————————————————————————————
  seuils: {
    s11: {
      cse: true,
      contributionFormation: 0.01, // passe de 0,55 % à 1 % de la masse salariale
      contributionFormationAvant: 0.0055,
      versementMobilite: 'PARAM_COMMUNE', // selon commune — paramètre de partie
      versementMobilitePlafond: 0.032, // APPROX — plafond francilien 2026
    },
    s20: {
      oeth: { tauxObligation: 0.06, contributionParBeneficiaireManquantSmicH: [400, 600] }, // APPROX AGEFIPH
      finDeductionHeuresSupp: true,
    },
    s50: {
      cseComplet: true,
      cssctSeuil: 300,
      participationObligatoire: true,
      reglementInterieur: true,
      indexEgalite: { scoreMin: 75, penaliteMaxPctMasseSalariale: 0.01 },
      naoSiDelegueSyndical: true,
      bdese: true,
    },
    cac: {
      // 2 des 3 critères — APPROX vérifier décret 2024
      criteres: { totalBilan: 5_000_000, ca: 10_000_000, salaries: 50 },
      criteresRequis: 2,
      honorairesAnnuels: [10_000, 40_000],
    },
    s250: {
      eti: true,
      aideApprentiReduite: true,
      controlesRenforces: true,
    },
    s1000: {
      comiteGroupe: true,
      pseRenforce: true,
      congesCetStructures: true,
    },
    csrd: { employes: 1_000, ca: 450_000_000, coutReportingAnnuel: [100_000, 500_000] }, // APPROX Omnibus UE 2025-2026
  },

  // ————————————————————————————————— A12. Participation & épargne salariale —————————————————————————————————
  participation: {
    // Formule légale : RSP = ½ × (B − 5 % C) × (S / VA) — à implémenter telle quelle.
    facteur: 0.5,
    tauxRemunerationCapitauxPropres: 0.05,
    forfaitSocial: {
      moins50Salaries: 0,
      interessement50a249: 0,
      defaut: 0.20,
    },
    plafondsAbondement: {
      peePctPASS: 0.08, // 3 844,80 € en 2026
      percoPctPASS: 0.16, // 7 689,60 € en 2026
    },
  },

  // ————————————————————————————————— A13. Holdings & groupes —————————————————————————————————
  holdings: {
    integrationFiscale: { detentionMin: 0.95, dureeOptionAnnees: 5, qpfcDividendesIntragroupe: 0.01 },
    mereFille: { detentionMin: 0.05, dureeDetentionMinAnnees: 2, qpfc: 0.05 },
    apportCession150OBTer: {
      delaiCessionSansDecheanceAnnees: 3,
      reinvestissementMinPct: 0.60,
      delaiReinvestissementAnnees: 2,
    },
    pacteDutreil: { abattement: 0.75, engagementCollectifAnnees: 2, engagementIndividuelAnnees: 4 },
    managementFees: { exigences: ['convention_ecrite', 'prestations_reelles', 'prix_de_marche'] },
    controleConcentrations: { caMondialCumule: 150_000_000, caFranceParPartie: 50_000_000, nbPartiesMin: 2 },
  },

  // ————————————————————————————————— A13 bis. M&A & LBO —————————————————————————————————
  ma: { gapActivationFenetreMois: [12, 36] },
  lbo: {
    levierEbitda: [3, 5],
    tauxDetteSenior: [0.05, 0.07],
    covenantDetteNetteSurEbitdaMax: 4.5,
  },

  // ————————————————————————————————— A14. Financement de la croissance (APPROX marché 2026) —————————————————————————————————
  financement: {
    stades: {
      LOVE_MONEY: { ticket: [5_000, 50_000], valoPreMoney: null, dilution: [0, 0], exigences: 'confiance' },
      SEED: { ticket: [300_000, 1_500_000], valoPreMoney: [2_000_000, 6_000_000], dilution: [0.15, 0.25], exigences: 'traction, équipe' },
      SERIE_A: { ticket: [2_000_000, 8_000_000], valoPreMoney: [8_000_000, 25_000_000], dilution: [0.15, 0.25], exigences: 'ARR/CA, croissance' },
      SERIE_BC: { ticket: [10_000_000, 50_000_000], valoPreMoney: [40_000_000, 200_000_000], dilution: [0.10, 0.20], exigences: 'métriques, international' },
      DETTE_PRIVEE: { ticket: null, valoPreMoney: null, dilution: [0, 0], exigences: 'EBITDA, covenants' },
      IPO: { ticket: [10_000_000, Number.POSITIVE_INFINITY], valoPreMoney: null, dilution: null, exigences: 'comptes IFRS, AMF' },
    } satisfies Record<StadeFinancement, unknown>,
    ipo: {
      montantMin: 10_000_000,
      flottantMinEuronextGrowth: 2_500_000,
      flottantMinPctEuronext: 0.25,
      coutsPctMontant: [0.05, 0.08],
      coutAnnuelCotation: [500_000, 1_000_000],
      decoteIntroduction: [0.10, 0.15], // APPROX — décote d'introduction (underpricing) marché 2026
      anneesComptesCertifiesMin: 3, // APPROX — historique de comptes audités exigé par Euronext
    },
    termSheet: { liquidationPreference: 1 }, // 1× — valo, board seat, vesting, ratchet négociés dans des bornes moteur
    bspce: { reserveA: 'SAS_MOINS_15_ANS' }, // APPROX LF récentes — régime fiscal en paramètre P5+
  },

  // ————————————————————————————————— A13 ter. Offres publiques (acte V) —————————————————————————————————
  opa: {
    /** Seuil de contrôle des offres publiques : 30 % du capital ou des droits de vote —
     * seuil de dépôt obligatoire (art. L. 433-3 CMF, art. 234-2 RG AMF). */
    seuilControle: 0.30,
    // APPROX — prime d'offre observée sur les OPA Euronext (marché 2026) : bornes du tirage.
    primeOffre: [0.20, 0.40],
  },

  // ————————————————————————————————— A16. Vie de grande entreprise —————————————————————————————————
  grandeEntreprise: {
    taxeApprentissage: 0.0068,
    taxeApprentissageAlsaceMoselle: 0.0044,
    contributionFormationDes11: 0.01,
    assurances: { dAndOAnnuel: [5_000, 30_000] },
    sapin2SeuilSalaries: 500,
  },
} as const

export type Growth2026 = typeof GROWTH_2026
