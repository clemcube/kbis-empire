// Carte « formulaire Cerfa » : un cadre administratif avec coin numéroté optionnel
// et libellé en petites capitales. C'est la brique de mise en page de tout le cockpit.

import type { ReactNode } from 'react'

export interface CarteProps {
  /** Numéro de cadre façon Cerfa (ex. « CADRE 3 »), affiché dans le coin supérieur droit. */
  numero?: string
  /** Libellé administratif du cadre, en petites capitales. */
  libelle?: string
  children?: ReactNode
  className?: string
}

export function Carte({ numero, libelle, children, className = '' }: CarteProps) {
  return (
    <section className={`feuille relative border border-trait bg-carte p-4 text-texte ${className}`}>
      {numero !== undefined && (
        <span className="chiffres absolute right-2 top-2 border border-trait px-1.5 py-0.5 text-[0.65rem] leading-none opacity-60">
          {numero}
        </span>
      )}
      {libelle !== undefined && (
        <h3 className="libelle-cerfa mb-3 border-b border-dashed border-trait pb-1.5 pr-16 text-sm font-semibold">
          {libelle}
        </h3>
      )}
      {children}
    </section>
  )
}
