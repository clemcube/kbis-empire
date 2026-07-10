// Holding & filiales (acte IV) — le registre du groupe : détention, CA/EBITDA mensuels,
// trésorerie et management fees de chaque filiale, remontée de dividendes et option pour
// l'intégration fiscale. Toutes les décisions partent au parapheur du cockpit (décisions
// verserManagementFees / remonterDividende / opterIntegrationFiscale) et le moteur les
// exécute à la clôture : régime mère-fille ou intégration, QPFC, plafonds de trésorerie —
// l'UI n'applique aucun régime fiscal elle-même (R1/R2). Le seuil d'intégrabilité (95 %)
// est LU dans GROWTH_2026 et vérifié par la fonction moteur eligibleIntegration (R1).

import { useState } from 'react'
import { GROWTH_2026 } from '../../data/growth2026'
import { eligibleIntegration } from '../../engine/group/integrationFiscale'
import type { FilialeEtat, GroupeEtat } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { pourcentage } from './formats'

export interface HoldingFilialesProps {
  groupe: GroupeEtat
  /** Décisions déjà couchées au parapheur (en attente de clôture) — null sinon. */
  feesEnAttente: { filialeId: string; montant: number } | null
  dividendeEnAttente: { filialeId: string; montant: number } | null
  optionIFEnAttente: boolean
  onFixerFees: (demande: { filialeId: string; montant: number }) => void
  onAnnulerFees: () => void
  onRemonterDividende: (demande: { filialeId: string; montant: number }) => void
  onAnnulerDividende: () => void
  onOpterIntegrationFiscale: () => void
  onAnnulerOptionIF: () => void
}

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

