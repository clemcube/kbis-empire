// Carte « Le saviez-vous ? » (P7) — le pli pédagogique de la bannette : posée par le moteur
// (rapport.saviezVous, première fois qu'une mécanique mord), rendue au surligneur pour se
// distinguer des courriers d'événements. Le texte data ne porte AUCUN chiffre légal (R2) :
// les montants exacts vivent dans la fiche codex liée — d'où le renvoi. Composant pur.

import { SAVIEZ_VOUS } from '../../data/saviezVous'
import type { CarteSaviezVous as CarteSaviezVousData } from '../../data/saviezVous'
import type { CodexId } from '../../data/codex'

const INDEX_SAVIEZ_VOUS: ReadonlyMap<string, CarteSaviezVousData> = new Map(
  SAVIEZ_VOUS.map((carte) => [carte.id, carte]),
)

export interface CarteSaviezVousProps {
  /** Id de la carte posée par le moteur (rapport.saviezVous). */
  id: string
  /** Ouvre le codex « Permis d'entreprendre » sur la fiche liée. */
  onOuvrirCodex?: (ficheId: CodexId) => void
}

export function CarteSaviezVous({ id, onOuvrirCodex }: CarteSaviezVousProps) {
  const carte = INDEX_SAVIEZ_VOUS.get(id)
  if (carte === undefined) return null

  return (
    <aside
      aria-label="Le saviez-vous ?"
      data-testid="carte-saviez-vous"
      className="border-l-8 border-surligneur bg-surligneur/15 p-4"
    >
      <p className="libelle-cerfa mb-1 text-sm font-bold">
        <span className="bg-surligneur px-1.5 py-0.5 text-encre">Le saviez-vous ?</span>
      </p>
      <p className="text-sm leading-relaxed">{carte.texte}</p>
      {carte.codexId !== undefined && onOuvrirCodex !== undefined && (
        <button
          type="button"
          onClick={() => carte.codexId !== undefined && onOuvrirCodex(carte.codexId)}
          className="libelle-cerfa mt-2 border-2 border-texte bg-carte px-2.5 py-1 text-sm font-semibold hover:bg-texte/10"
        >
          Consulter la fiche du codex
        </button>
      )}
      {carte.codexId === undefined && carte.source !== undefined && (
        <p className="mt-2 text-xs opacity-75">Source : {carte.source}</p>
      )}
    </aside>
  )
}
