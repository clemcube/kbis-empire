// Bannière des procédures collectives (acte IV) — deux visages :
// 1. une procédure court (etat.procedure) : période d'observation affichée, dettes gelées ;
// 2. cessation des paiements sans procédure : options du MOTEUR (optionsDisponibles) et
//    avertissement de déclaration tardive (sanctionDirigeantEncourue), avec le bouton
//    « Déposer le bilan » qui couche la décision ouvrirProcedure au parapheur.
// Fenêtres et sanctions viennent des fonctions pures du moteur (LEGAL_FR_2026.procedures) ;
// la conversion mois → jours reprend la convention du turnResolver (30 j/mois, affichage).

import {
  optionsDisponibles,
  sanctionDirigeantEncourue,
  type EtapeProcedure,
} from '../../engine/legal/collectiveProcedures'
import type { ProcedureCollectiveEtat } from '../../engine/sim/state'

export interface BanniereProcedureProps {
  procedure: ProcedureCollectiveEtat | null
  cessation: { active: boolean; moisDebut: number | null }
  /** Mois de jeu courant — sert à l'ancienneté de la cessation (convention 30 j/mois). */
  moisCourant: number
  ouvertureEnAttente: boolean
  onOuvrirProcedure: () => void
  onAnnulerOuverture: () => void
}

/** Convention de jeu du turnResolver (JOURS_PAR_MOIS = 30) — dupliquée pour l'AFFICHAGE de
 *  l'ancienneté de la cessation uniquement, comme le délai NAO (design, pas une valeur légale). */
const JOURS_PAR_MOIS_AFFICHAGE = 30

const LIBELLES_ETAPES: Record<EtapeProcedure, string> = {
  MANDAT_AD_HOC: 'Mandat ad hoc',
  CONCILIATION: 'Conciliation',
  SAUVEGARDE: 'Sauvegarde',
  REDRESSEMENT_JUDICIAIRE: 'Redressement judiciaire',
  LIQUIDATION_JUDICIAIRE: 'Liquidation judiciaire',
}

export function BanniereProcedure({
  procedure,
  cessation,
  moisCourant,
  ouvertureEnAttente,
  onOuvrirProcedure,
  onAnnulerOuverture,
}: BanniereProcedureProps) {
  if (procedure !== null) {
    return (
      <section
        aria-label="Procédure collective en cours"
        className="border-4 border-double border-tampon bg-tampon/10 p-4 text-texte"
      >
        <p className="libelle-cerfa text-xs font-semibold opacity-75">
          Tribunal des activités économiques — procédure collective
        </p>
        <p className="font-display text-lg font-bold">{LIBELLES_ETAPES[procedure.etape]}</p>
        <p className="mt-1 text-sm">
          Période d'observation :{' '}
          <span className="chiffres font-semibold">{procedure.moisRestants}</span> mois
          restants sur{' '}
          <span className="chiffres font-semibold">{procedure.observationMoisTotal}</span>. Les
          dettes antérieures sont gelées ; au terme, le tribunal statuera — plan de
          continuation, cession ou liquidation. D'ici là, chaque euro compte double.
        </p>
      </section>
    )
  }

  if (!cessation.active || cessation.moisDebut === null) return null

  const joursDepuisCessation = (moisCourant - cessation.moisDebut) * JOURS_PAR_MOIS_AFFICHAGE
  const options = optionsDisponibles({ enCessationPaiements: true, joursDepuisCessation })
  const sanction = sanctionDirigeantEncourue({ enCessationPaiements: true, joursDepuisCessation })

  return (
    <section
      aria-label="Cessation des paiements — déclaration au tribunal"
      className="flex flex-col gap-2 border-4 border-double border-tampon bg-tampon/10 p-4 text-texte"
    >
      <p className="libelle-cerfa text-xs font-semibold opacity-75">
        Tribunal des activités économiques — greffe
      </p>
      <p className="font-display text-lg font-bold">Cessation des paiements constatée</p>
      <p className="text-sm">
        Ancienneté estimée :{' '}
        <span className="chiffres font-semibold">{joursDepuisCessation}</span> jours.
        Procédures ouvertes par le tribunal :{' '}
        {options.map((option) => LIBELLES_ETAPES[option]).join(', ')}.
      </p>
      {sanction && (
        <p className="text-sm font-semibold">
          Déclaration au-delà du délai légal de 45 jours : le tribunal relèvera la faute de
          gestion du dirigeant. Le greffe a un tampon pour ça aussi.
        </p>
      )}
      {ouvertureEnAttente ? (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> dépôt de bilan
            — le redressement judiciaire sera ouvert à la clôture du mois, période
            d'observation fixée par le tribunal, dettes antérieures gelées.
          </p>
          <button
            type="button"
            onClick={onAnnulerOuverture}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler le dépôt
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOuvrirProcedure}
          className="self-start border-2 border-tampon bg-tampon px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#b8000c]"
        >
          Déposer le bilan (redressement judiciaire)
        </button>
      )}
    </section>
  )
}
