// Dialogue NAO (acte III) — le courrier du délégué syndical quand une négociation annuelle
// obligatoire est ouverte (etat.naoEnCours). Les curseurs sont STRICTEMENT bornés par les
// bornes moteur (bornesNAO, portées par l'état) ; la proposition part au parapheur du cockpit
// et sera remise au moteur à la clôture (décision propositionNAO). Aucun calcul de
// négociation côté UI : resoudreNAO tranche, l'UI transporte (règles R1/R2).

import { useState } from 'react'
import type { NaoEnCours } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { Courrier } from '../composants/Courrier'
import { MontantEuro } from '../composants/MontantEuro'
import { Curseur } from '../creation/Curseur'
import { pourcentage } from './formats'

export interface DialogueNAOProps {
  nao: NaoEnCours
  /** Mois de jeu courant — sert uniquement à afficher le délai restant avant résolution forcée. */
  moisCourant: number
  /** Proposition déjà couchée au parapheur (décision propositionNAO en attente de clôture). */
  propositionEnAttente: { augmentation: number; prime: number } | null
  onProposer: (proposition: { augmentation: number; prime: number }) => void
  onRetirer: () => void
  /** P7 — ouvre la salle de négociation avec le délégué syndical (session IA, bornes moteur),
   *  la proposition courante des curseurs servant d'ouverture. */
  onNegocier?: (proposition: { augmentation: number; prime: number }) => void
}

/** Délai d'inaction avant résolution forcée à la borne haute — constante de DESIGN alignée
 *  sur le turnResolver (NAO_MOIS_INACTION_MAX) : affichage du compte à rebours uniquement. */
const NAO_MOIS_INACTION_MAX = 3
/** Pas des curseurs (DESIGN d'affichage) : 0,1 point d'augmentation, 10 € de prime. */
const PAS_AUGMENTATION = 0.001
const PAS_PRIME = 10

export function DialogueNAO({
  nao,
  moisCourant,
  propositionEnAttente,
  onProposer,
  onRetirer,
  onNegocier,
}: DialogueNAOProps) {
  const { bornes } = nao
  const [augmentation, setAugmentation] = useState(
    propositionEnAttente?.augmentation ?? bornes.augmentationMin,
  )
  const [prime, setPrime] = useState(propositionEnAttente?.prime ?? 0)

  const moisLimite = nao.moisOuverture + NAO_MOIS_INACTION_MAX
  const moisRestants = Math.max(0, moisLimite - moisCourant)

  const corps =
    `Monsieur le Président,\n\n` +
    `Conformément aux obligations qui sont les vôtres, la négociation annuelle obligatoire est ` +
    `ouverte. Les salariés ont fait leurs calculs ; nous vous invitons cordialement à faire les ` +
    `vôtres. Une proposition d'augmentation générale et de prime est attendue.\n\n` +
    `Nous attirons votre attention sur un point de procédure : sans proposition de votre part ` +
    `sous ${NAO_MOIS_INACTION_MAX} mois (échéance : mois ${moisLimite}), l'accord se conclura ` +
    `de lui-même à la borne haute de la fourchette. L'inaction est la plus coûteuse des signatures.\n\n` +
    `Syndicalement vôtre.`

  return (
    <Carte numero="CADRE 8" libelle="Dialogue social — négociation annuelle obligatoire">
      <Courrier
        expediteur="Section syndicale d'entreprise — le délégué syndical"
        titre="Ouverture des négociations annuelles obligatoires"
        corps={corps}
        enfants={
          <div className="flex flex-col gap-4">
            <p className="text-sm">
              <span className="libelle-cerfa font-semibold">Sur la table : </span>
              augmentation générale de {pourcentage(bornes.augmentationMin)} à{' '}
              {pourcentage(bornes.augmentationMax)}, prime jusqu'à{' '}
              <MontantEuro montant={bornes.primeMax} /> par ETP.{' '}
              <span className="opacity-75">
                {moisRestants > 0
                  ? `Délai restant : ${moisRestants} mois avant résolution forcée.`
                  : `Délai épuisé : sans proposition à cette clôture, la borne haute s'appliquera.`}
              </span>
            </p>

            <Curseur
              libelle="Augmentation générale proposée"
              bornes={{
                min: bornes.augmentationMin,
                max: bornes.augmentationMax,
                pas: PAS_AUGMENTATION,
                defaut: bornes.augmentationMin,
              }}
              valeur={Math.min(bornes.augmentationMax, Math.max(bornes.augmentationMin, augmentation))}
              onChange={setAugmentation}
              formater={(valeur) => pourcentage(valeur)}
            />

            <Curseur
              libelle="Prime exceptionnelle proposée (par ETP)"
              bornes={{ min: 0, max: bornes.primeMax, pas: PAS_PRIME, defaut: 0 }}
              valeur={Math.min(bornes.primeMax, Math.max(0, prime))}
              onChange={setPrime}
              formater={(valeur) => `${Math.round(valeur).toLocaleString('fr-FR')} €`}
            />

            {propositionEnAttente !== null ? (
              <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
                <p>
                  <span className="libelle-cerfa font-semibold">Au parapheur :</span> augmentation
                  de {pourcentage(propositionEnAttente.augmentation)} et prime de{' '}
                  <MontantEuro montant={propositionEnAttente.prime} /> par ETP — remise au délégué
                  à la clôture du mois.
                </p>
                <button
                  type="button"
                  onClick={onRetirer}
                  className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
                >
                  Retirer la proposition
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onProposer({
                      augmentation: Math.min(
                        bornes.augmentationMax,
                        Math.max(bornes.augmentationMin, augmentation),
                      ),
                      prime: Math.min(bornes.primeMax, Math.max(0, prime)),
                    })
                  }
                  className="border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
                >
                  Envoyer la proposition
                </button>
                {onNegocier !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      onNegocier({
                        augmentation: Math.min(
                          bornes.augmentationMax,
                          Math.max(bornes.augmentationMin, augmentation),
                        ),
                        prime: Math.min(bornes.primeMax, Math.max(0, prime)),
                      })
                    }
                    className="libelle-cerfa border-2 border-texte bg-carte px-4 py-2 text-sm font-semibold hover:bg-texte/10"
                  >
                    Négocier avec le délégué
                  </button>
                )}
              </div>
            )}
          </div>
        }
      />
    </Carte>
  )
}
