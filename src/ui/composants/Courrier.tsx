// Courrier administratif — le format de tous les événements du jeu : en-tête
// expéditeur, objet passé au surligneur, corps du pli, puis pièces jointes
// éventuelles (boutons de réponse, tampons…).

import type { ReactNode } from 'react'

export interface CourrierProps {
  expediteur: string
  titre: string
  corps: string
  enfants?: ReactNode
}

export function Courrier({ expediteur, titre, corps, enfants }: CourrierProps) {
  return (
    <article className="pli border border-trait bg-carte p-4 text-texte">
      <header className="mb-3 border-b border-dashed border-trait pb-2">
        <p className="libelle-cerfa text-xs opacity-75">Expéditeur</p>
        <p className="font-display text-base font-bold">{expediteur}</p>
      </header>
      <h3 className="mb-2 font-corps text-base font-bold">
        <span className="font-normal opacity-75">Objet : </span>
        <span className="surligne">{titre}</span>
      </h3>
      <p className="whitespace-pre-line text-sm leading-relaxed">{corps}</p>
      {enfants !== undefined && <div className="mt-4">{enfants}</div>}
    </article>
  )
}
