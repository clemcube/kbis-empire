// SOURCE UNIQUE DE VÉRITÉ LÉGALE — Annexe A15 (international). Année 2026.
// TOUT ce fichier est // APPROX config par nature (moyennes nationales, conventions, calibrages).
// Règles R1/R8 : voir src/data/legalFR2026.ts.

export type CodePays = 'FR' | 'DE' | 'US' | 'UK' | 'ES' | 'IT' | 'PL' | 'MA' | 'CN'
export type CodeDevise = 'EUR' | 'USD' | 'GBP' | 'PLN' | 'MAD' | 'CNY'

export interface ParamsPays {
  nom: string
  ue: boolean
  devise: CodeDevise
  is: { standard: number; reduit?: number; noteReduit?: string }
  chargesPatronalesMoyennes: number
  indiceCoutSalarial: number // FR = 100
  croissanceMarcheAnnuelle: number
  risque: 1 | 2 | 3 | 4 | 5
  tvaStandard: number | null // null = pas de TVA (sales tax US non modélisée)
  retenueSourceDividendesVersFR: number // convention fiscale — APPROX
  // APPROX — taux conventionnels sur intérêts/redevances remontés vers la France ; dans l'UE,
  // la directive intérêts-redevances (sociétés associées) ramène le taux à 0.
  retenueSourceInteretsVersFR: number
  retenueSourceRedevancesVersFR: number
  // APPROX — coût d'implantation d'une filiale (constitution locale, conseils juridiques,
  // enregistrement, traductions) en euros — ordre de grandeur des barèmes de cabinets 2026.
  coutImplantationFiliale: number
}

export const COUNTRIES_2026: Record<CodePays, ParamsPays> = {
  FR: { nom: 'France', ue: true, devise: 'EUR', is: { standard: 0.25, reduit: 0.15, noteReduit: 'PME ≤ 42 500 € (cf. legalFR2026)' }, chargesPatronalesMoyennes: 0.30, indiceCoutSalarial: 100, croissanceMarcheAnnuelle: 0.010, risque: 1, tvaStandard: 0.20, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 4_000 },
  DE: { nom: 'Allemagne', ue: true, devise: 'EUR', is: { standard: 0.30 }, chargesPatronalesMoyennes: 0.21, indiceCoutSalarial: 108, croissanceMarcheAnnuelle: 0.012, risque: 1, tvaStandard: 0.19, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 15_000 },
  US: { nom: 'États-Unis', ue: false, devise: 'USD', is: { standard: 0.25, noteReduit: '21 % fédéral + impôts d’État' }, chargesPatronalesMoyennes: 0.10, indiceCoutSalarial: 135, croissanceMarcheAnnuelle: 0.022, risque: 2, tvaStandard: null, retenueSourceDividendesVersFR: 0.05, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 25_000 },
  UK: { nom: 'Royaume-Uni', ue: false, devise: 'GBP', is: { standard: 0.25 }, chargesPatronalesMoyennes: 0.14, indiceCoutSalarial: 105, croissanceMarcheAnnuelle: 0.014, risque: 1, tvaStandard: 0.20, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 12_000 },
  ES: { nom: 'Espagne', ue: true, devise: 'EUR', is: { standard: 0.25 }, chargesPatronalesMoyennes: 0.30, indiceCoutSalarial: 72, croissanceMarcheAnnuelle: 0.018, risque: 1, tvaStandard: 0.21, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 10_000 },
  IT: { nom: 'Italie', ue: true, devise: 'EUR', is: { standard: 0.28, noteReduit: '24 % IRES + IRAP' }, chargesPatronalesMoyennes: 0.30, indiceCoutSalarial: 78, croissanceMarcheAnnuelle: 0.010, risque: 2, tvaStandard: 0.22, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 12_000 },
  PL: { nom: 'Pologne', ue: true, devise: 'PLN', is: { standard: 0.19, reduit: 0.09, noteReduit: 'petites entreprises' }, chargesPatronalesMoyennes: 0.20, indiceCoutSalarial: 48, croissanceMarcheAnnuelle: 0.030, risque: 2, tvaStandard: 0.23, retenueSourceDividendesVersFR: 0, retenueSourceInteretsVersFR: 0, retenueSourceRedevancesVersFR: 0, coutImplantationFiliale: 8_000 },
  MA: { nom: 'Maroc', ue: false, devise: 'MAD', is: { standard: 0.20, reduit: 0.20, noteReduit: 'barème progressif 20-35 %' }, chargesPatronalesMoyennes: 0.20, indiceCoutSalarial: 28, croissanceMarcheAnnuelle: 0.035, risque: 3, tvaStandard: 0.20, retenueSourceDividendesVersFR: 0.15, retenueSourceInteretsVersFR: 0.10, retenueSourceRedevancesVersFR: 0.10, coutImplantationFiliale: 7_000 },
  CN: { nom: 'Chine', ue: false, devise: 'CNY', is: { standard: 0.25, reduit: 0.15, noteReduit: 'hi-tech' }, chargesPatronalesMoyennes: 0.28, indiceCoutSalarial: 35, croissanceMarcheAnnuelle: 0.038, risque: 4, tvaStandard: 0.13, retenueSourceDividendesVersFR: 0.10, retenueSourceInteretsVersFR: 0.10, retenueSourceRedevancesVersFR: 0.10, coutImplantationFiliale: 30_000 },
}

