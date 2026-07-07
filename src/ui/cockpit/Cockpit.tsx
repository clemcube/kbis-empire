// LE COCKPIT — l'écran de jeu principal : bandeau KPI collant, bannette du courrier,
// rapport du mois, échéancier, relevé de trésorerie, panneau des décisions et bouton
// « FIN DU MOIS ». Mobile-first : une colonne ≤ 640 px, trois zones en desktop.
// Toute donnée affichée vient de l'état ou des fonctions PURES du moteur (projectionTreso,
// echeancesDuMois, calculerBFR) — l'UI n'invente ni ne recalcule rien (règles R1/R2).

import { useState } from 'react'
import { ARCHETYPES } from '../../data/archetypes'
import { calculerBFR, projectionTreso } from '../../engine/finance/bfr'
import { echeancesDuMois } from '../../engine/finance/cashflow'
import { useGameStore } from '../../store/gameStore'
import { GestionSauvegardes } from '../ecrans/GestionSauvegardes'
import { BandeauKPI } from './BandeauKPI'
import { Bannette } from './Bannette'
import { Echeancier } from './Echeancier'
import { GraphiqueTreso } from './GraphiqueTreso'
import { PanneauDecisions } from './PanneauDecisions'
import { RapportDuMois } from './RapportDuMois'

const NB_MOIS_PROJECTION = 3
/** Défauts d'affichage du formulaire d'embauche si l'archétype est introuvable (design UI). */
const POSTE_EMBAUCHE_DEFAUT = 'Employé polyvalent'
const BRUT_EMBAUCHE_SECOURS = 2_000

export function Cockpit() {
  const etat = useGameStore((s) => s.etat)
  const dernierRapport = useGameStore((s) => s.dernierRapport)
  const reponsesEnAttente = useGameStore((s) => s.reponsesEnAttente)
  const finDuMois = useGameStore((s) => s.finDuMois)
  const repondreEvenement = useGameStore((s) => s.repondreEvenement)
  const quitterVersAccueil = useGameStore((s) => s.quitterVersAccueil)
  const [registreOuvert, setRegistreOuvert] = useState(false)

  if (etat === null) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 bg-fond px-4 text-texte">
        <p className="text-center">
          Aucun dossier ouvert au guichet. Le cockpit reste éteint tant que rien n'est déposé.
        </p>
        <button
          type="button"
          onClick={quitterVersAccueil}
          className="libelle-cerfa border-2 border-texte px-3 py-1.5 font-semibold hover:bg-texte/10"
        >
          Retourner à l'accueil
        </button>
      </main>
    )
  }

  const archetype = ARCHETYPES[etat.entreprise.archetypeId]
  const echeances = echeancesDuMois(etat)
  const projection = projectionTreso(etat, NB_MOIS_PROJECTION)
  const bfr = calculerBFR(etat)

  return (
    <div className="min-h-screen bg-fond text-texte">
      <BandeauKPI
        moisCalendaire={etat.meta.moisCalendaire}
        annee={etat.meta.annee}
        moisDeJeu={etat.meta.mois}
        treso={etat.treso}
        projection3Mois={projection}
        caDuMois={dernierRapport?.caFacture ?? null}
        reputation={etat.entreprise.reputation}
        energie={etat.fondateur.energie}
        scoreLegalite={etat.scoreLegalite}
        onOuvrirSauvegardes={() => setRegistreOuvert(true)}
      />

      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-4 px-4 py-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <Bannette
            attentes={etat.evenementsEnAttente}
            reponses={reponsesEnAttente}
            onRepondre={repondreEvenement}
          />
          <RapportDuMois rapport={dernierRapport} />
          <Echeancier echeances={echeances} bfr={bfr} />
          <GraphiqueTreso historique={etat.historique} />
        </div>

        <div className="min-w-0 lg:sticky lg:top-36">
          {/* key={mois} : le formulaire repart des valeurs de l'état à chaque nouveau mois. */}
          <PanneauDecisions
            key={etat.meta.mois}
            prixVenteCourant={etat.entreprise.prixVente}
            prixReference={etat.entreprise.prixReference}
            budgetMarketingCourant={etat.entreprise.budgetMarketing}
            remunerationCourante={etat.fondateur.remunerationMensuelle}
            posteEmbaucheDefaut={POSTE_EMBAUCHE_DEFAUT}
            brutEmbaucheDefaut={archetype?.brutMensuelEmbaucheDefaut ?? BRUT_EMBAUCHE_SECOURS}
            moisSuivant={etat.meta.mois + 1}
            onFinDuMois={finDuMois}
          />
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pb-6 text-xs opacity-70">
        <span>
          {etat.entreprise.nom} — dossier n° {etat.meta.seed}
        </span>
        <button
          type="button"
          onClick={quitterVersAccueil}
          className="libelle-cerfa underline underline-offset-2 hover:opacity-100"
        >
          Quitter vers l'accueil (la sauvegarde automatique veille)
        </button>
      </footer>

      {registreOuvert && <GestionSauvegardes onFermer={() => setRegistreOuvert(false)} />}
    </div>
  )
}
