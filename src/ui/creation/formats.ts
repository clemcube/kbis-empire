// Formats d'affichage fr-FR du wizard de création. L'UI formate, elle ne calcule pas (R2) :
// tout montant affiché ici provient du moteur, de LEGAL_FR_2026 ou d'un choix du joueur.

const EURO_ENTIER = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

const EURO_PRECIS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

const POURCENT = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })

const NOMBRE = new Intl.NumberFormat('fr-FR')

/** Montant arrondi à l'euro — pour les curseurs, bornes et récapitulatifs. */
export function euros(montant: number): string {
  return EURO_ENTIER.format(montant)
}

/** Montant au centime — pour les prix unitaires (un panier de boulangerie vaut 4,50 €). */
export function eurosPrecis(montant: number): string {
  return EURO_PRECIS.format(montant)
}

/** Taux fourni par le moteur (0,42 → « 42 % »). */
export function pourcent(taux: number): string {
  return POURCENT.format(taux)
}

export function nombre(valeur: number): string {
  return NOMBRE.format(valeur)
}
