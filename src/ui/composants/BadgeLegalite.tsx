// Badge « Score Légalité » (0-100) — pastille administrative : vert dossier conforme
// au-dessus de 80, surligneur entre 50 et 80, rouge tampon en dessous de 50.
// Les seuils sont purement visuels (aucune valeur légale — règles R1/R2).

export interface BadgeLegaliteProps {
  score: number
  className?: string
}

function teinteBadge(score: number): string {
  if (score > 80) return 'bg-valide text-white'
  if (score >= 50) return 'bg-surligneur text-encre'
  return 'bg-tampon text-white'
}

export function BadgeLegalite({ score, className = '' }: BadgeLegaliteProps) {
  const borne = Math.min(100, Math.max(0, Math.round(score)))
  return (
    <span
      className={`inline-flex items-center gap-2 border-2 border-texte px-2.5 py-1 ${teinteBadge(borne)} ${className}`.trim()}
    >
      <span className="libelle-cerfa text-xs font-semibold">Score Légalité</span>
      <span className="chiffres text-sm font-semibold">{borne}/100</span>
    </span>
  )
}
