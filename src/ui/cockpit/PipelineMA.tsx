// Pipeline M&A (acte IV) — les dossiers de cibles à l'étude (etat.ciblesMA) : prix demandé,
// EBITDA annuel, due diligence budgétée, offre ferme avec earn-out optionnel et financement
// par LBO (levier borné par les bornes de marché GROWTH_2026.lbo — R1). Les squelettes CACHÉS
// ne sont jamais affichés (c'est le jeu) ; les squelettes RÉVÉLÉS par l'audit sont repris des
// alertes de la dernière clôture (retour du moteur, pure présentation). Toutes les décisions
// partent au parapheur : négociation, closing et GAP sont exécutés par le moteur (R1/R2).

import { useState } from 'react'
import { GROWTH_2026 } from '../../data/growth2026'
import type { CibleMA } from '../../engine/group/manda'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'

export interface PipelineMAProps {
  cibles: CibleMA[]
  /** Une dette senior court déjà : le moteur refuse un second LBO tant qu'elle vit. */
  lboDejaEnCours: boolean
  /** Alertes de la dernière clôture — seuls les retours d'audit y sont repris (présentation). */
  alertesDuMois: string[]
  ddEnAttente: { cibleId: string; budget: number } | null
  offreEnAttente: { cibleId: string; montant: number; earnOutPct?: number } | null
  lboEnAttente: { cibleId: string; levier: number } | null
  onLancerDD: (demande: { cibleId: string; budget: number }) => void
  onAnnulerDD: () => void
  onFaireOffre: (
    offre: { cibleId: string; montant: number; earnOutPct?: number },
    lbo: { levier: number } | null,
  ) => void
  onAnnulerOffre: () => void
}

/** Plafond d'affichage de l'earn-out (DESIGN UI) — aligné sur le clamp moteur de
 *  negocierAcquisition (EARN_OUT_PCT_MAX = 50 % du prix) : au-delà, le moteur rognerait. */
const EARN_OUT_PCT_MAX_AFFICHAGE = 50
/** Préfixe des retours d'audit dans les alertes moteur — filtre de présentation. */
const PREFIXE_ALERTE_AUDIT = 'Due diligence —'

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

