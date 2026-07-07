// Annexe A6 — coût employeur : réduction générale réformée 2026, apprenti, CDD, HS, intérim.
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export function tauxPatronal(brutMensuel: number): number {
  const { patronalCurve, patronalTauxMaxAuDela, smic } = LEGAL_FR_2026.salaries
  const ratio = brutMensuel / smic.mensuelBrut
  const premier = patronalCurve[0]
  const dernier = patronalCurve[patronalCurve.length - 1]
  if (premier === undefined || dernier === undefined) return patronalTauxMaxAuDela
  if (ratio <= premier.ratioSmic) return premier.taux
  if (ratio >= dernier.ratioSmic) return patronalTauxMaxAuDela
  for (let i = 1; i < patronalCurve.length; i++) {
    const point = patronalCurve[i]
    const precedent = patronalCurve[i - 1]
    if (point === undefined || precedent === undefined) continue
    if (ratio <= point.ratioSmic) {
      const progression = (ratio - precedent.ratioSmic) / (point.ratioSmic - precedent.ratioSmic)
      return precedent.taux + progression * (point.taux - precedent.taux)
    }
  }
  return patronalTauxMaxAuDela
}

export function coutEmployeur(input: { brutMensuel: number; effectif: number }): {
  brut: number
  chargesPatronales: number
  chargesSalariales: number
  net: number
  coutTotal: number
  tauxPatronal: number
} {
  const brut = input.brutMensuel
  const chargesSalariales = brut * LEGAL_FR_2026.salaries.chargesSalariales
  const net = brut - chargesSalariales
  const taux = tauxPatronal(brut)
  const chargesPatronales = brut * taux
  return {
    brut,
    chargesPatronales,
    chargesSalariales,
    net,
    coutTotal: brut + chargesPatronales,
    tauxPatronal: taux,
  }
}

export function coutApprenti(input: { anneeContrat: 1 | 2 | 3; effectif: number }): {
  remunerationBrute: number
  chargesSalariales: number
  aideMensuelle: number
  coutMensuelNet: number
} {
  const { apprenti, smic, chargesSalariales: tauxSalarial } = LEGAL_FR_2026.salaries
  const remunerationBrute = apprenti.remuPctSmicParAnnee[input.anneeContrat] * smic.mensuelBrut
  const plafondExo = apprenti.exoCotisSalarialesPlafondPctSmic * smic.mensuelBrut
  const chargesSalariales = Math.max(0, remunerationBrute - plafondExo) * tauxSalarial
  const aideMensuelle =
    input.effectif < apprenti.aideEffectifMax && input.anneeContrat === 1
      ? apprenti.aideEmbauche / 12
      : 0
  const coutMensuelNet =
    remunerationBrute + remunerationBrute * tauxPatronal(remunerationBrute) - aideMensuelle
  return { remunerationBrute, chargesSalariales, aideMensuelle, coutMensuelNet }
}

export function primeFinCDD(totalBrutsVerses: number): number {
  return totalBrutsVerses * LEGAL_FR_2026.salaries.cdd.primePrecarite
}

export function deductionHeuresSupp(input: { heures: number; effectif: number }): number {
  const { heuresSupp } = LEGAL_FR_2026.salaries
  if (input.effectif >= heuresSupp.effectifMax) return 0
  return input.heures * heuresSupp.deductionPatronaleParHeure
}

export function coutInterim(brutEquivalent: number, coef?: number): number {
  return brutEquivalent * (coef ?? LEGAL_FR_2026.salaries.interim.coefDefaut)
}

export function contributionRuptureConventionnelle(indemnite: number): number {
  return indemnite * LEGAL_FR_2026.salaries.ruptureConventionnelle.contributionPatronaleSurIndemnite
}
