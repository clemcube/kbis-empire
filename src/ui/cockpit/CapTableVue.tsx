// Table de capitalisation (acte III) — qui détient quoi, en barres empilées, et la modale
// « Lever des fonds ». Les bornes de la term sheet viennent du moteur (stadePourMontant,
// bornesTermSheet) ; la prévisualisation de dilution appelle leveeDeFonds sur une COPIE de
// la cap table — l'application réelle passe par la décision leveeDeFonds à la clôture du
// mois. L'UI n'invente aucun pourcentage : elle formate ce que le moteur retourne (R1/R2).

import { useState } from 'react'
import type { CapTable } from '../../engine/finance/equity'
import { bornesTermSheet, leveeDeFonds, partFondateur, stadePourMontant } from '../../engine/finance/equity'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { Curseur } from '../creation/Curseur'
import { FORMAT_EURO_COMPACT, pourcentage } from './formats'

export interface CapTableVueProps {
  capTable: CapTable
  /** CA annuel de référence de la valorisation — celui que le moteur retiendra à la clôture
   *  (dernier exercice clos, à défaut le cumul de l'année en cours). */
  caAnnuel: number
  /** Levée déjà couchée au parapheur (décision leveeDeFonds en attente de clôture). */
  leveeEnAttente: { montant: number; preMoney: number } | null
  onLever: (demande: { montant: number; preMoney: number }) => void
  onAnnulerLevee: () => void
  /** P7 — ouvre la salle de négociation avec le fonds (session IA, stades privés uniquement —
   *  les tickets d'IPO passent par « Entrer en bourse »). */
  onNegocier?: (demande: { montant: number; preMoney: number }) => void
}

/** Teintes par rôle (charte) : le fondateur à l'encre Marianne, les fonds au surligneur,
 *  les salariés (BSPCE) au vert « dossier conforme ». */
const TEINTES_ROLE: Record<CapTable['parts'][number]['role'], string> = {
  FONDATEUR: 'bg-marianne',
  INVESTISSEUR: 'bg-surligneur',
  SALARIES_BSPCE: 'bg-valide',
}

const LIBELLES_ROLE: Record<CapTable['parts'][number]['role'], string> = {
  FONDATEUR: 'Fondateur',
  INVESTISSEUR: 'Investisseur',
  SALARIES_BSPCE: 'Salariés (BSPCE)',
}

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

