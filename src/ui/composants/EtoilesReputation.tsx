// Réputation de l'entreprise sur 5 étoiles, au demi-point près. La valeur affichée
// vient du moteur ; l'UI se contente de la borner à [0 ; 5] pour l'affichage.
// Le libellé est paramétrable (« Compétence » pour les directeurs de l'acte III).

export interface EtoilesReputationProps {
  valeur: number
  /** Préfixe du libellé accessible — « Réputation » par défaut. */
  libelle?: string
  className?: string
}

const INDICES_ETOILES = [0, 1, 2, 3, 4] as const

export function EtoilesReputation({
  valeur,
  libelle: prefixe = 'Réputation',
  className = '',
}: EtoilesReputationProps) {
  const bornee = Math.min(5, Math.max(0, valeur))
  const demies = Math.round(bornee * 2) / 2
  const libelle = `${prefixe} : ${demies.toLocaleString('fr-FR')} sur 5`

  return (
    <span role="img" aria-label={libelle} className={`inline-flex text-xl leading-none ${className}`.trim()}>
      {INDICES_ETOILES.map((i) => {
        const pleine = demies >= i + 1
        const demie = !pleine && demies >= i + 0.5
        return (
          <span key={i} aria-hidden="true" className="relative inline-block">
            <span className={pleine ? 'etoile text-surligneur' : 'text-texte/30'}>★</span>
            {demie && (
              <span className="etoile absolute inset-y-0 left-0 w-1/2 overflow-hidden text-surligneur">
                ★
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
