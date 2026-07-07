// Annexes A11 & A16 — seuils sociaux d'effectif et obligations déclenchées (acte III).
// Fonctions pures (R5/R6), consommables par l'échéancier. Tout paramètre légal vient de
// GROWTH_2026 (R1) ; les valeurs numériques des seuils (11, 20, 50, 250…) sont DÉRIVÉES des
// clés de GROWTH_2026.seuils — jamais écrites en dur dans le moteur.
import { GROWTH_2026 } from '../../data/growth2026'

type ClesSeuils = keyof typeof GROWTH_2026.seuils
/** Clés de seuils d'effectif de GROWTH_2026.seuils (s11, s20, s50, s250, s1000). */
export type CleSeuilEffectif = Extract<ClesSeuils, `s${number}`>

/** Valeur numérique d'un seuil d'effectif, dérivée de sa clé dans GROWTH_2026.seuils (R1). */
export function seuilEffectif(cle: CleSeuilEffectif): number {
  return Number(cle.slice(1))
}

/** Un seuil d'effectif est « atteint » dès que l'effectif l'égale (au moins N salariés). */
export function effectifAtteint(seuil: number, effectif: number): boolean {
  return effectif >= seuil
}

export type ObligationSeuil = {
  seuil: number
  libelle: string
  type: 'COUT_MENSUEL_PCT_MASSE' | 'COUT_ANNUEL_FIXE' | 'COUT_ANNUEL_PCT_MASSE' | 'OBLIGATION_SANS_COUT'
  valeur: number | [number, number]
  ref: string
}

export type RegionTaxeApprentissage = 'DROIT_COMMUN' | 'ALSACE_MOSELLE'

/**
 * Obligations cumulées applicables à un effectif donné. La contribution formation est toujours
 * présente (taux « avant » sous le seuil CSE, taux plein au-delà — les deux depuis
 * GROWTH_2026.seuils.s11) ; les coûts en % de masse sont exprimés en mensuel (collecte DSN).
 */
export function obligationsPourEffectif(
  effectif: number,
  region: RegionTaxeApprentissage = 'DROIT_COMMUN',
): ObligationSeuil[] {
  const { s11, s20, s50 } = GROWTH_2026.seuils
  const S11 = seuilEffectif('s11')
  const S20 = seuilEffectif('s20')
  const S50 = seuilEffectif('s50')
  const S250 = seuilEffectif('s250')
  const obligations: ObligationSeuil[] = []

  if (effectifAtteint(S11, effectif)) {
    obligations.push(
      {
        seuil: S11,
        libelle: 'Mise en place du CSE (comité social et économique)',
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s11.cse',
      },
      {
        seuil: S11,
        libelle: 'Contribution à la formation professionnelle (taux plein)',
        type: 'COUT_MENSUEL_PCT_MASSE',
        valeur: s11.contributionFormation,
        ref: 'GROWTH_2026.seuils.s11.contributionFormation',
      },
    )
  } else {
    obligations.push({
      seuil: 0, // dès le premier salarié — le coût est nul tant que la masse salariale l'est
      libelle: 'Contribution à la formation professionnelle (taux avant seuil CSE)',
      type: 'COUT_MENSUEL_PCT_MASSE',
      valeur: s11.contributionFormationAvant,
      ref: 'GROWTH_2026.seuils.s11.contributionFormationAvant',
    })
  }

  if (effectifAtteint(S20, effectif)) {
    obligations.push(
      {
        seuil: S20,
        libelle:
          "OETH — obligation d'emploi de travailleurs handicapés (contribution si quota non atteint, voir calculContributionOETH)",
        type: 'OBLIGATION_SANS_COUT',
        valeur: s20.oeth.tauxObligation,
        ref: 'GROWTH_2026.seuils.s20.oeth',
      },
      {
        seuil: S20,
        libelle: 'Fin de la déduction forfaitaire patronale sur les heures supplémentaires',
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s20.finDeductionHeuresSupp',
      },
    )
  }

  if (effectifAtteint(S50, effectif)) {
    obligations.push(
      {
        seuil: S50,
        libelle: 'Participation aux résultats obligatoire (réserve spéciale de participation)',
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s50.participationObligatoire',
      },
      {
        seuil: S50,
        libelle: 'Règlement intérieur obligatoire',
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s50.reglementInterieur',
      },
      {
        seuil: S50,
        libelle:
          'Index égalité professionnelle (pénalité jusqu\'au plafond en % de masse si score insuffisant, voir penaliteIndexEgalite)',
        type: 'OBLIGATION_SANS_COUT',
        valeur: s50.indexEgalite.penaliteMaxPctMasseSalariale,
        ref: 'GROWTH_2026.seuils.s50.indexEgalite',
      },
      {
        seuil: S50,
        libelle: 'BDESE (base de données économiques, sociales et environnementales)',
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s50.bdese',
      },
    )
  }

  if (effectifAtteint(S250, effectif)) {
    const alsaceMoselle = region === 'ALSACE_MOSELLE'
    obligations.push(
      {
        seuil: S250,
        libelle: alsaceMoselle
          ? "Taxe d'apprentissage (taux Alsace-Moselle)"
          : "Taxe d'apprentissage",
        type: 'COUT_MENSUEL_PCT_MASSE',
        valeur: alsaceMoselle
          ? GROWTH_2026.grandeEntreprise.taxeApprentissageAlsaceMoselle
          : GROWTH_2026.grandeEntreprise.taxeApprentissage,
        ref: alsaceMoselle
          ? 'GROWTH_2026.grandeEntreprise.taxeApprentissageAlsaceMoselle'
          : 'GROWTH_2026.grandeEntreprise.taxeApprentissage',
      },
      {
        seuil: S250,
        libelle: "Aide à l'embauche d'apprentis réduite (perte de l'aide pleine < 250 salariés)",
        type: 'OBLIGATION_SANS_COUT',
        valeur: 0,
        ref: 'GROWTH_2026.seuils.s250.aideApprentiReduite',
      },
    )
  }

  return obligations
}

