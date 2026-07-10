// Échéancier du mois courant — le calendrier administratif des prélèvements à venir,
// tel que le moteur le dresse (echeancesDuMois) : jour, libellé, montant. Le BFR affiché
// vient de calculerBFR (moteur) — l'UI ne somme ni ne recalcule rien (règle R2).

import type { Echeance } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'

export interface EcheancierProps {
  echeances: Echeance[]
  /** Besoin en fonds de roulement retourné par calculerBFR (moteur). */
  bfr: number
}

export function Echeancier({ echeances, bfr }: EcheancierProps) {
  return (
    <Carte
      numero="CADRE 3"
      libelle="Échéancier du mois en cours"
      repliable
      ancreTutoriel="cockpit/echeancier"
      pastille={
        echeances.length > 0
          ? { texte: `${echeances.length} échéance${echeances.length > 1 ? 's' : ''}` }
          : null
      }
    >
      {echeances.length === 0 ? (
        <p className="text-sm opacity-75">
          Aucune échéance à honorer ce mois-ci. Savourez : c'est statistiquement rare.
        </p>
      ) : (
        <ol className="divide-y divide-dashed divide-trait">
          {echeances.map((echeance, i) => (
            <li key={i} className="flex items-center gap-3 py-2 text-sm">
              <span
                className="chiffres w-11 shrink-0 border-2 border-trait py-1 text-center font-semibold"
                aria-label={`Le ${echeance.jour} du mois`}
              >
                {String(echeance.jour).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1">{echeance.libelle}</span>
              <MontantEuro montant={echeance.montant} className="shrink-0" />
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-dashed border-trait pt-2 text-sm">
        <span className="libelle-cerfa font-semibold">
          Besoin en fonds de roulement (stocks + créances clients)
        </span>
        <MontantEuro montant={bfr} />
      </p>
    </Carte>
  )
}
