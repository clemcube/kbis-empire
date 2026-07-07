// Tampon encreur — la signature visuelle du jeu : chaque décision est frappée
// (« DÉPOSÉ », « PAYÉ », « EMBAUCHÉ »…). Animation de frappe ~400 ms, désactivée
// sous prefers-reduced-motion (onFini est alors appelé immédiatement).

import { useEffect } from 'react'

export interface TamponProps {
  libelle: string
  onFini?: () => void
}

function mouvementReduit(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function Tampon({ libelle, onFini }: TamponProps) {
  useEffect(() => {
    if (mouvementReduit()) onFini?.()
  }, [])

  return (
    <span
      role="status"
      aria-live="polite"
      onAnimationEnd={() => onFini?.()}
      className="tampon-anime inline-block rotate-[-8deg] select-none border-4 border-double border-tampon px-4 py-1.5 font-display text-lg font-extrabold uppercase tracking-[0.18em] text-tampon"
    >
      {libelle}
    </span>
  )
}
