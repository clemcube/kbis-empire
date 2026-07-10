// Implantation à l'étranger (acte V) — le formulaire de constitution d'une filiale
// greenfield : choix du pays (fiche-pays lue dans COUNTRIES_2026 — coût d'implantation,
// indice de coût salarial, croissance, risque, fiscalité locale, retenue à la source),
// dotation en capital, et décision creerFilialeEtrangere couchée au parapheur du cockpit.
// L'embargo (fonction PURE du moteur) bloque la constitution — comme le turnResolver la
// refusera. L'UI n'exécute rien : capital et coût d'implantation sont décaissés par le
// moteur à la clôture (R1/R2).

import { useState } from 'react'
import { COUNTRIES_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'
import { embargoActif } from '../../engine/events/eventEngine'
import { tauxRetenueSource } from '../../engine/intl/withholding'
import type { EtatPartie } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { pourcentage } from './formats'

export interface ImplantationEtrangereProps {
  etat: EtatPartie
  /** Implantation déjà couchée au parapheur (décision creerFilialeEtrangere) — null sinon. */
  enAttente: { pays: CodePays; capital: number } | null
  onImplanter: (demande: { pays: CodePays; capital: number }) => void
  onAnnuler: () => void
}

/** Convention du projet (state.ts) : le pays domestique ne se « crée » pas — le pipeline M&A
 *  de l'acte IV s'en charge. */
const PAYS_DOMESTIQUE: CodePays = 'FR'
const PAYS_OUVERTS = (Object.keys(COUNTRIES_2026) as CodePays[]).filter(
  (pays) => pays !== PAYS_DOMESTIQUE,
)

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

export function ImplantationEtrangere({
  etat,
  enAttente,
  onImplanter,
  onAnnuler,
}: ImplantationEtrangereProps) {
  const [paysChoisi, setPaysChoisi] = useState<CodePays>(PAYS_OUVERTS[0] ?? 'DE')
  const [capitalTexte, setCapitalTexte] = useState('0')

  const params = COUNTRIES_2026[paysChoisi]
  const embargo = embargoActif(etat, paysChoisi)
  const capital = nombreOuZero(capitalTexte)

  if (enAttente !== null) {
    return (
      <Carte numero="CADRE 18" libelle="Implantation à l'étranger — constitution de filiale" repliable>
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> constitution
            d'une filiale en {COUNTRIES_2026[enAttente.pays].nom} — dotation de{' '}
            <MontantEuro montant={enAttente.capital} />, frais d'implantation de{' '}
            <MontantEuro montant={COUNTRIES_2026[enAttente.pays].coutImplantationFiliale} />.
            Le greffe local prendra son temps, mais la clôture du mois suffira.
          </p>
          <button
            type="button"
            onClick={onAnnuler}
            className="libelle-cerfa self-start border border-texte px-1.5 font-semibold text-texte hover:bg-texte/10"
          >
            Annuler l'implantation
          </button>
        </div>
      </Carte>
    )
  }

  return (
    <Carte numero="CADRE 18" libelle="Implantation à l'étranger — constitution de filiale" repliable>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="implantation-pays" className="libelle-cerfa text-sm font-semibold">
            Pays d'implantation
          </label>
          <select
            id="implantation-pays"
            value={paysChoisi}
            onChange={(e) => setPaysChoisi(e.target.value as CodePays)}
            className="w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte"
          >
            {PAYS_OUVERTS.map((pays) => (
              <option key={pays} value={pays}>
                {COUNTRIES_2026[pays].nom}
              </option>
            ))}
          </select>
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-2 border-dashed border-trait p-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Coût d'implantation</dt>
            <dd>
              <MontantEuro montant={params.coutImplantationFiliale} />
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Coût salarial (FR = 100)</dt>
            <dd className="chiffres font-semibold">{params.indiceCoutSalarial}</dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Croissance du marché</dt>
            <dd className="chiffres font-semibold">
              {pourcentage(params.croissanceMarcheAnnuelle)}/an
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Risque pays</dt>
            <dd className="chiffres font-semibold">{params.risque}/5</dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">IS local (taux appliqué)</dt>
            <dd className="chiffres font-semibold">
              {pourcentage(params.is.reduit ?? params.is.standard)}
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Retenue à la source (dividendes)</dt>
            <dd className="chiffres font-semibold">
              {pourcentage(tauxRetenueSource(paysChoisi, 'DIVIDENDES'))}
            </dd>
          </div>
        </dl>

        {embargo && (
          <p className="border-l-4 border-tampon bg-tampon/10 px-3 py-2 text-sm font-semibold">
            Mesures restrictives en vigueur — {params.nom} : les flux avec ce pays sont
            suspendus, aucune constitution possible tant que l'embargo court.
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor="implantation-capital" className="libelle-cerfa text-sm font-semibold">
              Dotation en capital (€)
            </label>
            <input
              id="implantation-capital"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={capitalTexte}
              onChange={(e) => setCapitalTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => onImplanter({ pays: paysChoisi, capital })}
            disabled={embargo || capital <= 0}
            aria-label={`Constituer la filiale — ${params.nom}`}
            className="libelle-cerfa shrink-0 border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Constituer la filiale
          </button>
        </div>
        <p className="text-sm opacity-70">
          La dotation et les frais d'implantation seront décaissés à la clôture du mois ; la
          production démarre en {params.devise}, convertie chaque mois au cours du marché. On
          n'exporte pas la paperasse française, on en découvre une nouvelle.
        </p>
      </div>
    </Carte>
  )
}
