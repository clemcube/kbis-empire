// Formats d'affichage du cockpit — libellés de mois en français et formats monétaires.
// Pure présentation : aucune valeur légale, aucun calcul de moteur (règles R1/R2).

export const MOIS_FRANCAIS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
] as const

/** « Mars 2027 — Mois 15 » : le calendrier réel d'abord, le compteur de jeu ensuite. */
export function libelleMoisJeu(moisCalendaire: number, annee: number, moisDeJeu: number): string {
  const nom = MOIS_FRANCAIS[moisCalendaire - 1] ?? `Mois calendaire ${moisCalendaire}`
  return `${nom} ${annee} — Mois ${moisDeJeu}`
}

export const FORMAT_EURO = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

/** Fraction (0,153) → pourcentage français (« 15,3 % »). Pure présentation d'une valeur moteur. */
export function pourcentage(fraction: number, decimales = 1): string {
  const nombre = (fraction * 100).toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })
  return `${nombre} %`
}

/** Format compact pour les axes de graphique (ex. « 12 k€ ») — affichage uniquement. */
export const FORMAT_EURO_COMPACT = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 1,
})
