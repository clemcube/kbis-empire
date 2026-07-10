// Bouton officiel du guichet — trois variantes : primaire (bleu Marianne, massif),
// secondaire (encadré sobre), danger (rouge tampon). Focus visible garanti par la
// règle :focus-visible globale (surligneur).

import type { ButtonHTMLAttributes } from 'react'

export type VarianteBouton = 'primaire' | 'secondaire' | 'danger'

export interface BoutonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBouton
}

const BASE =
  'inline-flex items-center justify-center gap-2 border-2 px-6 py-3 font-display text-base font-bold uppercase tracking-wide transition-transform duration-100 motion-reduce:transition-none active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTES: Record<VarianteBouton, string> = {
  primaire:
    'border-marianne bg-marianne text-white shadow-[0.25rem_0.25rem_0_var(--color-ombre)] hover:brightness-95',
  secondaire: 'border-texte bg-carte text-texte hover:bg-texte/10',
  danger:
    'border-tampon bg-tampon text-white shadow-[0.25rem_0.25rem_0_var(--color-ombre)] hover:brightness-95',
}

export function Bouton({ variante = 'primaire', className = '', type = 'button', ...rest }: BoutonProps) {
  return <button type={type} className={`${BASE} ${VARIANTES[variante]} ${className}`} {...rest} />
}
