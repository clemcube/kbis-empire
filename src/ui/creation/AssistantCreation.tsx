// Assistant de création (Phase 0) — « Formulaire n° 2026-KBIS-02, déclaration de création
// d'un empire » : sept volets, navigation avant/arrière, état local React. À la fin,
// useGameStore.getState().nouvellePartie(config) frappe le tampon « DÉPOSÉ ».
// R2 : toutes les valeurs légales affichées viennent du moteur (simulerStatuts,
// coutImmatriculation, evaluerDemandePret, arce) ou de LEGAL_FR_2026 — jamais de l'UI.

import { useEffect, useMemo, useState } from 'react'
import { ARCHETYPES } from '../../data/archetypes'
import { simulerStatuts, meilleurStatut } from '../../engine/legal/statusSimulator'
import type { ScenarioSimulation } from '../../engine/legal/statusSimulator'
import type { CreerPartieInput } from '../../engine/sim/init'
import { useGameStore } from '../../store/gameStore'
import { Bouton } from '../composants/Bouton'
import { Etape1Profil } from './Etape1Profil'
import { Etape2Archetype } from './Etape2Archetype'
import { Etape3Marche } from './Etape3Marche'
import { Etape4Statut } from './Etape4Statut'
import { Etape5BusinessPlan } from './Etape5BusinessPlan'
import { Etape6Financement } from './Etape6Financement'
import { Etape7Immatriculation } from './Etape7Immatriculation'
import {
  BROUILLON_INITIAL,
  PROFILS,
  bornesApport,
  bornesCA,
  bornesCharges,
  fluxDossier,
  type BrouillonCreation,
  type ProfilFondateurId,
} from './brouillon'

const NOMBRE_VOLETS = 7

const TITRES_VOLETS: readonly string[] = [
  'Situation du déclarant',
  'Nature de l’activité projetée',
  'Étude de marché sommaire',
  'Option pour un régime juridique et fiscal',
  'Plan d’affaires simplifié',
  'Plan de financement',
  'Demande d’immatriculation',
]

const VOLETS_INDEX = Array.from({ length: NOMBRE_VOLETS }, (_, i) => i + 1)

