// Curseur administratif : un libellé, une valeur formatée en chiffres monospace, une glissière
// bornée et ses bornes affichées. Toute la sémantique passe par <label>/<input type="range">.

import { useId } from 'react'
import type { Bornes } from './brouillon'

export interface CurseurProps {
  libelle: string
  bornes: Bornes
  valeur: number
  onChange(valeur: number): void
  formater(valeur: number): string
  aide?: string
}

export function Curseur({ libelle, bornes, valeur, onChange, formater, aide }: CurseurProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {libelle}
        </label>
        <output htmlFor={id} className="chiffres text-base font-bold">
          {formater(valeur)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={bornes.min}
        max={bornes.max}
        step={bornes.pas}
        value={valeur}
        onChange={(evenement) => onChange(Number(evenement.target.value))}
        className="w-full accent-marianne"
      />
      <div className="flex justify-between text-xs opacity-70">
        <span className="chiffres">{formater(bornes.min)}</span>
        <span className="chiffres">{formater(bornes.max)}</span>
      </div>
      {aide !== undefined && <p className="text-sm leading-relaxed opacity-75">{aide}</p>}
    </div>
  )
}
