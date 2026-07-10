// SOURCE UNIQUE DE VÉRITÉ LÉGALE — Annexes A1-A10 (micro-entreprise → PME, France, année 2026).
// Références : LF 2026 (loi n° 2026-103 du 19/02/2026), LFSS 2026, arrêtés de décembre 2025.
// Règle R1 : aucun taux, seuil ou montant légal ne doit exister ailleurs que dans src/data/.
// Règle R8 : toute valeur calibrée/incertaine est marquée // APPROX et documentée dans LIMITES.md.

export type MicroCategorie = 'VENTES' | 'SERVICES_BIC' | 'BNC_SSI' | 'BNC_CIPAV' | 'MEUBLE_TOURISME_NC'
export type PeriodiciteDeclarationMicro = 'MENSUELLE' | 'TRIMESTRIELLE'
export type ProfilConsulaire = 'COMMERCANT' | 'ARTISAN' | 'LIBERAL'
export type CategorieFranchiseTVA = 'VENTES' | 'SERVICES'
export type TauxTVA = 'NORMAL' | 'INTERMEDIAIRE' | 'REDUIT' | 'PARTICULIER'
export type StatutJuridique = 'MICRO' | 'EI_REEL' | 'EURL' | 'SASU' | 'SARL' | 'SAS'

