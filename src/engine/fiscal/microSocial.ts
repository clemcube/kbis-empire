// A1 — Micro-entreprise : régime micro-social simplifié (fonctions pures, R5).
import type { MicroCategorie, ProfilConsulaire, Euros } from '../types'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const { micro } = LEGAL_FR_2026

export interface MicroSocialInput {
  categorie: MicroCategorie
  ca: Euros
  acre?: boolean
  profilConsulaire?: ProfilConsulaire
  versementLiberatoire?: boolean
}

export interface MicroSocialResultat {
  cotisations: Euros
  cfp: Euros
  taxesConsulaires: Euros
  versementLiberatoire: Euros
  totalPrelevements: Euros
  revenuImposable: Euros
  depassementPlafond: boolean
}

const PROFIL_PAR_CATEGORIE: Record<MicroCategorie, ProfilConsulaire> = {
  VENTES: 'COMMERCANT',
  MEUBLE_TOURISME_NC: 'COMMERCANT',
  SERVICES_BIC: 'ARTISAN',
  BNC_SSI: 'LIBERAL',
  BNC_CIPAV: 'LIBERAL',
}

function calcTaxesConsulaires(profil: ProfilConsulaire, categorie: MicroCategorie, ca: Euros): Euros {
  if (profil === 'LIBERAL') return 0
  if (profil === 'COMMERCANT') return ca * micro.taxesConsulaires.COMMERCANT
  return ca * (categorie === 'VENTES' ? micro.taxesConsulaires.ARTISAN_VENTES : micro.taxesConsulaires.ARTISAN_SERVICES)
}

export function calcMicroSocial(input: MicroSocialInput): MicroSocialResultat {
  const { categorie, ca } = input
  const profil = input.profilConsulaire ?? PROFIL_PAR_CATEGORIE[categorie]

  const tauxCotisations = input.acre ? micro.cotisationsAcre[categorie] : micro.cotisations[categorie]
  const cotisations = ca * tauxCotisations
  const cfp = ca * micro.cfp[profil]
  const taxesConsulaires = calcTaxesConsulaires(profil, categorie, ca)

  const abattement = Math.min(ca, Math.max(ca * micro.abattementIR[categorie], micro.abattementMinimum))
  const revenuImposable = ca - abattement

  const versementLiberatoire = input.versementLiberatoire ? ca * micro.versementLiberatoire.taux[categorie] : 0

  return {
    cotisations,
    cfp,
    taxesConsulaires,
    versementLiberatoire,
    totalPrelevements: cotisations + cfp + taxesConsulaires + versementLiberatoire,
    revenuImposable,
    depassementPlafond: ca > micro.plafondsCA[categorie],
  }
}

export function eligibleVersementLiberatoire(rfrN2ParPart: Euros): boolean {
  return rfrN2ParPart <= micro.versementLiberatoire.seuilRFRParPart
}

export function penaliteDeclarationManquante(): Euros {
  return micro.penaliteDeclarationManquantePctPMSS * LEGAL_FR_2026.salaries.pass.mensuel
}
