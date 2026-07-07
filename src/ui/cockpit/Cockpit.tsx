// LE COCKPIT — l'écran de jeu principal : bandeau KPI collant, bannette du courrier,
// rapport du mois, échéancier, relevé de trésorerie, panneau des décisions et bouton
// « FIN DU MOIS ». Mobile-first : une colonne ≤ 640 px, trois zones en desktop.
// Dès l'acte III (acteCourant ≥ 3), un onglet « Direction » s'ouvre : organigramme,
// politiques de délégation, dialogue NAO et table de capitalisation. Les décisions de
// direction s'empilent dans un PARAPHEUR local et partent avec la clôture du mois.
// Toute donnée affichée vient de l'état ou des fonctions PURES du moteur (projectionTreso,
// echeancesDuMois, calculerBFR, acteCourant…) — l'UI n'invente ni ne recalcule rien (R1/R2).

import { useState } from 'react'
import { ARCHETYPES } from '../../data/archetypes'
import { capTableInitiale } from '../../engine/finance/equity'
import { calculerBFR, projectionTreso } from '../../engine/finance/bfr'
import { echeancesDuMois } from '../../engine/finance/cashflow'
import type { Politiques } from '../../engine/org/policies'
import { acteCourant, effectifTotal } from '../../engine/sim/acte'
import type { DecisionsMensuelles, EtatPartie } from '../../engine/sim/state'
import { useGameStore } from '../../store/gameStore'
import { GestionSauvegardes } from '../ecrans/GestionSauvegardes'
import { BandeauKPI } from './BandeauKPI'
import { Bannette } from './Bannette'
import { CapTableVue } from './CapTableVue'
import { DialogueNAO } from './DialogueNAO'
import { Echeancier } from './Echeancier'
import { GraphiqueTreso } from './GraphiqueTreso'
import { Organigramme, LIBELLES_POSTES } from './Organigramme'
import { PanneauDecisions } from './PanneauDecisions'
import { PolitiquesDelegation } from './PolitiquesDelegation'
import { RapportDuMois } from './RapportDuMois'
import { FORMAT_EURO, pourcentage } from './formats'
import { Carte } from '../composants/Carte'

const NB_MOIS_PROJECTION = 3
/** Défauts d'affichage du formulaire d'embauche si l'archétype est introuvable (design UI). */
const POSTE_EMBAUCHE_DEFAUT = 'Employé polyvalent'
const BRUT_EMBAUCHE_SECOURS = 2_000
/** Climat social affiché quand l'état ne le porte pas encore — défaut documenté du contrat
 *  d'état (state.ts : « absent = défaut 70 »), constante de design, pas une valeur légale. */
const CLIMAT_SOCIAL_DEFAUT_AFFICHAGE = 70
/** Part de CA marketing proposée par défaut dans le volet politiques (design UI). */
const MARKETING_PCT_DEFAUT = 0.05

type Onglet = 'GUICHET' | 'DIRECTION'

/** Le parapheur de direction : les décisions d'acte III en attente de la clôture du mois. */
type DecisionsDirection = Pick<
  DecisionsMensuelles,
  'embaucheDirecteur' | 'politiques' | 'delegationActive' | 'propositionNAO' | 'leveeDeFonds'
>

/** Défauts d'affichage du volet politiques quand l'état n'en porte pas encore (design UI). */
function politiquesParDefaut(etat: EtatPartie): Politiques {
  return {
    pricing: 'MARCHE',
    recrutementCibleETP: Math.round(effectifTotal(etat)),
    marketingPctCA: MARKETING_PCT_DEFAUT,
    distributionDividendes: 'AUCUNE',
  }
}

/** Récapitulatif du parapheur — libellés de présentation des décisions en attente. */
function lignesParapheur(direction: DecisionsDirection): string[] {
  const lignes: string[] = []
  if (direction.embaucheDirecteur !== undefined) {
    lignes.push(`Recrutement — ${LIBELLES_POSTES[direction.embaucheDirecteur.poste]}`)
  }
  if (direction.politiques !== undefined || direction.delegationActive !== undefined) {
    lignes.push(
      `Politiques de délégation — exécution ${direction.delegationActive === true ? 'déléguée' : 'reprise en main'}`,
    )
  }
  if (direction.propositionNAO !== undefined) {
    lignes.push(
      `Proposition NAO — ${pourcentage(direction.propositionNAO.augmentation)} et ` +
        `${Math.round(direction.propositionNAO.prime).toLocaleString('fr-FR')} € de prime`,
    )
  }
  if (direction.leveeDeFonds !== undefined) {
    lignes.push(`Levée de fonds — ${FORMAT_EURO.format(direction.leveeDeFonds.montant)}`)
  }
  return lignes
}