function DossierCible({
  cible,
  lboDejaEnCours,
  ddEnAttente,
  offreEnAttente,
  lboEnAttente,
  onLancerDD,
  onAnnulerDD,
  onFaireOffre,
  onAnnulerOffre,
}: {
  cible: CibleMA
  lboDejaEnCours: boolean
  ddEnAttente: { cibleId: string; budget: number } | null
  offreEnAttente: { cibleId: string; montant: number; earnOutPct?: number } | null
  lboEnAttente: { cibleId: string; levier: number } | null
  onLancerDD: (demande: { cibleId: string; budget: number }) => void
  onAnnulerDD: () => void
  onFaireOffre: (
    offre: { cibleId: string; montant: number; earnOutPct?: number },
    lbo: { levier: number } | null,
  ) => void
  onAnnulerOffre: () => void
}) {
  // Bornes de marché du levier LBO — LUES dans la donnée (R1), affichées et appliquées à la
  // saisie ; le moteur re-clampe de toute façon (structurerLBO).
  const [levierMin = 0, levierMax = 0] = GROWTH_2026.lbo.levierEbitda

  const [budgetTexte, setBudgetTexte] = useState('0')
  const [montantTexte, setMontantTexte] = useState(String(Math.round(cible.prixDemande)))
  const [earnOutTexte, setEarnOutTexte] = useState('0')
  const [financerParLBO, setFinancerParLBO] = useState(false)
  const [levierTexte, setLevierTexte] = useState(String(levierMin))

  const ddAuParapheur = ddEnAttente !== null && ddEnAttente.cibleId === cible.id
  const offreAuParapheur = offreEnAttente !== null && offreEnAttente.cibleId === cible.id
  const lboAuParapheur = lboEnAttente !== null && lboEnAttente.cibleId === cible.id

  const deposerOffre = (): void => {
    const montant = nombreOuZero(montantTexte)
    // Garde de saisie alignée sur le clamp moteur (earn-out ≤ 50 % du prix, fraction de 1).
    const earnOutPct =
      Math.min(EARN_OUT_PCT_MAX_AFFICHAGE, Math.max(0, nombreOuZero(earnOutTexte))) / 100
    const levier = Math.min(levierMax, Math.max(levierMin, nombreOuZero(levierTexte)))
    onFaireOffre(
      { cibleId: cible.id, montant, ...(earnOutPct > 0 ? { earnOutPct } : {}) },
      financerParLBO && !lboDejaEnCours ? { levier } : null,
    )
  }

  return (
    <li className="flex flex-col gap-3 border-2 border-trait bg-carte p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-display text-base font-bold">{cible.nom}</p>
        <p className="text-sm">
          <span className="libelle-cerfa opacity-75">Prix demandé : </span>
          <MontantEuro montant={cible.prixDemande} className="font-semibold" />
        </p>
      </div>
      <p className="text-sm">
        <span className="libelle-cerfa opacity-75">EBITDA annuel déclaré : </span>
        <MontantEuro montant={cible.ebitdaAnnuel} />
        <span className="opacity-70"> — déclaré par le vendeur, d'où l'audit.</span>
      </p>

      <div className="flex flex-col gap-1 border-t border-dashed border-trait pt-3">
        <label htmlFor={`dd-budget-${cible.id}`} className="libelle-cerfa text-xs font-semibold">
          Budget d'audit (€) — {cible.nom}
        </label>
        <div className="flex gap-2">
          <input
            id={`dd-budget-${cible.id}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={budgetTexte}
            onChange={(e) => setBudgetTexte(e.target.value)}
            className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() => onLancerDD({ cibleId: cible.id, budget: nombreOuZero(budgetTexte) })}
            disabled={ddAuParapheur}
            aria-label={`Lancer la due diligence — ${cible.nom}`}
            className="libelle-cerfa shrink-0 border-2 border-texte bg-carte px-2.5 py-1.5 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Due diligence
          </button>
        </div>
        <p className="text-xs opacity-75">
          Plus le budget est épais, plus les squelettes sortent des placards avant la
          signature. Un audit gratuit entend surtout des rumeurs.
        </p>
      </div>

      {ddAuParapheur && ddEnAttente !== null && (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> due diligence
            sur {cible.nom} pour <MontantEuro montant={ddEnAttente.budget} /> — le rapport
            d'audit tombera avec la clôture du mois.
          </p>
          <button
            type="button"
            onClick={onAnnulerDD}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler cet audit
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-dashed border-trait pt-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`offre-montant-${cible.id}`}
              className="libelle-cerfa text-xs font-semibold"
            >
              Montant de l'offre (€) — {cible.nom}
            </label>
            <input
              id={`offre-montant-${cible.id}`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={montantTexte}
              onChange={(e) => setMontantTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`offre-earnout-${cible.id}`}
              className="libelle-cerfa text-xs font-semibold"
            >
              Earn-out (% du prix, optionnel) — {cible.nom}
            </label>
            <input
              id={`offre-earnout-${cible.id}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={EARN_OUT_PCT_MAX_AFFICHAGE}
              step={1}
              value={earnOutTexte}
              onChange={(e) => setEarnOutTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
            />
            <p className="text-xs opacity-75">
              0 à {EARN_OUT_PCT_MAX_AFFICHAGE} % du prix différés — le cédant reste motivé,
              votre trésorerie respire.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={financerParLBO && !lboDejaEnCours}
              disabled={lboDejaEnCours}
              onChange={(e) => setFinancerParLBO(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#000091]"
            />
            <span>
              <span className="font-semibold">Financer par LBO</span> — une dette senior est
              tirée au closing sur l'EBITDA de la cible.
              {lboDejaEnCours && (
                <span className="opacity-75">
                  {' '}
                  Indisponible : une dette senior court déjà, le pool bancaire ne fait pas
                  crédit sur crédit.
                </span>
              )}
            </span>
          </label>
          {financerParLBO && !lboDejaEnCours && (
            <div className="ml-6 flex flex-col gap-1">
              <label
                htmlFor={`lbo-levier-${cible.id}`}
                className="libelle-cerfa text-xs font-semibold"
              >
                Levier (× EBITDA) — {cible.nom}
              </label>
              <input
                id={`lbo-levier-${cible.id}`}
                type="number"
                inputMode="decimal"
                min={levierMin}
                max={levierMax}
                step={0.1}
                value={levierTexte}
                onChange={(e) => setLevierTexte(e.target.value)}
                className="chiffres w-full max-w-40 border-2 border-texte bg-carte px-2 py-1.5 text-sm"
              />
              <p className="text-xs opacity-75">
                Levier borné entre{' '}
                <span className="chiffres">{levierMin.toLocaleString('fr-FR')}</span> et{' '}
                <span className="chiffres">{levierMax.toLocaleString('fr-FR')}</span> ×
                l'EBITDA (bornes de marché) — le pool bancaire ramènera tout excès dedans.
              </p>
            </div>
          )}
        </div>

        {offreAuParapheur && offreEnAttente !== null ? (
          <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
            <p>
              <span className="libelle-cerfa font-semibold">Au parapheur :</span> offre ferme
              de <MontantEuro montant={offreEnAttente.montant} /> sur {cible.nom}
              {offreEnAttente.earnOutPct !== undefined &&
                ` (earn-out ${Math.round(offreEnAttente.earnOutPct * 100)} % du prix)`}
              {lboAuParapheur &&
                lboEnAttente !== null &&
                ` — financée par LBO, levier ${lboEnAttente.levier.toLocaleString('fr-FR')} × EBITDA`}
              . Négociation et closing à la clôture du mois.
            </p>
            <button
              type="button"
              onClick={onAnnulerOffre}
              className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
            >
              Annuler cette offre
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={deposerOffre}
            disabled={offreEnAttente !== null}
            aria-label={`Faire une offre — ${cible.nom}`}
            className="self-start border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Faire une offre
          </button>
        )}
        {offreEnAttente !== null && !offreAuParapheur && (
          <p className="text-xs opacity-75">
            Une offre est déjà au parapheur sur un autre dossier — une seule offre ferme par
            mois, le notaire n'a que deux mains.
          </p>
        )}
      </div>
    </li>
  )
}

export function PipelineMA({
  cibles,
  lboDejaEnCours,
  alertesDuMois,
  ddEnAttente,
  offreEnAttente,
  lboEnAttente,
  onLancerDD,
  onAnnulerDD,
  onFaireOffre,
  onAnnulerOffre,
}: PipelineMAProps) {
  // Retours d'audit de la dernière clôture — texte moteur repris tel quel (présentation).
  const retoursAudit = alertesDuMois.filter((alerte) => alerte.startsWith(PREFIXE_ALERTE_AUDIT))

  return (
    <Carte numero="CADRE 12" libelle="Pipeline M&A — cibles à l'étude">
      {cibles.length === 0 ? (
        <p className="text-sm opacity-75">
          Aucun dossier à l'étude. Les banquiers d'affaires connaissent votre adresse — les
          cibles arrivent par la bannette, ou d'elles-mêmes quand le marché sent l'argent.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {cibles.map((cible) => (
            <DossierCible
              key={cible.id}
              cible={cible}
              lboDejaEnCours={lboDejaEnCours}
              ddEnAttente={ddEnAttente}
              offreEnAttente={offreEnAttente}
              lboEnAttente={lboEnAttente}
              onLancerDD={onLancerDD}
              onAnnulerDD={onAnnulerDD}
              onFaireOffre={onFaireOffre}
              onAnnulerOffre={onAnnulerOffre}
            />
          ))}
        </ul>
      )}

      {retoursAudit.length > 0 && (
        <div className="mt-3 border-t border-dashed border-trait pt-3">
          <p className="libelle-cerfa mb-1 text-sm font-semibold">
            Retours d'audit — dernière clôture
          </p>
          <ul className="flex flex-col gap-1 text-sm" aria-label="Squelettes révélés par l'audit">
            {retoursAudit.map((retour) => (
              <li key={retour} className="border-l-4 border-surligneur bg-surligneur/20 px-3 py-1.5">
                {retour}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-xs opacity-70">
        Rappel de place : une offre trop en dessous du prix demandé revient signée « sans
        rapport avec la qualité de l'actif ». Le cédant a sa fierté, et un autre acheteur.
      </p>
    </Carte>
  )
}
