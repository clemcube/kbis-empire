// Carte « formulaire Cerfa » : un cadre administratif avec coin numéroté optionnel
// et libellé en petites capitales. C'est la brique de mise en page de tout le cockpit.
// Variante `repliable` (densité, DA-LISIBILITE §5) : le cadre devient un <details> stylé —
// déplié par défaut à partir de 768 px, replié en dessous (mobile-first, un focal par écran).

import { useState } from 'react'
import type { ReactNode } from 'react'

export interface CarteProps {
  /** Numéro de cadre façon Cerfa (ex. « CADRE 3 »), affiché dans le coin supérieur droit. */
  numero?: string
  /** Libellé administratif du cadre, en petites capitales. */
  libelle?: string
  children?: ReactNode
  className?: string
  /** Cadre SECONDAIRE repliable : replié par défaut sous 768 px, dépliable partout. */
  repliable?: boolean
  /** Pastille de résumé visible même cadre replié (ex. « 2 alertes ») — `alerte` la passe
   *  au rouge tampon (réservé aux vraies alertes). */
  pastille?: { texte: string; alerte?: boolean } | null
  /** P8 — ancre symbolique du tutoriel (CibleTutoriel) : rendue en [data-tutoriel], la bulle
   *  du coach s'y amarre. Purement décoratif pour le reste du monde. */
  ancreTutoriel?: string
}

/** Seuil mobile de la spec (breakpoint md Tailwind) — pur confort d'affichage. */
const REQUETE_ECRAN_LARGE = '(min-width: 768px)'

function ouvertParDefaut(): boolean {
  // jsdom et vieux navigateurs sans matchMedia : on déplie (comportement historique).
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia(REQUETE_ECRAN_LARGE).matches
}

export function Carte({
  numero,
  libelle,
  children,
  className = '',
  repliable = false,
  pastille = null,
  ancreTutoriel,
}: CarteProps) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut)

  if (!repliable) {
    return (
      <section
        data-tutoriel={ancreTutoriel}
        className={`feuille relative border border-trait bg-carte p-4 text-texte ${className}`}
      >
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

  // Le <section> reste l'enveloppe (sémantique et sélecteurs stables), le <details> replie.
  return (
    <section
      data-tutoriel={ancreTutoriel}
      className={`feuille relative border border-trait bg-carte text-texte ${className}`}
    >
      {numero !== undefined && (
        <span className="chiffres pointer-events-none absolute right-2 top-2 border border-trait px-1.5 py-0.5 text-[0.65rem] leading-none opacity-60">
          {numero}
        </span>
      )}
      <details open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)} className="group">
        <summary className="flex cursor-pointer list-none items-baseline gap-2 p-4 pb-3 pr-16 [&::-webkit-details-marker]:hidden [&::marker]:content-none">
          <span aria-hidden="true" className="chiffres shrink-0 text-sm group-open:hidden">
            ▸
          </span>
          <span aria-hidden="true" className="chiffres hidden shrink-0 text-sm group-open:inline">
            ▾
          </span>
          <h3 className="libelle-cerfa text-sm font-semibold">{libelle}</h3>
          {pastille !== null && (
            <span
              className={`libelle-cerfa shrink-0 px-1.5 text-xs font-bold ${
                pastille.alerte === true ? 'bg-tampon text-white' : 'bg-surligneur text-encre'
              }`}
            >
              {pastille.texte}
            </span>
          )}
        </summary>
        <div className="border-t border-dashed border-trait p-4">{children}</div>
      </details>
    </section>
  )
}