export function Cockpit() {
  const etat = useGameStore((s) => s.etat)
  const dernierRapport = useGameStore((s) => s.dernierRapport)
  const reponsesEnAttente = useGameStore((s) => s.reponsesEnAttente)
  const finDuMois = useGameStore((s) => s.finDuMois)
  const repondreEvenement = useGameStore((s) => s.repondreEvenement)
  const quitterVersAccueil = useGameStore((s) => s.quitterVersAccueil)
  const [registreOuvert, setRegistreOuvert] = useState(false)
  const [onglet, setOnglet] = useState<Onglet>('GUICHET')
  const [direction, setDirection] = useState<DecisionsDirection>({})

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
  const acte = acteCourant(etat)
  const ongletActif: Onglet = acte >= 3 ? onglet : 'GUICHET'
  const parapheur = lignesParapheur(direction)

  async function cloturer(decisions: DecisionsMensuelles): Promise<void> {
    // Le parapheur de direction part avec les décisions du guichet, puis se vide.
    await finDuMois({ ...decisions, ...direction })
    setDirection({})
  }

  const classeOnglet = (actif: boolean): string =>
    `libelle-cerfa border-2 px-4 py-2 text-sm font-semibold ${
      actif
        ? 'border-marianne bg-marianne text-white'
        : 'border-texte bg-carte text-texte hover:bg-texte/10'
    }`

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
        direction={
          acte >= 3
            ? {
                masseSalarialeAnnee: etat.compteurs.masseSalarialeAnnee ?? 0,
                caFactureAnnee: etat.compteurs.caFactureAnnee,
                climatSocial: etat.climatSocial ?? CLIMAT_SOCIAL_DEFAUT_AFFICHAGE,
              }
            : null
        }
        onOuvrirSauvegardes={() => setRegistreOuvert(true)}
      />

      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-4 px-4 py-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          {acte >= 3 && (
            <div role="tablist" aria-label="Volets du cockpit" className="flex gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={ongletActif === 'GUICHET'}
                onClick={() => setOnglet('GUICHET')}
                className={classeOnglet(ongletActif === 'GUICHET')}
              >
                Guichet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ongletActif === 'DIRECTION'}
                onClick={() => setOnglet('DIRECTION')}
                className={classeOnglet(ongletActif === 'DIRECTION')}
              >
                Direction
              </button>
            </div>
          )}

          {ongletActif === 'GUICHET' ? (
            <>
              <Bannette
                attentes={etat.evenementsEnAttente}
                reponses={reponsesEnAttente}
                onRepondre={repondreEvenement}
              />
              <RapportDuMois rapport={dernierRapport} />
              <Echeancier echeances={echeances} bfr={bfr} />
              <GraphiqueTreso historique={etat.historique} />
            </>
          ) : (
            <>
              <Organigramme
                nomEntreprise={etat.entreprise.nom}
                directeurs={etat.directeurs ?? []}
                candidats={etat.candidatsDirecteursDuMois ?? []}
                recrutementEnAttente={direction.embaucheDirecteur ?? null}
                onRecruter={(poste, candidatId) =>
                  setDirection((d) => ({ ...d, embaucheDirecteur: { poste, candidatId } }))
                }
                onAnnulerRecrutement={() =>
                  setDirection(({ embaucheDirecteur: _retire, ...reste }) => reste)
                }
              />
              <PolitiquesDelegation
                politiques={direction.politiques ?? etat.politiques ?? politiquesParDefaut(etat)}
                delegationActive={
                  direction.delegationActive ?? etat.delegationActive ?? false
                }
                onChanger={(politiques, delegationActive) =>
                  setDirection((d) => ({ ...d, politiques, delegationActive }))
                }
              />
              {etat.naoEnCours !== undefined && (
                <DialogueNAO
                  nao={etat.naoEnCours}
                  moisCourant={etat.meta.mois}
                  propositionEnAttente={direction.propositionNAO ?? null}
                  onProposer={(proposition) =>
                    setDirection((d) => ({ ...d, propositionNAO: proposition }))
                  }
                  onRetirer={() =>
                    setDirection(({ propositionNAO: _retire, ...reste }) => reste)
                  }
                />
              )}
              <CapTableVue
                capTable={etat.capTable ?? capTableInitiale(etat.entreprise.nom)}
                // Référence de valo retenue par le moteur à la clôture (turnResolver) :
                // dernier exercice clos, à défaut le cumul de l'année — pure présentation.
                caAnnuel={Math.max(etat.compteurs.caN1, etat.compteurs.caFactureAnnee)}
                leveeEnAttente={direction.leveeDeFonds ?? null}
                onLever={(demande) => setDirection((d) => ({ ...d, leveeDeFonds: demande }))}
                onAnnulerLevee={() =>
                  setDirection(({ leveeDeFonds: _retire, ...reste }) => reste)
                }
              />
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-36">
          {parapheur.length > 0 && (
            <Carte libelle="Parapheur de direction" className="border-marianne">
              <ul className="flex flex-col gap-1 text-sm" aria-label="Décisions de direction en attente">
                {parapheur.map((ligne) => (
                  <li key={ligne} className="flex items-start gap-2">
                    <span aria-hidden="true" className="chiffres shrink-0">
                      ✓
                    </span>
                    <span>{ligne}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs opacity-70">
                Ces décisions seront signées avec la clôture du mois.
              </p>
            </Carte>
          )}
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
            onFinDuMois={cloturer}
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
