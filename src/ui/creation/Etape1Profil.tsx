// Volet 1/7 — Situation du déclarant : quatre profils de fondateur. Le profil ARE révèle
// la saisie de l'allocation journalière et des mois de droits (situation personnelle du
// joueur, pas un barème) — le moteur consommera ces valeurs mois par mois.

import { Carte } from '../composants/Carte'
import { Curseur } from './Curseur'
import { euros } from './formats'
import {
  LISTE_PROFILS,
  bornesAllocationARE,
  bornesMoisDroits,
  type BrouillonCreation,
  type ProfilFondateurId,
} from './brouillon'

export interface Etape1ProfilProps {
  brouillon: BrouillonCreation
  onChoisirProfil(id: ProfilFondateurId): void
  onModifier(patch: Partial<BrouillonCreation>): void
}

export function Etape1Profil({ brouillon, onChoisirProfil, onModifier }: Etape1ProfilProps) {
  const profilARE = brouillon.profilId === 'DEMANDEUR_ARE'
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        Avant toute chose, l’administration souhaite savoir <em>qui</em> prétend créer une
        entreprise. Cochez la case correspondant à votre situation — une seule, comme toujours.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {LISTE_PROFILS.map((profil) => {
          const choisi = brouillon.profilId === profil.id
          return (
            <button
              key={profil.id}
              type="button"
              data-testid="carte-profil"
              aria-pressed={choisi}
              onClick={() => onChoisirProfil(profil.id)}
              className={`flex flex-col gap-2 border-2 bg-carte p-4 text-left transition-colors ${
                choisi
                  ? 'border-marianne shadow-[0.25rem_0.25rem_0_var(--color-ombre)]'
                  : 'border-trait hover:border-texte'
              }`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="text-2xl">
                  {profil.emoji}
                </span>
                <span className="font-display text-base font-bold">{profil.titre}</span>
              </span>
              <span className="text-sm leading-relaxed opacity-90">{profil.description}</span>
              <span className="libelle-cerfa text-xs opacity-75">{profil.incidence}</span>
            </button>
          )
        })}
      </div>

      {profilARE && (
        <Carte libelle="Allocation de retour à l’emploi — situation déclarée">
          <div className="flex flex-col gap-4">
            <Curseur
              libelle="Allocation journalière nette"
              bornes={bornesAllocationARE()}
              valeur={brouillon.areAllocationJournaliere}
              onChange={(valeur) => onModifier({ areAllocationJournaliere: valeur })}
              formater={(valeur) => `${euros(valeur)} / jour`}
              aide="Le montant figure sur votre avis de situation France Travail. Le jeu vous croit sur parole — lui."
            />
            <Curseur
              libelle="Mois de droits restants"
              bornes={bornesMoisDroits()}
              valeur={brouillon.areMoisDroits}
              onChange={(valeur) => onModifier({ areMoisDroits: valeur })}
              formater={(valeur) => `${valeur} mois`}
              aide="Ces droits pourront être maintenus mois par mois, ou capitalisés en une fois (ARCE) — arbitrage au volet 6."
            />
          </div>
        </Carte>
      )}
    </div>
  )
}
