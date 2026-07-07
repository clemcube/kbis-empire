// @vitest-environment jsdom
// Écran d'accueil — composant pur (zéro store) : titre, pitch, deux boutons,
// liste des sauvegardes et mention réglementaire façon Cerfa.

import { afterEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Accueil, type SlotAccueil } from '../../src/ui/ecrans/Accueil'

afterEach(cleanup)

const SLOTS_EXEMPLE: SlotAccueil[] = [
  { slot: 'slot1', present: true, mois: 42, nomEntreprise: 'Boulangerie Martin' },
  { slot: 'slot2', present: false, mois: null, nomEntreprise: null },
  { slot: 'autosave', present: false, mois: null, nomEntreprise: null },
]

function rendreAccueil(surcharges?: Partial<Parameters<typeof Accueil>[0]>) {
  const props = {
    onNouvellePartie: vi.fn(),
    onCharger: vi.fn(),
    slots: SLOTS_EXEMPLE,
    ...surcharges,
  }
  return { props, ...render(<Accueil {...props} />) }
}

describe('Accueil', () => {
  it('affiche le titre massif « KBIS : EMPIRE » et le pitch mois 1 → mois 300', () => {
    rendreAccueil()
    expect(screen.getByRole('heading', { level: 1, name: 'KBIS : EMPIRE' })).toBeInTheDocument()
    expect(screen.getByText(/guichet INPI/)).toBeInTheDocument()
    expect(screen.getByText(/comptes consolidés/)).toBeInTheDocument()
  })

  it('déclenche onNouvellePartie au clic sur « Nouvelle partie »', () => {
    const { props } = rendreAccueil()
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }))
    expect(props.onNouvellePartie).toHaveBeenCalledTimes(1)
    expect(props.onCharger).not.toHaveBeenCalled()
  })

  it('déclenche onCharger au clic sur « Charger une partie »', () => {
    const { props } = rendreAccueil()
    fireEvent.click(screen.getByRole('button', { name: 'Charger une partie' }))
    expect(props.onCharger).toHaveBeenCalledTimes(1)
    expect(props.onNouvellePartie).not.toHaveBeenCalled()
  })

  it('liste les sauvegardes : dossier occupé avec nom et mois, emplacements vides signalés', () => {
    const { container } = rendreAccueil()
    expect(container.textContent).toContain('Boulangerie Martin')
    expect(container.textContent).toContain('mois 42')
    expect(container.textContent).toContain('Sauvegarde automatique')
    expect(container.textContent).toContain('Emplacement vide — aucun dossier déposé')
  })

  it('signale une liste de slots vide sans planter', () => {
    rendreAccueil({ slots: [] })
    expect(
      screen.getByText(/Aucun emplacement de sauvegarde n'a été présenté au guichet/),
    ).toBeInTheDocument()
  })

  it('porte la mention réglementaire de bas de page', () => {
    rendreAccueil()
    expect(
      screen.getByText(
        'Formulaire n° 2026-KBIS-01 — La Direction générale du Jeu vous remercie de votre coopération.',
      ),
    ).toBeInTheDocument()
  })
})
