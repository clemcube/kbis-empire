// Affichage monétaire réglementaire : Intl.NumberFormat fr-FR EUR, chiffres monospace
// tabulaires, montants négatifs au rouge tampon. L'UI n'arrondit ni ne calcule rien :
// elle formate ce que le moteur retourne (règle R2).

export interface MontantEuroProps {
  montant: number
  /** Affiche explicitement le signe « + » pour les montants positifs. */
  signe?: boolean
  className?: string
}

const FORMAT_EURO = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const FORMAT_EURO_SIGNE = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  signDisplay: 'exceptZero',
})

export function MontantEuro({ montant, signe = false, className = '' }: MontantEuroProps) {
  const texte = (signe ? FORMAT_EURO_SIGNE : FORMAT_EURO).format(montant)
  const teinte = montant < 0 ? 'text-tampon font-semibold' : ''
  return <span className={`chiffres ${teinte} ${className}`.trim()}>{texte}</span>
}