export const FX_2026 = {
  // Cours de départ EUR/XXX — APPROX paramètres
  coursDepart: { EUR: 1, USD: 1.08, GBP: 0.85, PLN: 4.3, MAD: 10.8, CNY: 7.8 } satisfies Record<CodeDevise, number>,
  volatiliteMensuelle: { EUR: 0, USD: 0.02, GBP: 0.015, PLN: 0.02, MAD: 0.01, CNY: 0.015 } satisfies Record<CodeDevise, number>, // APPROX
  couvertureForward: { coutAnnuelMin: 0.005, coutAnnuelMax: 0.015 },
}

export const INTL_2026 = {
  tvaIntracom: {
    autoliquidationAcquisitions: true, // collectée = déductible si plein droit
    oss: { seuilVentesB2CUE: 10_000 }, // au-delà : TVA du pays de destination via guichet unique
  },
  douane: {
    droitsParFamille: [0, 0.12], // APPROX — par famille de produits
    incoterms: ['EXW', 'FOB', 'CIF', 'DDP'],
  },
  prixTransfert: {
    bornesPleineConcurrence: {
      distribution: [0.02, 0.05],
      services: [0.05, 0.10],
      redevances: [0.01, 0.05], // % du CA — APPROX
    },
    seuilDocumentationCA: 150_000_000,
  },
  pilier2: {
    seuilCAConsolide: 750_000_000,
    teiMinimum: 0.15, // top-up = (15 % − TEI) × profits excédentaires de la juridiction
    // APPROX — exclusion de substance GloBE simplifiée : taux transitoires 2026
    // (9,4 % de la masse salariale + 7,4 % de la VNC des actifs corporels).
    exclusionSubstance: { pctMasseSalariale: 0.094, pctActifsCorporels: 0.074 },
  },
  cbam: {
    produits: ['acier', 'aluminium', 'ciment', 'engrais', 'hydrogene', 'electricite'],
    prixCarbone: [70, 90], // €/tCO₂ — APPROX
    prixCarboneDefaut: 80,
    seuilMinimisTonnesAn: 50, // APPROX Omnibus
    intensiteCarbone: { acier: 1.9, aluminium: 8.0, ciment: 0.7 }, // tCO₂/t — APPROX
    achatCertificatsApartirDe: 2027,
    partCouverteQuotasGratuits: 0, // paramètre de modulation (0 = 100 % payant)
  },
} as const
