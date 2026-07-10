// Volet 2/7 — Nature de l'activité projetée : les 12 archétypes de src/data/archetypes.ts.
// Chaque carte affiche les données réelles de l'archétype (contrainte clé, CAPEX, marge) —
// rien n'est inventé ici, tout vient de la table de design.

import { ARCHETYPES } from '../../data/archetypes'
import { euros, pourcent } from './formats'

export interface Etape2ArchetypeProps {
  archetypeId: string | null
  onChoisir(id: string): void
}

const LISTE_ARCHETYPES = Object.values(ARCHETYPES)

export function Etape2Archetype({ archetypeId, onChoisir }: Etape2ArchetypeProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        Décrivez l’activité envisagée. L’administration accepte les rêves, à condition qu’ils
        entrent dans une des cases ci-dessous.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {LISTE_ARCHETYPES.map((archetype) => {
          const choisi = archetypeId === archetype.id
          const [capexMin, capexMax] = archetype.capexDepart
          return (
            <button
              key={archetype.id}
              type="button"
              data-testid="carte-archetype"
              aria-pressed={choisi}
              onClick={() => onChoisir(archetype.id)}
              className={`flex flex-col gap-2 border-2 bg-carte p-4 text-left transition-colors ${
                choisi
                  ? 'border-marianne shadow-[0.25rem_0.25rem_0_var(--color-ombre)]'
                  : 'border-trait hover:border-texte'
              }`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="text-2xl">
                  {archetype.emoji}
                </span>
                <span className="font-display text-base font-bold">{archetype.nom}</span>
              </span>
              <span className="text-sm leading-relaxed opacity-90">{archetype.description}</span>
              <span className="mt-auto flex flex-col gap-1 border-t border-dashed border-trait pt-2 text-sm">
                <span>
                  <span className="libelle-cerfa font-semibold">Contrainte clé : </span>
                  {archetype.contrainteCle}
                </span>
                <span className="flex flex-wrap gap-x-4">
                  <span>
                    <span className="libelle-cerfa font-semibold">Mise de départ : </span>
                    <span className="chiffres">
                      {euros(capexMin)} – {euros(capexMax)}
                    </span>
                  </span>
                  <span>
                    <span className="libelle-cerfa font-semibold">Marge brute : </span>
                    <span className="chiffres">{pourcent(archetype.margeBrute)}</span>
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
