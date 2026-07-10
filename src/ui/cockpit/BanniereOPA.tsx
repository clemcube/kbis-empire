// Bannière OPA hostile (boss acte V) — visible pendant toute l'offre, au-dessus des onglets :
// jauge des titres acquis par l'initiateur contre le seuil de contrôle (GROWTH_2026.opa,
// donnée légale L. 433-3 CMF), prime d'offre seedée par le moteur, et les DEUX défenses
// bornées du moteur — rachat d'actions au prix d'offre (décision rachatActionsDefense,
// clampée par la trésorerie CÔTÉ MOTEUR) et chevalier blanc (décision chevalierBlanc,
// réputation minimale). L'issue de chaque mois (rafle, échec, perte de contrôle) est
// racontée par les ALERTES du rapport, reprises telles quelles (R1/R2).

import { useState } from 'react'
import { GROWTH_2026 } from '../../data/growth2026'
import type { OpaEtat } from '../../engine/sim/state'
import { MontantEuro } from '../composants/MontantEuro'
import { pourcentage } from './formats'

export interface BanniereOPAProps {
  opa: OpaEtat
  reputation: number
  treso: number
  moisCourant: number
  /** Alertes du dernier rapport relatives à l'offre — reprises telles quelles. */
  alertes: string[]
  rachatEnAttente: { montant: number } | null
  chevalierEnAttente: boolean
  onRacheter: (demande: { montant: number }) => void
  onAnnulerRachat: () => void
  onChevalier: () => void
  onAnnulerChevalier: () => void
}

/** Réputation minimale pour trouver un chevalier blanc — constante de DESIGN du moteur
 *  (OPA_REPUTATION_CHEVALIER_BLANC, turnResolver), dupliquée pour l'AFFICHAGE du gating :
 *  le moteur re-vérifie à la clôture. Documenté dans LIMITES.md. */
const REPUTATION_CHEVALIER_AFFICHAGE = 4

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

export function BanniereOPA({
  opa,
  reputation,
  treso,
  moisCourant,
  alertes,
  rachatEnAttente,
  chevalierEnAttente,
  onRacheter,
  onAnnulerRachat,
  onChevalier,
  onAnnulerChevalier,
}: BanniereOPAProps) {
  const [rachatTexte, setRachatTexte] = useState('0')

  const seuil = GROWTH_2026.opa.seuilControle
  const acquis = opa.titresAcquisPct
  const restantAvantControle = Math.max(0, seuil - acquis)
  const moisDepuisOuverture = moisCourant - opa.lanceeAuMois
  const chevalierPossible = reputation >= REPUTATION_CHEVALIER_AFFICHAGE

  return (
    <section
      aria-label="OPA hostile en cours"
      className="flex flex-col gap-2 border-4 border-double border-tampon bg-tampon/10 p-4 text-texte"
    >
      <p className="libelle-cerfa text-xs font-semibold opacity-75">
        Autorité des marchés financiers — avis d'offre publique
      </p>
      <p className="font-display text-lg font-bold">
        OPA hostile en cours — un concurrent ramasse vos titres
      </p>

      <p className="text-sm">
        Offre ouverte depuis <span className="chiffres font-semibold">{moisDepuisOuverture}</span>{' '}
        mois, prime d'offre de{' '}
        <span className="chiffres font-semibold">{pourcentage(opa.primePct, 0)}</span> sur la
        valorisation. Au seuil de contrôle de{' '}
        <span className="chiffres font-semibold">{pourcentage(seuil, 0)}</span>, l'initiateur
        prend le groupe — il lui manque{' '}
        <span className="chiffres font-semibold">{pourcentage(restantAvantControle)}</span> du
        capital.
      </p>

      <div className="flex flex-col gap-1">
        <div
          role="meter"
          aria-label="Titres acquis par l'initiateur"
          aria-valuemin={0}
          aria-valuemax={seuil}
          aria-valuenow={Math.min(acquis, seuil)}
          aria-valuetext={`${pourcentage(acquis)} acquis pour un seuil de contrôle de ${pourcentage(seuil, 0)}`}
          className="h-4 w-full border-2 border-texte bg-carte"
        >
          <div
            className="h-full bg-tampon"
            style={{ width: `${Math.min(100, (acquis / seuil) * 100)}%` }}
          />
        </div>
        <p className="chiffres text-xs opacity-75">
          {pourcentage(acquis)} acquis / seuil {pourcentage(seuil, 0)}
        </p>
      </div>

      {alertes.length > 0 && (
        <ul aria-label="Communiqués de l'offre" className="flex flex-col gap-1 text-sm">
          {alertes.map((alerte) => (
            <li key={alerte} className="border-l-4 border-tampon bg-carte px-2 py-1">
              {alerte}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-dashed border-trait pt-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor="opa-rachat" className="libelle-cerfa text-xs font-semibold">
            Rachat d'actions au prix d'offre (€)
          </label>
          {rachatEnAttente !== null ? (
            <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
              <p>
                <span className="libelle-cerfa font-semibold">Au parapheur :</span> rachat de{' '}
                <MontantEuro montant={rachatEnAttente.montant} /> — exécuté à la clôture, dans
                la limite de la trésorerie et du gisement restant. Autant que l'initiateur
                n'aura pas.
              </p>
              <button
                type="button"
                onClick={onAnnulerRachat}
                className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
              >
                Annuler le rachat
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  id="opa-rachat"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={rachatTexte}
                  onChange={(e) => setRachatTexte(e.target.value)}
                  className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => onRacheter({ montant: nombreOuZero(rachatTexte) })}
                  disabled={nombreOuZero(rachatTexte) <= 0}
                  className="libelle-cerfa shrink-0 border-2 border-texte bg-carte px-2.5 py-1.5 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Racheter des actions
                </button>
              </div>
              <p className="text-xs opacity-75">
                Trésorerie disponible : <MontantEuro montant={Math.max(0, treso)} /> — le moteur
                clampera au prix d'offre, prime comprise.
              </p>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="libelle-cerfa text-xs font-semibold">Chevalier blanc</p>
          {chevalierEnAttente ? (
            <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
              <p>
                <span className="libelle-cerfa font-semibold">Au parapheur :</span> appel à un
                chevalier blanc — s'il répond, il reprend tout le gisement restant et l'offre
                échoue.
              </p>
              <button
                type="button"
                onClick={onAnnulerChevalier}
                className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
              >
                Annuler l'appel
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onChevalier}
                disabled={!chevalierPossible}
                className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Appeler un chevalier blanc
              </button>
              <p className="text-xs opacity-75">
                {chevalierPossible
                  ? 'Un allié industriel reprendrait le gisement en bloc — votre réputation rassure.'
                  : `Réputation insuffisante (${reputation.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}/5) : il en faut au moins ${REPUTATION_CHEVALIER_AFFICHAGE} pour qu'un allié décroche.`}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
