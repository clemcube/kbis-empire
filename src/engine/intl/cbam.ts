// Annexe A15 — CBAM (règlement (UE) 2023/956) : mécanisme d'ajustement carbone aux
// frontières sur les imports de produits couverts. Moteur pur (R5/R6) : aucune valeur en
// dur (R1) — secteurs couverts, intensités carbone, prix du carbone, seuil de minimis et
// part de quotas gratuits viennent de INTL_2026.cbam.

import { INTL_2026 } from '../../data/countries2026'

const CBAM = INTL_2026.cbam

/** Secteur couvert par le CBAM (liste des produits de INTL_2026.cbam). */
export function produitCouvertCBAM(produit: string): boolean {
  return (CBAM.produits as readonly string[]).includes(produit)
}

export interface CoutCBAMInput {
  produit: string
  /** Tonnes de produit importées dans l'année. */
  tonnesImportees: number
  /** Intensité carbone (tCO₂/t) — défaut : table INTL_2026.cbam.intensiteCarbone. */
  intensiteCarbone?: number
  /** Prix du carbone (€/tCO₂) — défaut prixCarboneDefaut, clampé aux bornes de la donnée. */
  prixCarbone?: number
  /** Part des émissions couverte par des quotas gratuits (0-1) — défaut : donnée. */
  partCouverteQuotasGratuits?: number
}

export interface CoutCBAMResultat {
  couvert: boolean
  /** Sous le seuil de minimis annuel (comparaison stricte > pour être assujetti). */
  exempteMinimis: boolean
  emissionsTCO2: number
  intensiteAppliquee: number
  prixCarboneApplique: number
  /** 1 − part couverte par les quotas gratuits : la fraction effectivement payante. */
  partPayante: number
  cout: number
}

/**
 * Coût des certificats CBAM d'un import — golden T22 :
 * coût = tonnes × intensité carbone × prix du carbone × (1 − part couverte par les quotas
 * gratuits). Nul si le produit n'est pas couvert ou si l'importateur reste sous le seuil de
 * minimis annuel (au seuil exactement : exonéré, convention alignée sur l'OSS).
 * // APPROX — intensité par défaut de la table de données (valeurs forfaitaires « par
 * défaut » du règlement, pas d'émissions réelles vérifiées) ; produit couvert absent de la
 * table et sans intensité fournie → 0 tant que l'appelant n'en fournit pas une. Le calendrier
 * d'achat des certificats (achatCertificatsApartirDe) relève du lot d'intégration.
 * Voir LIMITES.md.
 */
export function coutCBAM(input: CoutCBAMInput): CoutCBAMResultat {
  const couvert = produitCouvertCBAM(input.produit)
  const tonnes = Math.max(0, input.tonnesImportees)
  const exempteMinimis = tonnes <= CBAM.seuilMinimisTonnesAn
  const intensiteAppliquee =
    input.intensiteCarbone ?? (CBAM.intensiteCarbone as Record<string, number>)[input.produit] ?? 0
  const [prixMin, prixMax] = CBAM.prixCarbone
  const prixCarboneApplique = Math.min(Math.max(input.prixCarbone ?? CBAM.prixCarboneDefaut, prixMin), prixMax)
  const partPayante =
    1 - Math.min(Math.max(input.partCouverteQuotasGratuits ?? CBAM.partCouverteQuotasGratuits, 0), 1)
  const emissionsTCO2 = tonnes * Math.max(0, intensiteAppliquee)
  const cout = couvert && !exempteMinimis ? emissionsTCO2 * prixCarboneApplique * partPayante : 0
  return { couvert, exempteMinimis, emissionsTCO2, intensiteAppliquee, prixCarboneApplique, partPayante, cout }
}