function ModaleLevee({
  capTable,
  caAnnuel,
  onLever,
  onFermer,
  onNegocier,
}: {
  capTable: CapTable
  caAnnuel: number
  onLever: (demande: { montant: number; preMoney: number }) => void
  onFermer: () => void
  onNegocier?: (demande: { montant: number; preMoney: number }) => void
}) {
  const [montantTexte, setMontantTexte] = useState('0')
  const [preMoney, setPreMoney] = useState(0)

  const montant = nombreOuZero(montantTexte)
  const stade = montant > 0 ? stadePourMontant(montant) : null
  const bornes = stade !== null ? bornesTermSheet({ stade, caAnnuel }) : null

  // Pré-money clampée dans la fourchette moteur — exactement comme le turnResolver le fera.
  const preMoneyBornee =
    bornes !== null
      ? Math.min(bornes.valoPreMax, Math.max(bornes.valoPreMin, preMoney))
      : preMoney

  // PRÉVISUALISATION sur COPIE : leveeDeFonds est pure, la copie ceinture-et-bretelles
  // garantit que la cap table de l'état n'est jamais touchée avant la clôture.
  const previsualisation =
    bornes !== null && montant > 0
      ? leveeDeFonds({
          capTable: structuredClone(capTable),
          montant,
          preMoney: preMoneyBornee,
          nomInvestisseur: `Fonds ${stade}`,
        })
      : null

  /** Pas du curseur de valo (DESIGN d'affichage) : ~1 % de la fourchette, plancher 1 €. */
  const pasValo = bornes !== null ? Math.max(1, Math.round((bornes.valoPreMax - bornes.valoPreMin) / 100)) : 1

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-levee-fonds"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <h2 id="titre-levee-fonds" className="font-display text-xl font-bold">
              Lever des fonds
            </h2>
            <p className="libelle-cerfa text-xs opacity-75">
              Protocole d'investissement — dilution proportionnelle
            </p>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le protocole d'investissement"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="levee-montant" className="libelle-cerfa mb-1 block text-sm font-semibold">
              Montant recherché (€)
            </label>
            <input
              id="levee-montant"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={montantTexte}
              onChange={(e) => setMontantTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte"
            />
            <p className="mt-1 text-xs opacity-75">
              Le stade de financement se déduit du ticket — les fonds aiment les montants qui
              rentrent dans leurs cases.
            </p>
          </div>

          {montant > 0 && stade === null && (
            <p className="border-l-4 border-tampon bg-tampon/10 px-3 py-2 text-sm">
              Aucun guichet d'investissement ne correspond à ce ticket. Revoyez le montant :
              trop petit pour les uns, trop grand pour les autres.
            </p>
          )}

          {stade !== null && bornes !== null && (
            <>
              <p className="text-sm">
                <span className="libelle-cerfa font-semibold">Stade : </span>
                <span className="chiffres">{stade}</span>
                {' — '}préférence de liquidation {bornes.liquidationPreference}×
                {bornes.boardSeat ? ', siège au conseil exigé' : ', pas de siège au conseil'}.
              </p>

              <Curseur
                libelle="Valorisation pré-money proposée"
                bornes={{
                  min: bornes.valoPreMin,
                  max: bornes.valoPreMax,
                  pas: pasValo,
                  defaut: bornes.valoPreMin,
                }}
                valeur={preMoneyBornee}
                onChange={setPreMoney}
                formater={(valeur) => FORMAT_EURO_COMPACT.format(valeur)}
                aide="La fourchette est celle du marché : en dehors, le moteur ramènera votre proposition dedans."
              />

              {previsualisation !== null && (
                <div className="border-2 border-dashed border-trait p-3 text-sm" data-testid="previsualisation-dilution">
                  <p className="libelle-cerfa mb-1 font-semibold">
                    Prévisualisation — rien n'est signé
                  </p>
                  <p>
                    Post-money : <MontantEuro montant={previsualisation.postMoney} /> — les
                    nouveaux investisseurs prendraient{' '}
                    <span className="chiffres font-semibold">
                      {pourcentage(previsualisation.pctNouveauxInvestisseurs)}
                    </span>{' '}
                    du capital ; il vous resterait{' '}
                    <span className="chiffres font-semibold">
                      {pourcentage(partFondateur(previsualisation.capTable))}
                    </span>
                    .
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onLever({ montant, preMoney: preMoneyBornee })
                    onFermer()
                  }}
                  className="border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
                >
                  Signer la term sheet
                </button>
                {onNegocier !== undefined && stade !== 'IPO' && (
                  <button
                    type="button"
                    onClick={() => {
                      onNegocier({ montant, preMoney: preMoneyBornee })
                      onFermer()
                    }}
                    className="libelle-cerfa border-2 border-texte bg-carte px-4 py-2 text-sm font-semibold hover:bg-texte/10"
                  >
                    Négocier avec le fonds
                  </button>
                )}
              </div>
              <p className="text-xs opacity-70">
                L'encaissement et la dilution seront actés à la clôture du mois — aucune banque
                ne vire un vendredi soir.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function CapTableVue({
  capTable,
  caAnnuel,
  leveeEnAttente,
  onLever,
  onAnnulerLevee,
  onNegocier,
}: CapTableVueProps) {
  const [modaleOuverte, setModaleOuverte] = useState(false)

  const descriptionParts = capTable.parts
    .map((part) => `${part.nom} ${pourcentage(part.pct)}`)
    .join(', ')

  return (
    <Carte numero="CADRE 9" libelle="Table de capitalisation">
      <div
        role="img"
        aria-label={`Répartition du capital : ${descriptionParts}`}
        className="mb-3 flex h-8 w-full overflow-hidden border-2 border-texte"
      >
        {capTable.parts.map((part) => (
          <div
            key={part.id}
            className={`${TEINTES_ROLE[part.role]} border-r border-texte last:border-r-0`}
            style={{ width: `${part.pct * 100}%` }}
          />
        ))}
      </div>

      <ul className="mb-4 flex flex-col gap-1.5">
        {capTable.parts.map((part) => (
          <li key={part.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-3 w-3 shrink-0 border border-texte ${TEINTES_ROLE[part.role]}`}
              />
              <span className="truncate">
                {part.nom}{' '}
                <span className="libelle-cerfa opacity-75">({LIBELLES_ROLE[part.role]})</span>
              </span>
            </span>
            <span className="chiffres shrink-0 font-semibold">{pourcentage(part.pct)}</span>
          </li>
        ))}
      </ul>

      {leveeEnAttente !== null ? (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> levée de{' '}
            <MontantEuro montant={leveeEnAttente.montant} /> à{' '}
            <MontantEuro montant={leveeEnAttente.preMoney} /> pré-money — signature à la clôture
            du mois.
          </p>
          <button
            type="button"
            onClick={onAnnulerLevee}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler cette levée
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setModaleOuverte(true)}
          className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10"
        >
          Lever des fonds
        </button>
      )}

      {modaleOuverte && (
        <ModaleLevee
          capTable={capTable}
          caAnnuel={caAnnuel}
          onLever={onLever}
          onFermer={() => setModaleOuverte(false)}
          {...(onNegocier !== undefined ? { onNegocier } : {})}
        />
      )}
    </Carte>
  )
}
