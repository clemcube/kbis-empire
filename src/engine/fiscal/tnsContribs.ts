// Annexe A5 — cotisations TNS avec la réforme d'assiette 2026 (abattement 26 % borné).
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export interface DetailCotisationsTNS {
  maladie: number
  retraiteBase: number
  retraiteComplementaire: number
  invaliditeDeces: number
  allocationsFamiliales: number
  csgCrds: number
  cfp: number
}

export function cotisationsTNS(input: { revenuNet: number; facteurAcre?: number }): {
  total: number
  assiette: number
  detail: DetailCotisationsTNS
  minimaleAppliquee: boolean
} {
  const { tns } = LEGAL_FR_2026
  const passAnnuel = LEGAL_FR_2026.salaries.pass.annuel
  const { revenuNet } = input
  const facteurAcre = input.facteurAcre ?? 0
  const partDue = 1 - facteurAcre

  const abattement = Math.max(
    revenuNet * tns.abattementAssiette,
    tns.abattementPlancherPctPASS * passAnnuel,
  )
  const assiette = Math.max(0, revenuNet - abattement)

  const maladie = assiette * tns.taux.maladieEtIndemnites * partDue

  const retraiteBase =
    (Math.min(assiette, passAnnuel) * tns.taux.retraiteBaseJusquaPASS +
      Math.max(0, assiette - passAnnuel) * tns.taux.retraiteBaseAuDela) *
    partDue

  const retraiteComplementaire =
    Math.min(assiette, tns.taux.retraiteComplementairePlafondPASS * passAnnuel) *
    tns.taux.retraiteComplementaire

  const invaliditeDeces = assiette * tns.taux.invaliditeDeces * partDue

  const afSeuilBas = tns.taux.afSeuilBasPASS * passAnnuel
  const afSeuilHaut = tns.taux.afSeuilHautPASS * passAnnuel
  let tauxAF: number
  if (assiette < afSeuilBas) {
    tauxAF = 0
  } else if (assiette > afSeuilHaut) {
    tauxAF = tns.taux.allocationsFamilialesTauxPlein
  } else {
    tauxAF =
      (tns.taux.allocationsFamilialesTauxPlein * (assiette - afSeuilBas)) /
      (afSeuilHaut - afSeuilBas)
  }
  const allocationsFamiliales = assiette * tauxAF * partDue

  const csgCrds =
    tns.taux.csgCrds *
    (revenuNet + maladie + retraiteBase + retraiteComplementaire + invaliditeDeces + allocationsFamiliales)

  const cfp = tns.taux.cfpForfaitPctPASS * passAnnuel

  let total =
    maladie +
    retraiteBase +
    retraiteComplementaire +
    invaliditeDeces +
    allocationsFamiliales +
    csgCrds +
    cfp
  let minimaleAppliquee = false
  if (revenuNet >= 0 && total < tns.cotisationsMinimalesAnnuelles && facteurAcre === 0) {
    total = tns.cotisationsMinimalesAnnuelles
    minimaleAppliquee = true
  }

  return {
    total,
    assiette,
    detail: {
      maladie,
      retraiteBase,
      retraiteComplementaire,
      invaliditeDeces,
      allocationsFamiliales,
      csgCrds,
      cfp,
    },
    minimaleAppliquee,
  }
}

export function tauxEffectifTNS(revenuNet: number): number {
  if (revenuNet <= 0) return 0
  return cotisationsTNS({ revenuNet }).total / revenuNet
}