/**
 * Contribution annuelle OETH si le quota d'emploi n'est pas atteint.
 * Le nombre de bénéficiaires requis est arrondi à l'entier inférieur (règle légale).
 */
export function calculContributionOETH(input: {
  effectif: number
  beneficiairesEmployes: number
  smicHoraire: number
}): number {
  const { oeth } = GROWTH_2026.seuils.s20
  if (!effectifAtteint(seuilEffectif('s20'), input.effectif)) return 0
  const requis = Math.floor(oeth.tauxObligation * input.effectif)
  const manquants = Math.max(0, requis - input.beneficiairesEmployes)
  if (manquants === 0) return 0
  // APPROX — barème AGEFIPH réel : 400/500/600 SMIC horaires par bénéficiaire manquant selon
  // trois tranches d'effectif (20-249 / 250-749 / ≥ 750). La donnée ne portant que la fourchette,
  // le moteur applique la borne basse sous le seuil s250 et la borne haute au-delà.
  const [coefBas, coefHaut] = oeth.contributionParBeneficiaireManquantSmicH
  const coef = effectifAtteint(seuilEffectif('s250'), input.effectif) ? coefHaut : coefBas
  return manquants * coef * input.smicHoraire
}

/** Pénalité annuelle « index égalité professionnelle » si le score publié est sous le minimum. */
export function penaliteIndexEgalite(input: {
  score: number
  masseSalarialeAnnuelle: number
}): number {
  const { indexEgalite } = GROWTH_2026.seuils.s50
  if (input.score >= indexEgalite.scoreMin) return 0
  // APPROX — en droit, la pénalité (jusqu'au plafond) n'est prononcée qu'après mise en demeure
  // et délai de mise en conformité (3 ans) ; le jeu applique le taux maximal dès que le score
  // passe sous le minimum.
  return indexEgalite.penaliteMaxPctMasseSalariale * input.masseSalarialeAnnuelle
}

/**
 * Commissaire aux comptes obligatoire si au moins `criteresRequis` des 3 critères sont atteints.
 * APPROX — « dépassement » des seuils apprécié en « atteint » (≥), et honoraires estimés par
 * interpolation linéaire dans la fourchette : milieu de fourchette quand bilan et CA égalent
 * exactement les seuils, borne haute à partir du double des seuils.
 */
export function cacObligatoire(input: {
  totalBilan: number
  ca: number
  effectif: number
}): { obligatoire: boolean; honorairesEstimes: number } {
  const { criteres, criteresRequis, honorairesAnnuels } = GROWTH_2026.seuils.cac
  const atteints = [
    input.totalBilan >= criteres.totalBilan,
    input.ca >= criteres.ca,
    input.effectif >= criteres.salaries,
  ].filter(Boolean).length
  if (atteints < criteresRequis) return { obligatoire: false, honorairesEstimes: 0 }
  const [honorairesMin, honorairesMax] = honorairesAnnuels
  const tailleRelative = (input.totalBilan / criteres.totalBilan + input.ca / criteres.ca) / 2
  const t = Math.min(1, Math.max(0, tailleRelative / 2))
  return { obligatoire: true, honorairesEstimes: honorairesMin + (honorairesMax - honorairesMin) * t }
}

// APPROX — plafond du taux de versement mobilité calé sur le plafond francilien 2026 (3,2 %) ;
// GROWTH_2026.seuils.s11.versementMobilite ne porte que 'PARAM_COMMUNE' (taux = paramètre de
// partie), la borne vit donc ici, isolée et documentée (LIMITES.md).
const VERSEMENT_MOBILITE_TAUX_MAX = 0.032

/** Versement mobilité mensuel : taux de la commune (paramètre de partie) borné à [0 ; plafond]. */
export function versementMobilite(input: {
  masseSalarialeMensuelle: number
  tauxCommune: number
}): number {
  const taux = Math.min(VERSEMENT_MOBILITE_TAUX_MAX, Math.max(0, input.tauxCommune))
  return input.masseSalarialeMensuelle * taux
}
