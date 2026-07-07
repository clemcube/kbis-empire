// Jauge d'énergie du dirigeant (0-100) — la batterie du patron. Bornage strict :
// l'UI affiche la valeur fournie par le moteur, sans jamais la recalculer.
// Le libellé est paramétrable : la même jauge sert au climat social (acte III).

export interface JaugeEnergieProps {
  valeur: number
  /** Libellé accessible de la jauge — « Énergie du dirigeant » par défaut. */
  libelle?: string
  className?: string
}

function teinteRemplissage(valeur: number): string {
  if (valeur < 30) return 'bg-tampon'
  if (valeur < 60) return 'bg-surligneur'
  return 'bg-valide'
}

export function JaugeEnergie({
  valeur,
  libelle = 'Énergie du dirigeant',
  className = '',
}: JaugeEnergieProps) {
  const bornee = Math.min(100, Math.max(0, Math.round(valeur)))
  return (
    <div className={`flex items-center gap-2 ${className}`.trim()}>
      <div
        role="meter"
        aria-label={libelle}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={bornee}
        aria-valuetext={`${bornee} sur 100`}
        className="relative flex h-5 w-24 items-center border-2 border-texte p-0.5"
      >
        <div
          className={`h-full ${teinteRemplissage(bornee)} transition-[width] duration-300 motion-reduce:transition-none`}
          style={{ width: `${bornee}%` }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-1.5 top-1/2 h-2 w-1 -translate-y-1/2 bg-texte"
        />
      </div>
      <span aria-hidden="true" className="chiffres text-sm">
        {bornee}/100
      </span>
    </div>
  )
}