function LigneFiliale({
  filiale,
  feesEnAttente,
  dividendeEnAttente,
  onFixerFees,
  onAnnulerFees,
  onRemonterDividende,
  onAnnulerDividende,
}: {
  filiale: FilialeEtat
  feesEnAttente: { filialeId: string; montant: number } | null
  dividendeEnAttente: { filialeId: string; montant: number } | null
  onFixerFees: (demande: { filialeId: string; montant: number }) => void
  onAnnulerFees: () => void
  onRemonterDividende: (demande: { filialeId: string; montant: number }) => void
  onAnnulerDividende: () => void
}) {
  const [feesTexte, setFeesTexte] = useState(String(Math.round(filiale.managementFeesMensuels)))
  const [dividendeTexte, setDividendeTexte] = useState('0')

  const integrable = eligibleIntegration({ detentionPct: filiale.detentionPct })
  const feesAuParapheur = feesEnAttente !== null && feesEnAttente.filialeId === filiale.id
  const dividendeAuParapheur =
    dividendeEnAttente !== null && dividendeEnAttente.filialeId === filiale.id

  return (
    <li className="flex flex-col gap-3 border-2 border-trait bg-carte p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-display text-base font-bold">{filiale.nom}</p>
        <p className="text-sm">
          <span className="libelle-cerfa opacity-75">Détention : </span>
          <span className="chiffres font-semibold">{pourcentage(filiale.detentionPct)}</span>
          {integrable && (
            <span className="libelle-cerfa ml-2 border border-marianne px-1 text-xs font-semibold text-marianne">
              Intégrable
            </span>
          )}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">CA mensuel</dt>
          <dd>
            <MontantEuro montant={filiale.ca} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">EBITDA mensuel moyen</dt>
          <dd>
            <MontantEuro montant={filiale.ebitdaMensuelMoyen} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Trésorerie</dt>
          <dd>
            <MontantEuro montant={filiale.treso} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Fees mensuels en vigueur</dt>
          <dd>
            <MontantEuro montant={filiale.managementFeesMensuels} />
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 border-t border-dashed border-trait pt-3 sm:flex-row sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label
            htmlFor={`fees-${filiale.id}`}
            className="libelle-cerfa text-xs font-semibold"
          >
            Management fees mensuels (€) — {filiale.nom}
          </label>
          <div className="flex gap-2">
            <input
              id={`fees-${filiale.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={feesTexte}
              onChange={(e) => setFeesTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                onFixerFees({ filialeId: filiale.id, montant: nombreOuZero(feesTexte) })
              }
              disabled={feesAuParapheur}
              aria-label={`Fixer les management fees — ${filiale.nom}`}
              className="libelle-cerfa shrink-0 border-2 border-texte bg-carte px-2.5 py-1.5 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Fixer les fees
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label
            htmlFor={`dividende-${filiale.id}`}
            className="libelle-cerfa text-xs font-semibold"
          >
            Dividende à remonter (€) — {filiale.nom}
          </label>
          <div className="flex gap-2">
            <input
              id={`dividende-${filiale.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={dividendeTexte}
              onChange={(e) => setDividendeTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                onRemonterDividende({
                  filialeId: filiale.id,
                  montant: nombreOuZero(dividendeTexte),
                })
              }
              disabled={dividendeAuParapheur}
              aria-label={`Remonter un dividende — ${filiale.nom}`}
              className="libelle-cerfa shrink-0 border-2 border-texte bg-carte px-2.5 py-1.5 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remonter un dividende
            </button>
          </div>
        </div>
      </div>

      {feesAuParapheur && feesEnAttente !== null && (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> fees de{' '}
            <MontantEuro montant={feesEnAttente.montant} /> par mois — la convention sera
            consignée à la clôture (le fisc lira par-dessus votre épaule).
          </p>
          <button
            type="button"
            onClick={onAnnulerFees}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler ces fees
          </button>
        </div>
      )}

      {dividendeAuParapheur && dividendeEnAttente !== null && (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> dividende de{' '}
            <MontantEuro montant={dividendeEnAttente.montant} /> — remonté à la clôture, dans
            la limite de la trésorerie de la filiale ; le régime (mère-fille ou intégration)
            sera arbitré par le moteur fiscal.
          </p>
          <button
            type="button"
            onClick={onAnnulerDividende}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler ce dividende
          </button>
        </div>
      )}
    </li>
  )
}

export function HoldingFiliales({
  groupe,
  feesEnAttente,
  dividendeEnAttente,
  optionIFEnAttente,
  onFixerFees,
  onAnnulerFees,
  onRemonterDividende,
  onAnnulerDividende,
  onOpterIntegrationFiscale,
  onAnnulerOptionIF,
}: HoldingFilialesProps) {
  // Seuil d'intégrabilité — LU dans la donnée légale (R1), jamais recalculé côté UI.
  const detentionMinIF = GROWTH_2026.holdings.integrationFiscale.detentionMin
  const auMoinsUneIntegrable = groupe.filiales.some((f) =>
    eligibleIntegration({ detentionPct: f.detentionPct }),
  )

  return (
    <Carte numero="CADRE 11" libelle="Holding & filiales — registre du groupe">
      <div className="mb-3 border-2 border-texte bg-carte p-3">
        <p className="libelle-cerfa text-xs font-semibold opacity-75">Société holding</p>
        <p className="font-display text-base font-bold">Tête de groupe — vous, en plus haut</p>
        {groupe.plusValueEnReport !== undefined && (
          <p className="text-sm">
            Plus-value d'apport en report (art. 150-0 B ter) :{' '}
            <MontantEuro montant={groupe.plusValueEnReport} />
            <span className="opacity-70"> — l'impôt attend, il n'oublie pas.</span>
          </p>
        )}
      </div>

      {groupe.filiales.length === 0 ? (
        <p className="mb-3 text-sm opacity-75">
          Aucune filiale au registre. Une holding sans filiale est une boîte aux lettres avec
          des ambitions — le pipeline M&A ci-dessous y remédiera.
        </p>
      ) : (
        <ul className="mb-3 flex flex-col gap-3">
          {groupe.filiales.map((filiale) => (
            <LigneFiliale
              key={filiale.id}
              filiale={filiale}
              feesEnAttente={feesEnAttente}
              dividendeEnAttente={dividendeEnAttente}
              onFixerFees={onFixerFees}
              onAnnulerFees={onAnnulerFees}
              onRemonterDividende={onRemonterDividende}
              onAnnulerDividende={onAnnulerDividende}
            />
          ))}
        </ul>
      )}

      <div className="border-t border-dashed border-trait pt-3">
        <p className="libelle-cerfa mb-1 text-sm font-semibold">Intégration fiscale</p>
        {groupe.integrationFiscaleActive === true ? (
          <p className="text-sm">
            Option exercée
            {groupe.anneeOptionIF !== undefined ? ` (exercice ${groupe.anneeOptionIF})` : ''} —
            engagement de 5 exercices : l'IS du groupe se calcule sur le résultat d'ensemble,
            les dividendes intragroupes ne supportent qu'une quote-part de 1 %.
          </p>
        ) : optionIFEnAttente ? (
          <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
            <p>
              <span className="libelle-cerfa font-semibold">Au parapheur :</span> option pour
              l'intégration fiscale — exercée à la clôture du mois, pour 5 exercices. On ne
              sort pas d'une intégration comme d'une réunion.
            </p>
            <button
              type="button"
              onClick={onAnnulerOptionIF}
              className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
            >
              Annuler l'option
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm opacity-85">
              Réservée aux groupes comptant au moins une filiale détenue à{' '}
              <span className="chiffres font-semibold">{pourcentage(detentionMinIF, 0)}</span>{' '}
              ou plus.{' '}
              {auMoinsUneIntegrable
                ? 'Votre périmètre est éligible — le résultat d’ensemble vous tend les bras.'
                : 'Aucune filiale de votre périmètre n’atteint ce seuil : l’option resterait lettre morte.'}
            </p>
            <button
              type="button"
              onClick={onOpterIntegrationFiscale}
              disabled={!auMoinsUneIntegrable}
              className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Opter pour l'intégration fiscale
            </button>
          </div>
        )}
      </div>
    </Carte>
  )
}
