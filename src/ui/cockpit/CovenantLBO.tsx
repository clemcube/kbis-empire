// Dette LBO & covenant (acte IV) — la dette senior de la holding de reprise : encours,
// mensualité, taux, et la jauge du covenant dette nette / EBITDA. Le RATIO vient du moteur
// (ratioDetteNetteEbitda sur les comptes consolidés du dernier rapport — calculé par le
// Cockpit, jamais ici) et le SEUIL de l'état (copie de GROWTH_2026.lbo au montage) : l'UI
// compare et colorie, elle ne calcule rien (R1/R2). En cas de bris signalé par le moteur
// (lbo.brisConsecutifs ≥ 1), le bouton « Négocier un waiver » couche la décision
// demanderWaiver au parapheur — le coût du waiver est fixé par le moteur à la clôture.

import type { LboEnCours } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { pourcentage } from './formats'

export interface CovenantLBOProps {
  lbo: LboEnCours | null
  /** Ratio dette nette / EBITDA de la dernière clôture (fonction moteur sur le rapport
   *  consolidé) — null tant qu'aucune consolidation n'a été rapportée. Peut valoir +Infinity
   *  (EBITDA ≤ 0 avec dette) : jamais persisté, affiché « ∞ ». */
  ratio: number | null
  waiverEnAttente: boolean
  onDemanderWaiver: () => void
  onAnnulerWaiver: () => void
}

/** Teinte de la jauge selon la proximité du seuil — seuils de PRÉSENTATION (design UI). */
function teinteJauge(part: number): string {
  if (part < 0.8) return 'bg-valide'
  if (part < 1) return 'bg-surligneur'
  return 'bg-tampon'
}

function JaugeCovenant({ ratio, seuil }: { ratio: number; seuil: number }) {
  const horsEchelle = !Number.isFinite(ratio)
  const part = horsEchelle ? 1 : Math.min(1, Math.max(0, ratio / seuil))
  const ratioAffiche = horsEchelle ? '∞' : ratio.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-label="Covenant dette nette sur EBITDA"
        aria-valuemin={0}
        aria-valuemax={seuil}
        aria-valuenow={horsEchelle ? seuil : Math.min(ratio, seuil)}
        aria-valuetext={`Ratio ${ratioAffiche} pour un seuil de ${seuil.toLocaleString('fr-FR')}`}
        className="relative flex h-5 w-32 items-center border-2 border-texte p-0.5"
      >
        <div
          className={`h-full ${teinteJauge(part)} transition-[width] duration-300 motion-reduce:transition-none`}
          style={{ width: `${part * 100}%` }}
        />
      </div>
      <span aria-hidden="true" className="chiffres text-sm">
        {ratioAffiche} / {seuil.toLocaleString('fr-FR')}
      </span>
    </div>
  )
}

export function CovenantLBO({
  lbo,
  ratio,
  waiverEnAttente,
  onDemanderWaiver,
  onAnnulerWaiver,
}: CovenantLBOProps) {
  if (lbo === null) {
    return (
      <Carte numero="CADRE 13" libelle="Dette LBO & covenant">
        <p className="text-sm opacity-75">
          Aucune dette senior au bilan. Le pool bancaire attend votre appel — cocher
          « Financer par LBO » au dépôt d'une offre suffit à le faire sonner.
        </p>
      </Carte>
    )
  }

  const brisSignale = (lbo.brisConsecutifs ?? 0) >= 1

  return (
    <Carte numero="CADRE 13" libelle="Dette LBO & covenant">
      <dl className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Dette restante</dt>
          <dd>
            <MontantEuro montant={lbo.detteRestante} className="font-semibold" />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Mensualité</dt>
          <dd>
            <MontantEuro montant={lbo.mensualite} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Taux annuel</dt>
          <dd className="chiffres">{pourcentage(lbo.tauxAnnuel)}</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Waivers utilisés</dt>
          <dd className="chiffres">{lbo.waiversUtilises}</dd>
        </div>
      </dl>

      <div className="mb-3 flex flex-col gap-1 border-t border-dashed border-trait pt-3">
        <p className="libelle-cerfa text-sm font-semibold">
          Covenant dette nette / EBITDA (seuil {lbo.covenantSeuil.toLocaleString('fr-FR')})
        </p>
        {ratio !== null ? (
          <JaugeCovenant ratio={ratio} seuil={lbo.covenantSeuil} />
        ) : (
          <p className="text-sm opacity-75">
            Premier test à la prochaine clôture — le pool bancaire affûte sa calculatrice.
          </p>
        )}
      </div>

      {brisSignale ? (
        <div className="flex flex-col gap-2 border-l-4 border-tampon bg-tampon/10 p-3">
          <p className="text-sm font-semibold">
            Bris de covenant constaté à la dernière clôture
            {(lbo.brisConsecutifs ?? 0) > 1
              ? ` (${lbo.brisConsecutifs} clôtures consécutives)`
              : ''}
            . Sans waiver, le prochain bris consécutif rend la dette exigible : le fonds prend
            le contrôle. Le pool bancaire, lui, garde le sourire.
          </p>
          {waiverEnAttente ? (
            <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
              <p>
                <span className="libelle-cerfa font-semibold">Au parapheur :</span> demande de
                waiver — la commission (fixée par le pool selon la gravité du dépassement) sera
                décaissée à la clôture, et le compteur de bris repartira à zéro.
              </p>
              <button
                type="button"
                onClick={onAnnulerWaiver}
                className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
              >
                Annuler la demande
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onDemanderWaiver}
              className="self-start border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
            >
              Négocier un waiver
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs opacity-70">
          Le covenant est testé à chaque clôture tant que la dette senior court. Deux bris
          consécutifs sans waiver, et la holding change de mains — c'est écrit petit, mais
          c'est écrit.
        </p>
      )}
    </Carte>
  )
}
