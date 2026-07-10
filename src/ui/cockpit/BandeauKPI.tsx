// Bandeau KPI du cockpit — l'en-tête d'imprimé fiscal, collé en haut de l'écran :
// mois courant, trésorerie (le chiffre qui décide de tout), CA du mois, réputation,
// énergie du dirigeant et Score Légalité. Composant PUR : il affiche ce que le moteur
// a retourné, sans jamais recalculer un montant (règle R2).

import { BadgeLegalite } from '../composants/BadgeLegalite'
import { EtoilesReputation } from '../composants/EtoilesReputation'
import { JaugeEnergie } from '../composants/JaugeEnergie'
import { MontantEuro } from '../composants/MontantEuro'
import { libelleMoisJeu, pourcentage } from './formats'

/** KPI de direction (acte III) : cumuls annuels du moteur (compteurs) et climat social. */
export interface KpiDirection {
  /** Masse salariale brute cumulée sur l'année civile (compteurs.masseSalarialeAnnee). */
  masseSalarialeAnnee: number
  /** CA facturé cumulé sur l'année civile (compteurs.caFactureAnnee). */
  caFactureAnnee: number
  /** Climat social 0-100 porté par l'état. */
  climatSocial: number
}

export interface BandeauKPIProps {
  moisCalendaire: number
  annee: number
  moisDeJeu: number
  treso: number
  /** Trois trésoreries projetées par projectionTreso (moteur) — jamais calculées ici. */
  projection3Mois: number[]
  caDuMois: number | null
  reputation: number
  energie: number
  scoreLegalite: number
  /** Renseigné uniquement en acte ≥ 3 — les KPI de direction restent invisibles avant. */
  direction?: KpiDirection | null
  onOuvrirSauvegardes: () => void
  /** P7 — ouvre le codex « Permis d'entreprendre » (fiches pédagogiques hors jeu). */
  onOuvrirCodex?: () => void
}

export function BandeauKPI({
  moisCalendaire,
  annee,
  moisDeJeu,
  treso,
  projection3Mois,
  caDuMois,
  reputation,
  energie,
  scoreLegalite,
  direction = null,
  onOuvrirSauvegardes,
  onOuvrirCodex,
}: BandeauKPIProps) {
  return (
    <header
      data-tutoriel="cockpit/bandeau-kpi"
      className="sticky top-0 z-30 border-b-2 border-trait bg-fond/95 backdrop-blur"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
            {libelleMoisJeu(moisCalendaire, annee, moisDeJeu)}
          </h1>
          <div className="flex shrink-0 flex-wrap justify-end gap-2">
            {onOuvrirCodex !== undefined && (
              <button
                type="button"
                data-tutoriel="cockpit/codex"
                onClick={onOuvrirCodex}
                className="libelle-cerfa border border-trait bg-carte px-2.5 py-1 text-sm font-semibold hover:bg-texte/10"
              >
                Permis d'entreprendre
              </button>
            )}
            <button
              type="button"
              onClick={onOuvrirSauvegardes}
              className="libelle-cerfa border border-trait bg-carte px-2.5 py-1 text-sm font-semibold hover:bg-texte/10"
            >
              Registre des sauvegardes
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <p className="libelle-cerfa text-xs font-semibold opacity-75">Trésorerie</p>
            <MontantEuro montant={treso} className="text-2xl font-semibold sm:text-3xl" />
            <p className="text-sm opacity-90">
              <span className="libelle-cerfa">Projection 3 mois : </span>
              {projection3Mois.map((montant, i) => (
                <span key={i}>
                  <MontantEuro montant={montant} className="text-sm" />
                  {i < projection3Mois.length - 1 ? ' → ' : ''}
                </span>
              ))}
            </p>
          </div>

          <div>
            <p className="libelle-cerfa text-xs font-semibold opacity-75">CA facturé du mois</p>
            {caDuMois === null ? (
              <p className="chiffres text-lg">— (premier mois en cours)</p>
            ) : (
              <MontantEuro montant={caDuMois} className="text-lg" />
            )}
          </div>

          <div>
            <p className="libelle-cerfa text-xs font-semibold opacity-75">Réputation</p>
            <EtoilesReputation valeur={reputation} />
          </div>

          <div>
            <p className="libelle-cerfa text-xs font-semibold opacity-75">Énergie du dirigeant</p>
            <JaugeEnergie valeur={energie} />
          </div>

          {direction !== null && (
            <>
              <div>
                <p className="libelle-cerfa text-xs font-semibold opacity-75">Masse sal. / CA</p>
                {/* Σ de présentation : ratio de deux cumuls annuels du moteur — aucun calcul légal. */}
                <p className="chiffres text-lg">
                  {direction.caFactureAnnee > 0
                    ? pourcentage(direction.masseSalarialeAnnee / direction.caFactureAnnee)
                    : '— (exercice vierge)'}
                </p>
              </div>

              <div>
                <p className="libelle-cerfa text-xs font-semibold opacity-75">Climat social</p>
                <JaugeEnergie valeur={direction.climatSocial} libelle="Climat social" />
              </div>
            </>
          )}

          <BadgeLegalite score={scoreLegalite} className="self-center" />
        </div>
      </div>
    </header>
  )
}
