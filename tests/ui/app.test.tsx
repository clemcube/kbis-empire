// @vitest-environment jsdom
// App — routage par écran (ACCUEIL / CREATION / COCKPIT / FIN), superposition du tampon
// encreur et registre des sauvegardes depuis l'accueil. L'assistant de création est mocké
// (son contenu a ses propres tests) ; Recharts aussi (jsdom ne mesure pas les SVG).

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import App from '../../src/App'
import { creerPartie } from '../../src/engine/sim/init'
import { calculerScoreV1 } from '../../src/engine/sim/score'
import type { EtatPartie } from '../../src/engine/sim/state'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import { useGameStore } from '../../src/store/gameStore'

vi.mock('../../src/ui/creation/AssistantCreation', () => ({
  AssistantCreation: () => <div>Guichet de création — maquette de test</div>,
}))

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  LineChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Line: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  ReferenceLine: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
}))

function etatDeTest(surcharge: Partial<EtatPartie['meta']> = {}): EtatPartie {
  const etat = creerPartie({
    seed: 42,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Cabinet Témoin',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
  etat.meta = { ...etat.meta, ...surcharge }
  return etat
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

describe('App — routage par écran', () => {
  it('démarre sur l’accueil : titre massif et bouton « Nouvelle partie »', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'KBIS : EMPIRE' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nouvelle partie' })).toBeInTheDocument()
  })

  it('« Nouvelle partie » route vers l’assistant de création (écran CREATION)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }))
    expect(useGameStore.getState().ecran).toBe('CREATION')
    expect(screen.getByText('Guichet de création — maquette de test')).toBeInTheDocument()
  })

  it('écran COCKPIT : le cockpit s’affiche avec son bouton « FIN DU MOIS »', () => {
    useGameStore.setState({ etat: etatDeTest(), ecran: 'COCKPIT' })
    render(<App />)
    expect(screen.getByRole('button', { name: /Fin du mois/i })).toBeInTheDocument()
    expect(screen.getByText('Janvier 2026 — Mois 1')).toBeInTheDocument()
  })

  it('« Charger une partie » ouvre le registre des sauvegardes en modale', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Charger une partie' }))
    expect(
      await screen.findByRole('dialog', { name: 'Registre des sauvegardes' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Sauvegarde automatique')).toBeInTheDocument()
  })
})

describe('App — tampon encreur superposé', () => {
  it('affiche le tampon quand tamponEnCours est posé, en zone de statut accessible', () => {
    useGameStore.setState({ tamponEnCours: 'PAYÉ' })
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('PAYÉ')
  })
})

describe('App — fin de run', () => {
  it('liquidation judiciaire : « Radié du registre » pleine page, cause détaillée', () => {
    const etat = etatDeTest()
    etat.gameOver = 'LIQUIDATION_JUDICIAIRE'
    useGameStore.setState({ etat, ecran: 'FIN' })
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Radié du registre' })).toBeInTheDocument()
    expect(screen.getByText('Liquidation judiciaire')).toBeInTheDocument()
    expect(screen.getByText(/cessation des paiements/i)).toBeInTheDocument()
  })

  it('fin de Sprint : titre du score V1, seed affichée et statistiques de la run', () => {
    const etat = etatDeTest({ mois: 61, moisCalendaire: 1, annee: 2031 })
    useGameStore.setState({ etat, ecran: 'FIN' })
    const { titre } = calculerScoreV1(etat)
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Dossier clôturé' })).toBeInTheDocument()
    expect(screen.getByText(titre)).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('Cabinet Témoin')).toBeInTheDocument()
  })

  it('« Rejouer cette seed » relance nouvellePartie avec la même configuration', () => {
    const etat = etatDeTest({ mois: 61, moisCalendaire: 1, annee: 2031 })
    useGameStore.setState({ etat, ecran: 'FIN' })
    const nouvellePartieSpy = vi.fn((_config: CreerPartieInput) => {})
    useGameStore.setState({ nouvellePartie: nouvellePartieSpy })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Rejouer cette seed' }))
    expect(nouvellePartieSpy).toHaveBeenCalledWith({
      seed: 42,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Cabinet Témoin',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'SPRINT',
    })
  })

  it('« Nouvelle partie » depuis la fin de run route vers l’écran de création', () => {
    const etat = etatDeTest({ mois: 61, moisCalendaire: 1, annee: 2031 })
    useGameStore.setState({ etat, ecran: 'FIN' })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }))
    expect(useGameStore.getState().ecran).toBe('CREATION')
  })
})
