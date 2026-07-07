// Coûts d'immatriculation et formalités de création — Phase 0. Toutes les valeurs viennent de
// LEGAL_FR_2026.immatriculation / .obligations / .micro / .tva (R1) ; les fourchettes légales
// sont restituées par leur milieu, ligne par ligne. Fonctions pures, zéro React (R5).
import type { StatutJuridique } from '../types'
import type { LigneFlux } from '../sim/state'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

export type ModeRedactionStatuts = 'SOI_MEME' | 'LEGALTECH' | 'AVOCAT'

export interface CoutImmatriculation {
  coutTotal: number
  detail: LigneFlux[]
  delaiSemaines: [number, number]
}

function milieu(fourchette: readonly [number, number]): number {
  return (fourchette[0] + fourchette[1]) / 2
}

function euros(montant: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(montant)
}

function ligneRedactionStatuts(mode: ModeRedactionStatuts): LigneFlux {
  const { statuts } = LEGAL_FR_2026.immatriculation.societe
  switch (mode) {
    case 'SOI_MEME':
      return {
        libelle: 'Rédaction des statuts par vos soins (gratuit, relecture des nuits comprise)',
        montant: statuts.soiMeme,
      }
    case 'LEGALTECH':
      return {
        libelle: 'Rédaction des statuts par une plateforme juridique en ligne (milieu de fourchette)',
        montant: milieu(statuts.legaltech),
      }
    case 'AVOCAT':
      return {
        libelle: 'Rédaction des statuts par un avocat (milieu de fourchette)',
        montant: milieu(statuts.avocat),
      }
  }
}

export function coutImmatriculation(input: {
  statut: StatutJuridique
  redactionStatuts: ModeRedactionStatuts
}): CoutImmatriculation {
  const { immatriculation } = LEGAL_FR_2026

  if (input.statut === 'MICRO' || input.statut === 'EI_REEL') {
    // Entreprise individuelle (micro ou réel) : la déclaration au guichet unique est gratuite.
    return {
      coutTotal: immatriculation.micro.cout,
      detail: [
        {
          libelle: 'Déclaration d’activité au guichet unique (INPI) — gratuite',
          montant: immatriculation.micro.cout,
        },
      ],
      delaiSemaines: [...immatriculation.micro.delaiSemaines],
    }
  }

  const { societe } = immatriculation
  const detail: LigneFlux[] = [
    { libelle: 'Annonce légale de constitution (milieu de fourchette)', montant: milieu(societe.annonceLegale) },
    { libelle: 'Émoluments du greffe (milieu de fourchette)', montant: milieu(societe.greffe) },
    { libelle: 'Déclaration des bénéficiaires effectifs', montant: societe.beneficiairesEffectifs },
    ligneRedactionStatuts(input.redactionStatuts),
  ]
  return {
    coutTotal: detail.reduce((somme, ligne) => somme + ligne.montant, 0),
    detail,
    delaiSemaines: [...societe.delaiSemaines],
  }
}

/** Checklist des formalités réelles de création, dans l'ordre où elles se présentent. */
export function formalites(statut: StatutJuridique): string[] {
  const { obligations, micro, tva } = LEGAL_FR_2026
  const [rcMin, rcMax] = obligations.rcProDecennaleBatimentAn
  const [mutuelleMin, mutuelleMax] = obligations.mutuelleEmployeurMensuelle

  const communes: string[] = [
    'Déclarer l’activité au guichet unique des formalités d’entreprises (INPI) — passage obligé, quel que soit le statut.',
    `Souscrire une assurance responsabilité civile professionnelle ; pour les activités du bâtiment, la garantie décennale est obligatoire (${euros(rcMin)} à ${euros(rcMax)} par an).`,
    `Prévoir dès le premier salarié : mutuelle d’entreprise (part employeur ${euros(mutuelleMin)} à ${euros(mutuelleMax)} par mois) et adhésion à un service de médecine du travail (${euros(obligations.medecineTravailParSalarieAn)} par salarié et par an).`,
  ]

  if (statut === 'MICRO') {
    return [
      ...communes,
      `Ouvrir un compte bancaire dédié à l’activité si le chiffre d’affaires dépasse ${euros(micro.compteDedieSeuilCA)} pendant ${micro.compteDedieAnneesConsecutives} années consécutives.`,
      `Porter la mention « ${tva.mentionFranchise} » sur chaque facture tant que la franchise en base s’applique.`,
      'Déclarer le chiffre d’affaires à l’URSSAF (mensuellement ou trimestriellement), même quand il est nul.',
    ]
  }

  if (statut === 'EI_REEL') {
    return [
      ...communes,
      'Ouvrir un compte bancaire séparé pour l’activité et tenir une comptabilité d’engagement (bilan et compte de résultat) — un expert-comptable cesse d’être un luxe.',
      'Opter, le cas échéant, pour le régime réel de TVA et déposer les déclarations correspondantes.',
    ]
  }

  const matrice = LEGAL_FR_2026.statuts[statut]
  return [
    'Rédiger et signer les statuts de la société (par vos soins, une plateforme en ligne ou un avocat).',
    `Déposer le capital social sur un compte bloqué — minimum légal ${euros(matrice.capitalMin)}, libération d’au moins ${Math.round(matrice.liberationMinPct * 100)} % à la constitution.`,
    'Publier une annonce légale de constitution dans un support habilité du département du siège.',
    'Demander l’immatriculation au registre du commerce et des sociétés via le guichet unique (INPI).',
    'Déclarer les bénéficiaires effectifs de la société au registre dédié.',
    'Ouvrir un compte bancaire professionnel au nom de la société.',
    ...communes.slice(1),
    'Tenir une comptabilité d’engagement et déposer les comptes annuels au greffe chaque année.',
  ]
}