export function AssistantCreation() {
  const [volet, setVolet] = useState(1)
  const [brouillon, setBrouillon] = useState<BrouillonCreation>(BROUILLON_INITIAL)
  const signalerTutoriel = useGameStore((s) => s.signalerTutoriel)

  // P8 — tutoriel : le volet 1 à l'écran est le tout premier moment de la partie
  // (no-op si le tutoriel est fait ou qu'une étape est déjà ouverte).
  useEffect(() => {
    if (volet === 1) signalerTutoriel('PHASE0_VOLET_1')
  }, [volet, signalerTutoriel])

  const modifier = (patch: Partial<BrouillonCreation>): void => {
    setBrouillon((avant) => ({ ...avant, ...patch }))
  }

  const profil = brouillon.profilId !== null ? PROFILS[brouillon.profilId] : null
  const archetype =
    brouillon.archetypeId !== null ? (ARCHETYPES[brouillon.archetypeId] ?? null) : null

  const scenario: ScenarioSimulation | null =
    archetype !== null
      ? {
          caAnnuel: brouillon.caPrevisionnel,
          chargesAnnuelles: brouillon.chargesPrevisionnelles,
          categorieMicro: archetype.categorieMicro,
          parts: brouillon.partsFiscales,
          are: profil?.are ?? false,
          acre: brouillon.acre,
        }
      : null

  const resultats = useMemo(
    // Mémoïsé sur les hypothèses du scénario (l'objet lui-même est reconstruit à chaque rendu).
    () => (scenario !== null ? simulerStatuts(scenario) : null),
    [
      archetype?.id,
      brouillon.caPrevisionnel,
      brouillon.chargesPrevisionnelles,
      brouillon.partsFiscales,
      brouillon.acre,
      profil?.are,
    ],
  )
  const meilleur = resultats !== null ? meilleurStatut(resultats).statut : null
  const resultatChoisi =
    resultats !== null && brouillon.statutSimule !== null
      ? (resultats.find((r) => r.statut === brouillon.statutSimule) ?? null)
      : null
  const flux = fluxDossier(brouillon)

  const choisirProfil = (id: ProfilFondateurId): void => {
    const patch: Partial<BrouillonCreation> = { profilId: id, arceChoisie: false }
    if (archetype !== null) patch.apport = bornesApport(archetype, PROFILS[id]).defaut
    modifier(patch)
  }

  const choisirArchetype = (id: string): void => {
    const candidat = ARCHETYPES[id]
    if (candidat === undefined) return
    modifier({
      archetypeId: id,
      caPrevisionnel: bornesCA(candidat).defaut,
      chargesPrevisionnelles: bornesCharges(candidat).defaut,
      statutSimule: null,
      prixDepart: candidat.prixReference,
      budgetMarketing: 0,
      remunerationFondateur: 0,
      apport:
        profil !== null ? bornesApport(candidat, profil).defaut : candidat.apportInitialDefaut,
      financement: 'AUCUN',
    })
  }

  const voletValide = (): boolean => {
    switch (volet) {
      case 1:
        return brouillon.profilId !== null
      case 2:
        return brouillon.archetypeId !== null
      case 4:
        return brouillon.statutSimule !== null
      default:
        return true
    }
  }

  const deposer = (): void => {
    if (archetype === null || profil === null || flux === null) return
    const maintienARE = profil.are && !brouillon.arceChoisie
    const config: CreerPartieInput = {
      // Aléa d'interface : la seed d'une nouvelle partie peut être tirée ici (R6 n'interdit
      // Math.random que dans src/engine/ et src/data/) — elle fige ensuite tout le run.
      seed: Math.floor(Math.random() * 2_147_483_647),
      archetypeId: archetype.id,
      nomEntreprise: brouillon.nomEntreprise.trim(),
      statut: flux.statutJuridique,
      difficulte: brouillon.difficulte,
      modeRun: brouillon.modeRun,
      // Somme de flux déjà calculés par le moteur (frais du greffe, 1er versement ARCE) : le
      // prêt initial et le bonus de difficulté sont crédités par creerPartie lui-même.
      apportInitial:
        brouillon.apport + (flux.capitalArce?.versements[0] ?? 0) - flux.cout.coutTotal,
      ...(maintienARE
        ? {
            areAllocationJournaliere: brouillon.areAllocationJournaliere,
            areMoisDroits: brouillon.areMoisDroits,
          }
        : {}),
      ...(flux.pretInitial !== null ? { pretInitial: flux.pretInitial } : {}),
      // P5bis — la périodicité URSSAF choisie au volet 4 ne concerne que le régime micro.
      ...(flux.statutJuridique === 'MICRO'
        ? { periodiciteUrssaf: brouillon.periodiciteUrssaf }
        : {}),
    }
    useGameStore.getState().nouvellePartie(config)
    // Le plan d'affaires du volet 5 pré-remplit les MÊMES champs que les décisions mensuelles
    // (prixVente, budgetMarketing, remunerationFondateur) plus la situation fiscale du foyer :
    // des choix du joueur, pas des montants légaux (R2). Le moteur reste seul juge du reste.
    useGameStore.setState((etatStore) =>
      etatStore.etat === null
        ? {}
        : {
            etat: {
              ...etatStore.etat,
              entreprise: {
                ...etatStore.etat.entreprise,
                prixVente: brouillon.prixDepart,
                budgetMarketing: brouillon.budgetMarketing,
              },
              fondateur: {
                ...etatStore.etat.fondateur,
                remunerationMensuelle: brouillon.remunerationFondateur,
                partsFiscales: brouillon.partsFiscales,
              },
            },
          },
    )
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 bg-fond px-4 py-8 text-texte">
      <header>
        <p className="libelle-cerfa text-sm opacity-75">
          Formulaire n° 2026-KBIS-02 — Déclaration de création d’un empire
        </p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          Volet {volet}/{NOMBRE_VOLETS} — {TITRES_VOLETS[volet - 1]}
        </h1>
        <div aria-hidden="true" className="mt-3 flex gap-1">
          {VOLETS_INDEX.map((indice) => (
            <span
              key={indice}
              className={`h-1.5 flex-1 ${
                indice < volet
                  ? 'bg-marianne'
                  : indice === volet
                    ? 'bg-surligneur'
                    : 'bg-trait/30'
              }`}
            />
          ))}
        </div>
      </header>

      {volet === 1 && (
        <div data-tutoriel="creation/volet-1">
          <Etape1Profil
            brouillon={brouillon}
            onChoisirProfil={choisirProfil}
            onModifier={modifier}
          />
        </div>
      )}
      {volet === 2 && (
        <Etape2Archetype archetypeId={brouillon.archetypeId} onChoisir={choisirArchetype} />
      )}
      {volet === 3 && archetype !== null && <Etape3Marche archetype={archetype} />}
      {volet === 4 && archetype !== null && resultats !== null && meilleur !== null && (
        <Etape4Statut
          brouillon={brouillon}
          archetype={archetype}
          resultats={resultats}
          meilleur={meilleur}
          onModifier={modifier}
        />
      )}
      {volet === 5 && archetype !== null && profil !== null && (
        <Etape5BusinessPlan
          brouillon={brouillon}
          archetype={archetype}
          profil={profil}
          resultatChoisi={resultatChoisi}
          onModifier={modifier}
        />
      )}
      {volet === 6 && archetype !== null && profil !== null && (
        <Etape6Financement
          brouillon={brouillon}
          archetype={archetype}
          profil={profil}
          flux={flux}
          resultatChoisi={resultatChoisi}
          onModifier={modifier}
        />
      )}
      {volet === 7 && archetype !== null && flux !== null && (
        <Etape7Immatriculation
          brouillon={brouillon}
          archetype={archetype}
          flux={flux}
          onModifier={modifier}
          onDeposer={deposer}
        />
      )}

      <nav className="mt-auto flex flex-col gap-3 border-t-2 border-dashed border-trait pt-4 sm:flex-row sm:justify-between">
        {volet === 1 ? (
          <Bouton
            variante="secondaire"
            onClick={() => useGameStore.getState().allerA('ACCUEIL')}
          >
            Retour au guichet
          </Bouton>
        ) : (
          <Bouton variante="secondaire" onClick={() => setVolet((v) => Math.max(1, v - 1))}>
            Volet précédent
          </Bouton>
        )}
        {volet < NOMBRE_VOLETS && (
          <Bouton
            variante="primaire"
            disabled={!voletValide()}
            onClick={() => setVolet((v) => Math.min(NOMBRE_VOLETS, v + 1))}
          >
            Volet suivant
          </Bouton>
        )}
      </nav>

      <footer className="text-center text-sm opacity-70">
        En cas de perte du présent formulaire, recommencez tout — comme dans la vraie vie.
      </footer>
    </main>
  )
}