export const LEGAL_FR_2026 = {
  // ————————————————————————————————— A1. Micro-entreprise —————————————————————————————————
  micro: {
    plafondsCA: {
      VENTES: 203_100,
      SERVICES_BIC: 83_600,
      BNC_SSI: 83_600,
      BNC_CIPAV: 83_600,
      MEUBLE_TOURISME_NC: 15_000,
    } satisfies Record<MicroCategorie, number>,
    abattementIR: {
      VENTES: 0.71,
      SERVICES_BIC: 0.50,
      BNC_SSI: 0.34,
      BNC_CIPAV: 0.34,
      MEUBLE_TOURISME_NC: 0.30, // APPROX — hors annexe A1, valeur LF 2024 reconduite (meublé non classé)
    } satisfies Record<MicroCategorie, number>,
    abattementMinimum: 305,
    cotisations: {
      VENTES: 0.123,
      SERVICES_BIC: 0.212,
      BNC_SSI: 0.256, // relevé au 01/01/2026, plus de hausse programmée
      BNC_CIPAV: 0.232,
      MEUBLE_TOURISME_NC: 0.212, // APPROX — aligné SERVICES_BIC
    } satisfies Record<MicroCategorie, number>,
    // ACRE = −50 % pendant 4 trimestres (taux officiels arrondis, pas un simple ÷2)
    cotisationsAcre: {
      VENTES: 0.062,
      SERVICES_BIC: 0.106,
      BNC_SSI: 0.128,
      BNC_CIPAV: 0.116, // APPROX — moitié arrondie du taux Cipav
      MEUBLE_TOURISME_NC: 0.106, // APPROX — aligné SERVICES_BIC
    } satisfies Record<MicroCategorie, number>,
    acreDureeTrimestres: 4,
    cfp: {
      COMMERCANT: 0.001,
      ARTISAN: 0.003,
      LIBERAL: 0.002,
    } satisfies Record<ProfilConsulaire, number>, // fourchette officielle 0,1-0,3 % — APPROX par profil
    taxesConsulaires: {
      COMMERCANT: 0.00015, // CCI ventes — APPROX (fourchette 0,015-0,48 %)
      ARTISAN_VENTES: 0.0022, // APPROX
      ARTISAN_SERVICES: 0.0048, // APPROX
      LIBERAL: 0,
    },
    versementLiberatoire: {
      taux: {
        VENTES: 0.01,
        SERVICES_BIC: 0.017,
        BNC_SSI: 0.022,
        BNC_CIPAV: 0.022,
        MEUBLE_TOURISME_NC: 0.017, // APPROX — aligné SERVICES_BIC
      } satisfies Record<MicroCategorie, number>,
      seuilRFRParPart: 28_800, // APPROX — RFR N-2 par part
    },
    penaliteDeclarationManquantePctPMSS: 0.015, // 1,5 % du PMSS ≈ 60 € (art. R613-9 CSS, par déclaration non souscrite)
    compteDedieSeuilCA: 10_000, // compte dédié si CA > 10 k€ deux années de suite
    compteDedieAnneesConsecutives: 2,
    // Sortie du régime micro après deux années civiles CONSÉCUTIVES de dépassement du plafond.
    sortieRegimeApresAnneesDepassement: 2,
    // Déclaration de CA URSSAF (art. R613-7/R613-8 CSS) : au plus tard le DERNIER JOUR du mois
    // suivant la période (mensuel), ou du mois suivant le trimestre civil (échéances fixes
    // 31/01, 30/04, 31/07, 31/10). Convention de jeu 30 j/mois : « dernier jour » = jour 30.
    declarationCA: {
      jourLimiteMensuelle: 30,
      jourLimiteTrimestrielle: 30,
      premiereDeclarationJoursMin: 90, // délai minimal légal entre début d'activité et 1re échéance
    },
    // Radiation d'office du régime : 24 mois civils consécutifs de CA nul (soit 8 trimestres
    // consécutifs en périodicité trimestrielle — même fenêtre, le moteur compte en mois).
    sortieRegimeApresMoisCANulConsecutifs: 24,
    // Taxation d'office (art. R613-10 CSS) — ARBITRAGE fiscal-fr : la VRAIE base légale est la
    // fraction (1/12 mensuel, 1/4 trimestriel) des seuils MAJORÉS de franchise TVA de
    // l'art. 293 B CGI — à lire dans tva.franchise[categorie].majore (référence, ZÉRO
    // duplication) — et NON le « plafond micro proratisé » esquissé dans GUICHET-REEL.md §4.3
    // (le rapport fiscal vérifié prime sur la spec).
    taxationOffice: {
      baseRef: 'FRANCHISE_TVA_MAJOREE',
      fraction: { MENSUELLE: 1 / 12, TRIMESTRIELLE: 1 / 4 } satisfies Record<PeriodiciteDeclarationMicro, number>,
      // Majoration de la base : +5 % (mensuel) / +15 % (trimestriel) PAR déclaration manquante
      // de l'année civile — le CUMUL par manquement est une lecture probable de R613-10.
      majorationParDeclarationManquante: { MENSUELLE: 0.05, TRIMESTRIELLE: 0.15 } satisfies Record<PeriodiciteDeclarationMicro, number>, // APPROX
      notificationDelaiMois: 1, // notification dans le mois suivant la date limite
      regularisationDelaiMois: 3, // APPROX — fenêtre de régularisation en déclarant le CA réel
    },
  },

  // ————————————————————————————————— A2. TVA —————————————————————————————————
  tva: {
    taux: {
      NORMAL: 0.20,
      INTERMEDIAIRE: 0.10, // restauration, travaux logement > 2 ans
      REDUIT: 0.055, // alimentaire, rénovation énergétique
      PARTICULIER: 0.021,
    } satisfies Record<TauxTVA, number>,
    // Franchise en base INCHANGÉE — le seuil unique 25 000 € a été abrogé fin 2025 (rejeté au PLF 2026)
    franchise: {
      VENTES: { base: 85_000, majore: 93_500 },
      SERVICES: { base: 37_500, majore: 41_250 },
    } satisfies Record<CategorieFranchiseTVA, { base: number; majore: number }>,
    mentionFranchise: 'TVA non applicable, art. 293 B du CGI',
    reelSimplifie: {
      plafondCA: { VENTES: 840_000, SERVICES: 254_000 } satisfies Record<CategorieFranchiseTVA, number>,
      plafondTVAN1: 15_000,
      acomptes: [
        { mois: 7, part: 0.55 },
        { mois: 12, part: 0.40 },
      ],
      dispenseAcomptesSeuilTVAN1: 1_000, // TVA N-1 < 1 000 € → dispense d'acomptes (tout au solde CA12)
      moisDeclarationAnnuelle: 5, // CA12 en mai pour une clôture 31/12
      ca12: {
        clotureDecembre: '2E_JOUR_OUVRE_APRES_01_05',
        jourLimite: 5, // 2e jour ouvré après le 1er mai = 5 mai en 2026 (millésime calendaire)
        autresCloturesMois: 3, // clôture décalée : dans les 3 mois de la clôture
      },
      suppressionRegime: '2027-01-01', // art. 38 LF 2025 — le régime simplifié TVA disparaît au 01/01/2027
    },
    reelNormal: {
      seuilPeriodiciteTrimestrielle: 4_000, // TVA N-1 < 4 k€ → CA3 trimestrielle
      jourEcheanceMin: 15,
      jourEcheanceMax: 24,
      jourEcheanceDefaut: 20, // APPROX — dépend du régime/localisation
    },
    facturationElectronique: {
      receptionTous: '2026-09-01',
      emissionGrandesEtETI: '2026-09-01',
      emissionPMEMicro: '2027-09-01',
      amendeParFacture: 50,
      plafondAmendeAnnuel: 15_000,
    },
  },

  // ————————————————————————————————— A3. IS / IR / dividendes / impôts locaux —————————————————————————————————
  is: {
    tauxReduit: 0.15,
    plafondTauxReduit: 42_500,
    tauxNormal: 0.25,
    conditionsTauxReduit: {
      caMax: 10_000_000,
      capitalEntierementLibere: true,
      detentionPersonnesPhysiquesMin: 0.75,
    },
    acomptes: { dates: ['03-15', '06-15', '09-15', '12-15'], dispenseSeuilISN1: 3_000 },
    solde: { moisApresCloture: 4, jour: 15 },
    // Liasse fiscale n° 2065 : clôture 31/12 → 2e jour ouvré après le 1er mai + 15 jours
    // calendaires de tolérance télédéclaration (⇒ 20 mai 2026 en EDI) ; autre clôture → 3 mois.
    liasse: {
      clotureDecembre: '2E_JOUR_OUVRE_APRES_01_05',
      autresCloturesMois: 3,
      toleranceTeledeclarationJours: 15,
    },
  },
  ir: {
    // Barème 2026 (revenus 2025, indexation +0,9 %) — seuils ≈ APPROX
    bareme: [
      { jusqua: 11_600, taux: 0 },
      { jusqua: 29_580, taux: 0.11 },
      { jusqua: 84_580, taux: 0.30 },
      { jusqua: 181_920, taux: 0.41 },
      { jusqua: Number.POSITIVE_INFINITY, taux: 0.45 },
    ],
    decote: { forfaitSeul: 889, forfaitCouple: 1_470, taux: 0.4525 }, // APPROX — paramètres 2025 reconduits
  },
  dividendes: {
    pfu: { total: 0.30, ir: 0.128, prelevementsSociaux: 0.172 },
    optionBareme: { abattement: 0.40 }, // option révocable (LF 2026) ; CSG déductible non modélisée (LIMITES.md)
    gerantMajoritaire: { seuilFractionTNS: 0.10 }, // fraction > 10 % (capital + primes + CCA moyen) → cotisations TNS
  },
  cfe: {
    exonereeAnneeCreation: true,
    reductionPremiereAnneeImposition: 0.5,
    baseMinimaleMin: 250, // APPROX — plancher du barème base minimum 2026 (art. 1647 D, version 07/2026)
    baseMinimaleMax: 7_769, // APPROX — plafond du barème (source secondaire divergente : 7 669)
    exonerationSeuilCA: 5_000,
    echeance: '12-15',
    acompte: { echeance: '06-15', part: 0.5, seuilCFEN1: 3_000 }, // APPROX — acompte 50 % au 15/06 si CFE N-1 ≥ 3 000 € (probable)
  },
  cvae: { seuilCA: 500_000, taux2026: 0.0019, taux2027: 0.0009, anneeSuppression: 2028 },
  taxePetitsColis: { montantParArticle: 2, valeurMax: 150 }, // import < 150 € hors-UE (LF 2026)

  // ————————————————————————————————— A4. Statuts & immatriculation —————————————————————————————————
  statuts: {
    MICRO: { socialDirigeant: 'TNS_MICRO', fiscalDefaut: 'IR_MICRO', optionFiscale: 'VERSEMENT_LIBERATOIRE', capitalMin: 0, liberationMinPct: 0, dividendesVsCotisations: null, areZeroRemu: 'PARTIEL' },
    EI_REEL: { socialDirigeant: 'TNS', fiscalDefaut: 'IR', optionFiscale: 'IS', capitalMin: 0, liberationMinPct: 0, dividendesVsCotisations: null, areZeroRemu: 'PARTIEL' },
    EURL: { socialDirigeant: 'TNS', fiscalDefaut: 'IR', optionFiscale: 'IS', capitalMin: 1, liberationMinPct: 0.20, dividendesVsCotisations: 'FRACTION_SUP_10PCT_TNS', areZeroRemu: 'PARTIEL' },
    SASU: { socialDirigeant: 'ASSIMILE_SALARIE', fiscalDefaut: 'IS', optionFiscale: 'IR_5_ANS', capitalMin: 1, liberationMinPct: 0.50, dividendesVsCotisations: 'PFU_SEUL', areZeroRemu: 'MAINTIEN_INTEGRAL' },
    SARL: { socialDirigeant: 'GERANT_MAJ_TNS_MIN_ASSIMILE', fiscalDefaut: 'IS', optionFiscale: 'IR_5_ANS', capitalMin: 1, liberationMinPct: 0.20, dividendesVsCotisations: 'FRACTION_SUP_10PCT_TNS_SI_MAJ', areZeroRemu: 'SELON_GERANCE' },
    SAS: { socialDirigeant: 'ASSIMILE_SALARIE', fiscalDefaut: 'IS', optionFiscale: 'IR_5_ANS', capitalMin: 1, liberationMinPct: 0.50, dividendesVsCotisations: 'PFU_SEUL', areZeroRemu: 'MAINTIEN_INTEGRAL' },
  } satisfies Record<StatutJuridique, unknown>,
  immatriculation: {
    micro: { cout: 0, delaiSemaines: [1, 2] },
    societe: {
      annonceLegale: [123, 200],
      greffe: [40, 70],
      beneficiairesEffectifs: 20,
      statuts: { soiMeme: 0, legaltech: [200, 600], avocat: [1_500, 2_500] },
      delaiSemaines: [2, 4],
    },
    eiVersSocieteNeutraliteFiscale: true, // LF 2026 — neutralité fiscale des apports EI → société
  },
  obligations: {
    mutuelleEmployeurMensuelle: [25, 60], // part employeur dès 1 salarié
    medecineTravailParSalarieAn: 100,
    rcProDecennaleBatimentAn: [1_500, 3_000],
  },

  // ————————————————————————————————— A5. TNS (réforme d'assiette 2026) & assimilé salarié —————————————————————————————————
  tns: {
    // Réforme 01/01/2026 : assiette = revenu − abattement 26 %, abattement borné.
    abattementAssiette: 0.26,
    abattementPlancherPctPASS: 0.0176, // APPROX — plancher de l'abattement
    // Taux calibrés APPROX (total ≈ 41-45 % du revenu net selon niveau — voir LIMITES.md) :
    taux: {
      maladieEtIndemnites: 0.130, // APPROX calibré
      retraiteBaseJusquaPASS: 0.1787,
      retraiteBaseAuDela: 0.0072,
      retraiteComplementaire: 0.091, // APPROX — jusqu'à 4 PASS
      retraiteComplementairePlafondPASS: 4,
      invaliditeDeces: 0.013,
      allocationsFamilialesTauxPlein: 0.031, // 0 sous 1,1 PASS, progressif jusqu'à 1,4 PASS
      afSeuilBasPASS: 1.1,
      afSeuilHautPASS: 1.4,
      csgCrds: 0.097, // assiette : revenu + cotisations sociales obligatoires (hors CSG)
      cfpForfaitPctPASS: 0.0025,
    },
    cotisationsMinimalesAnnuelles: 1_200, // APPROX — même à revenu nul (hors ACRE)
    acreSocietes: { seuilExoTotalePctPASS: 0.75, seuilExoNullePctPASS: 1.0, dureeMois: 12 },
  },
  assimileSalarie: {
    chargesSurNet: [0.75, 0.82], // ≈ 45 % du coût total — APPROX fourchette
    chargesSurNetDefaut: 0.78, // APPROX calibré
    cotiseChomage: false, // pas d'assurance chômage ; 0 rému = 0 cotisation (stratégie ARE)
  },

  // ————————————————————————————————— A6. Salariés —————————————————————————————————
  salaries: {
    smic: { horaire: 12.02, mensuelBrut: 1_823.03, mensuelNetOfficiel: 1_443.11 }, // 01/01/2026, +1,18 %
    pass: { annuel: 48_060, mensuel: 4_005 },
    heuresMensuellesLegales: 151.67,
    chargesSalariales: 0.22, // APPROX flat
    // Réduction générale réformée 01/01/2026 (fusion, fin des taux réduits maladie/AF) —
    // courbe patronale calibrée APPROX, interpolation linéaire entre points (ratio = brut/SMIC) :
    patronalCurve: [
      { ratioSmic: 1.0, taux: 0.105 },
      { ratioSmic: 1.1, taux: 0.16 },
      { ratioSmic: 1.2, taux: 0.22 },
      { ratioSmic: 1.3, taux: 0.275 },
      { ratioSmic: 1.45, taux: 0.35 },
      { ratioSmic: 1.6, taux: 0.42 },
    ],
    patronalTauxMaxAuDela: 0.42, // APPROX — plateau ≥ 1,6 SMIC (fourchette 40-43 %)
    apprenti: {
      aideEmbauche: 5_000, // < 250 salariés, 1re année, contrats jusqu'à fin 2026 (paramètre)
      aideEffectifMax: 250,
      aideContratsJusqua: '2026-12-31',
      remuPctSmicParAnnee: { 1: 0.43, 2: 0.53, 3: 0.67 }, // APPROX — grille simplifiée sans l'âge (bornes légales 27-100 %)
      remuPctSmicMin: 0.27,
      remuPctSmicMax: 1.0,
      exoCotisSalarialesPlafondPctSmic: 0.5, // LFSS 2026
    },
    heuresSupp: { deductionPatronaleParHeure: 1.5, effectifMax: 20, majorationDefaut: 0.25 },
    gratificationStageMensuelle: 660, // APPROX — 4,35 €/h × 151,67 h (minimum légal 2026)
    cdd: { primePrecarite: 0.10 },
    interim: { coefMin: 1.8, coefMax: 2.2, coefDefaut: 2.0 }, // APPROX défaut
    ruptureConventionnelle: { contributionPatronaleSurIndemnite: 0.40 },
    // DSN — déclaration sociale nominative (art. R133-14 CSS) : exigible le 5 du mois M+1
    // (employeurs ≥ 50 salariés à paie non décalée), le 15 pour tous les autres.
    dsn: {
      jourEcheance: { grandsEmployeurs: 5, autres: 15 },
      seuilEffectifGrandEmployeur: 50,
      penaliteParSalariePctPMSS: 0.015, // défaut de production : 1,5 % PMSS / salarié / mois ou fraction
      // Plafond légal 150 % PMSS par entreprise, CONDITIONNÉ (retard ≤ 5 jours, une fois par
      // année civile) — appliqué sans condition à la maille mensuelle du jeu.
      plafondPenaliteMensuelPctPMSS: 1.5, // APPROX
      omissionSalariePctPMSS: 0.015, // omission d'un salarié : 1,5 % PMSS
      inexactitudeRemunerationPctPMSS: 0.01, // inexactitude de rémunération : 1 % PMSS
      droitALErreurRegularisationJours: 30, // APPROX — annulation si régularisation sous 30 j (lecture probable)
    },
  },

  // ————————————————————————————————— A7. Chômage & aides créateur —————————————————————————————————
  aidesCreateur: {
    are: { maintienIntegralSiZeroRemu: true, abattementCumulPartiel: 0.70 }, // APPROX règle simplifiée des 70 %
    arce: { tauxDuReliquat: 0.60, nombreVersements: 2, acreRequise: true },
    pretHonneur: { min: 1_000, max: 90_000, taux: 0, montantMoyen: 9_500 },
    pretBancaire: { tauxMin: 0.035, tauxMax: 0.045, apportMinPct: 0.20, apportMaxPct: 0.30, garantieBpifrancePct: [0.5, 0.7] },
    cir: { taux: 0.30, tauxAuDela: 0.05, seuilDepenses: 100_000_000 },
    cii: { taux: 0.20, plafondDepenses: 400_000 },
    c3iv: { finProrogation: '2028-12-31', secteurs: ['batteries', 'eolien', 'photovoltaique', 'pompes_a_chaleur'] },
    qpv: { creations: ['2026-01-01', '2030-12-31'], exoIS: { pleine: { pct: 1, annees: 5 }, degressiveAnnees: 3, caMax: 10_000_000 } },
    zfrr: { prolonge: true },
    zfuTe: { supprimees: true },
    france2030: { subventionMin: 50_000, subventionMax: 2_000_000 }, // APPROX — événement
    sneeEtudiant: true,
  },

  // ————————————————————————————————— A8. Encaissements / BFR / impayés —————————————————————————————————
  encaissements: {
    delaiB2BDefautJours: 30,
    delaiMaxFactureJours: 60,
    delaiMaxFinDeMoisJours: 45,
    indemniteForfaitaireParFacture: 40,
    tauxBCE: 0.0215, // APPROX — paramètre semestriel
    majorationPenalites: 0.10, // BCE + 10 points
    coutInjonction: 38, // ≈ 35-40 €
    relance: { relanceJours: 15, miseEnDemeureJours: 30, injonctionJours: 60 }, // APPROX pratique
    affacturage: { tauxMin: 0.01, tauxMax: 0.03 },
    acompteBatimentPct: 0.30,
    b2cComptant: true,
  },

  // ————————————————————————————————— Échéances sociales —————————————————————————————————
  echeancesSociales: { jourUrssaf: 5 }, // APPROX — 5 ou 15 selon effectif et périodicité de paie

  // ————————————————————————————————— A9. Contrôles & sanctions —————————————————————————————————
  controles: {
    interetRetardMensuel: 0.002, // 0,20 %/mois (art. 1727 CGI)
    majorations: { retard: 0.10, manquementDelibere: 0.40, manoeuvresFrauduleuses: 0.80 },
    majorationRetardDeclaratif: 0.10, // retard TVA/IS — art. 1728 1° (sans mise en demeure, ou dépôt sous 30 j de la MED)
    majorationApresMiseEnDemeure30j: 0.40, // art. 1728 2° — dépôt > 30 j après mise en demeure (DISTINCT du 40 % « manquement délibéré » de l'art. 1729)
    scoreLegaliteInitial: 100,
    travailDissimule: { penal: true, interdictionDeGerer: true },
  },

  // ————————————————————————————————— A10. Procédures collectives —————————————————————————————————
  procedures: {
    declarationCessationJoursMax: 45,
    observationRJMois: [6, 18],
    planRJAnneesMax: 10,
    repriseALaBarreActeMin: 4, // acte IV+
  },
} as const

export type LegalFR2026 = typeof LEGAL_FR_2026
