// @vitest-environment jsdom
// UI des succès et du tutoriel (P8) — coach contextuel (bulle papier ancrée [data-tutoriel],
// DECOUVERTE uniquement, skip définitif confirmé), toasts de déblocage (tampon SUCCÈS,
// empilables, auto-escamotés), vitrine des décorations à l'accueil (par acte, verrouillés
// grisés, secrets en « ??? »), badge x/N et section « Succès de la run » en fin de partie.
// Les textes attendus viennent des fichiers de DONNÉES (SEQUENCE_TUTORIEL, ACHIEVEMENTS) —
// jamais recopiés ; la partie d'intégration passe par le VRAI store (moteur réel, R2).

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { clear } from 'idb-keyval'
import type { ReactNode } from 'react'
import App from '../../src/App'
import { ACHIEVEMENTS } from '../../src/data/achievements'
import { CODEX } from '../../src/data/codex'
import { SEQUENCE_TUTORIEL } from '../../src/data/tutoriel'
import { creerPartie } from '../../src/engine/sim/init'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { Difficulte, EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { chargerMetaProfil } from '../../src/store/meta'
import { useGameStore } from '../../src/store/gameStore'
import { ToastsSucces, TOAST_SUCCES_DUREE_MS } from '../../src/ui/composants/ToastsSucces'
import { Accueil } from '../../src/ui/ecrans/Accueil'
import { FinDeRun } from '../../src/ui/ecrans/FinDeRun'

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

// ————————————————————————— Fabriques —————————————————————————

function configPartie(difficulte: Difficulte, seed = 20260710): CreerPartieInput {
  return {
    seed,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Cabinet des Décorations',
    statut: 'MICRO',
    difficulte,
    modeRun: 'SPRINT',
  }
}

/** État de fin de Sprint (mois 61) pour l'écran FIN — mêmes conventions que app.test.tsx. */
function etatFinDeSprint(): EtatPartie {
  const etat = creerPartie({ ...configPartie('REALISTE'), statut: 'SASU' })
  etat.meta = { ...etat.meta, mois: 61, moisCalendaire: 1, annee: 2031 }
  return etat
}

/** Rapport mensuel minimal (mêmes conventions que tests/ui/p7.test.tsx). */
function rapportTest(surcharge: Partial<RapportMensuel> = {}): RapportMensuel {
  return {
    mois: 1,
    moisCalendaire: 1,
    annee: 2026,
    caFacture: 4_000,
    ventesUnites: 10,
    encaissements: [],
    decaissements: [],
    totalEncaissements: 0,
    totalDecaissements: 0,
    tresoDebut: 9_000,
    tresoFin: 9_600,
    partMarche: 0.04,
    carnetCommandesUnites: 0,
    bfr: 0,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
    ...surcharge,
  }
}

function etapeParId(id: string) {
  const etape = SEQUENCE_TUTORIEL.find((e) => e.id === id)
  if (etape === undefined) throw new Error(`Étape inconnue : ${id}`)
  return etape
}

function bulle(): HTMLElement {
  return screen.getByTestId('bulle-tutoriel')
}

const PROPS_ACCUEIL = {
  onNouvellePartie: () => {},
  onCharger: () => {},
  slots: [],
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
  localStorage.clear()
})

afterEach(cleanup)

// ————————————————————————— Tutoriel — coach contextuel —————————————————————————

describe('Coach du tutoriel — première run DECOUVERTE', () => {
  it('bulle au premier tour : role=status, texte de l’étape, compteur, ancre du bandeau posée, non bloquante', () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    render(<App />)

    const coach = bulle()
    expect(coach).toHaveAttribute('role', 'status')
    expect(within(coach).getByText(etapeParId('tuto/cockpit').texte)).toBeInTheDocument()
    expect(within(coach).getByText(`2/${SEQUENCE_TUTORIEL.length}`)).toBeInTheDocument()
    expect(within(coach).getByRole('button', { name: 'Compris' })).toBeInTheDocument()
    expect(within(coach).getByRole('button', { name: 'Passer le tutoriel' })).toBeInTheDocument()
    // L'ancre symbolique est posée sur le bandeau KPI (cible de l'étape).
    expect(document.querySelector('[data-tutoriel="cockpit/bandeau-kpi"]')).not.toBeNull()
    // Non-intrusif : aucun overlay — le bouton FIN DU MOIS reste actionnable.
    expect(screen.getByRole('button', { name: /Fin du mois/i })).toBeEnabled()
  })

  it('« Compris » déroule la chorégraphie du mois 1 : bannette puis FIN DU MOIS (parapheur et échéance URSSAF sans objet, sautés)', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    render(<App />)

    fireEvent.click(within(bulle()).getByRole('button', { name: 'Compris' }))
    await waitFor(() =>
      expect(within(bulle()).getByText(etapeParId('tuto/bannette').texte)).toBeInTheDocument(),
    )
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Compris' }))
    // Mois 1 : parapheur vide et aucune échéance URSSAF — la séquence saute en avant
    // (design du store), la bulle suivante s'amarre au bouton FIN DU MOIS.
    await waitFor(() =>
      expect(within(bulle()).getByText(etapeParId('tuto/fin-de-mois').texte)).toBeInTheDocument(),
    )
    expect(document.querySelector('[data-tutoriel="cockpit/bouton-fin-du-mois"]')).not.toBeNull()
  })

  it('le lien codex de l’étape ouvre la fiche qui porte les vrais chiffres (R-P)', () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    render(<App />)

    const etape = etapeParId('tuto/cockpit')
    expect(etape.codexId).toBeDefined()
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Consulter la fiche du codex' }))
    const codex = screen.getByRole('dialog', { name: "Permis d'entreprendre" })
    expect(within(codex).getByText(CODEX[etape.codexId!].titre)).toBeInTheDocument()
  })

  it('phase 0 : la bulle « bienvenue » s’amarre au volet 1 de l’assistant de création', () => {
    useGameStore.getState().allerA('CREATION')
    render(<App />)

    expect(within(bulle()).getByText(etapeParId('tuto/bienvenue').texte)).toBeInTheDocument()
    expect(document.querySelector('[data-tutoriel="creation/volet-1"]')).not.toBeNull()
  })

  it('toutes les ancres du cockpit sont posées (bandeau, bannette, parapheur, échéancier, bouton, rapport, codex)', () => {
    useGameStore.setState({ etat: creerPartie(configPartie('REALISTE')), ecran: 'COCKPIT' })
    render(<App />)
    for (const cible of [
      'cockpit/bandeau-kpi',
      'cockpit/bannette',
      'cockpit/parapheur',
      'cockpit/echeancier',
      'cockpit/bouton-fin-du-mois',
      'cockpit/rapport',
      'cockpit/codex',
    ]) {
      expect(document.querySelector(`[data-tutoriel="${cible}"]`)).not.toBeNull()
    }
  })

  it('JAMAIS hors DECOUVERTE : aucune bulle en REALISTE ni en CAUCHEMAR', () => {
    for (const difficulte of ['REALISTE', 'CAUCHEMAR'] as const) {
      useGameStore.setState(useGameStore.getInitialState(), true)
      useGameStore.getState().nouvellePartie(configPartie(difficulte))
      render(<App />)
      expect(screen.queryByTestId('bulle-tutoriel')).toBeNull()
      cleanup()
    }
  })

  it('skip DÉFINITIF : confirmation en deux temps, persisté dans la méta, plus jamais de bulle', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    render(<App />)

    // Premier clic : confirmation — « Continuer le tutoriel » fait machine arrière.
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Passer le tutoriel' }))
    expect(within(bulle()).getByText(/définitif/)).toBeInTheDocument()
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Continuer le tutoriel' }))
    expect(within(bulle()).queryByText(/définitif/)).toBeNull()
    expect(screen.getByTestId('bulle-tutoriel')).toBeInTheDocument()

    // Second passage : confirmation assumée — la bulle disparaît pour toujours.
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Passer le tutoriel' }))
    fireEvent.click(within(bulle()).getByRole('button', { name: 'Passer définitivement' }))
    await waitFor(() => expect(screen.queryByTestId('bulle-tutoriel')).toBeNull())
    expect(useGameStore.getState().metaProfil.tutorielFait).toBe(true)
    await waitFor(async () => expect((await chargerMetaProfil()).tutorielFait).toBe(true))

    // Nouvelle run DECOUVERTE : le coach ne revient pas.
    cleanup()
    useGameStore.getState().quitterVersAccueil()
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE', 7))
    render(<App />)
    expect(screen.queryByTestId('bulle-tutoriel')).toBeNull()
  })
})

// ————————————————————————— Succès — toasts de déblocage —————————————————————————

describe('Toasts de succès', () => {
  it('au déblocage : tampon SUCCÈS + titre du fichier de données, empilables, fermables un à un', () => {
    render(<ToastsSucces />)
    act(() => {
      useGameStore.setState({
        dernierRapport: rapportTest({ achievements: ['premier-euro', 'premier-benefice'] }),
      })
    })

    const toastEuro = screen.getByTestId('toast-succes-premier-euro')
    expect(toastEuro).toHaveAttribute('role', 'status')
    expect(within(toastEuro).getByText('SUCCÈS')).toBeInTheDocument()
    expect(within(toastEuro).getByText('Premier euro')).toBeInTheDocument()
    // Empilable : le second toast est là aussi.
    expect(screen.getByTestId('toast-succes-premier-benefice')).toBeInTheDocument()

    fireEvent.click(
      within(toastEuro).getByRole('button', { name: 'Fermer la notification : Premier euro' }),
    )
    expect(screen.queryByTestId('toast-succes-premier-euro')).toBeNull()
    expect(screen.getByTestId('toast-succes-premier-benefice')).toBeInTheDocument()
  })

  it('auto-escamoté après TOAST_SUCCES_DUREE_MS, sans intervention', () => {
    vi.useFakeTimers()
    try {
      render(<ToastsSucces />)
      act(() => {
        useGameStore.setState({ dernierRapport: rapportTest({ achievements: ['premier-euro'] }) })
      })
      expect(screen.getByTestId('toast-succes-premier-euro')).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(TOAST_SUCCES_DUREE_MS + 50)
      })
      expect(screen.queryByTestId('toast-succes-premier-euro')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('un rapport sans succès (rechargé d’une sauvegarde) ne produit aucun toast', () => {
    render(<ToastsSucces />)
    act(() => {
      useGameStore.setState({ dernierRapport: rapportTest() })
    })
    expect(screen.queryByText('SUCCÈS')).toBeNull()
  })
})

// ————————————————————————— Succès — vitrine de l'accueil —————————————————————————

describe('Vitrine des décorations (accueil)', () => {
  it('badge x/N discret + vitrine par acte : débloqué plein, verrouillé grisé, secret en « ??? »', () => {
    render(<Accueil {...PROPS_ACCUEIL} succesDebloques={['premier-euro']} />)

    expect(screen.getByTestId('badge-succes')).toHaveTextContent(`1/${ACHIEVEMENTS.length}`)
    expect(screen.getByText('Acte I — Le créateur')).toBeInTheDocument()
    expect(screen.getByText('Acte V — La multinationale')).toBeInTheDocument()

    // Débloqué : titre, description et tampon OBTENU.
    const debloque = screen.getByTestId('succes-premier-euro')
    expect(within(debloque).getByText('Premier euro')).toBeInTheDocument()
    expect(within(debloque).getByText('OBTENU')).toBeInTheDocument()
    expect(debloque.className).not.toContain('opacity-50')

    // Verrouillé (non secret) : visible mais grisé, sans tampon.
    const verrouille = screen.getByTestId('succes-premier-benefice')
    expect(within(verrouille).getByText('Premier bénéfice')).toBeInTheDocument()
    expect(within(verrouille).queryByText('OBTENU')).toBeNull()
    expect(verrouille.className).toContain('opacity-50')

    // Secrets verrouillés : « ??? », le greffe n'en dira pas plus.
    for (const idSecret of ['taxe-doffice', 'forteresse', 'raye-de-la-carte']) {
      const secret = screen.getByTestId(`succes-${idSecret}`)
      expect(within(secret).getByText('???')).toBeInTheDocument()
      expect(within(secret).getByText(/Succès secret/)).toBeInTheDocument()
    }
  })

  it('un secret débloqué se révèle (titre et description)', () => {
    render(<Accueil {...PROPS_ACCUEIL} succesDebloques={['taxe-doffice']} />)
    const secret = screen.getByTestId('succes-taxe-doffice')
    expect(within(secret).getByText(`Taxé d'office`)).toBeInTheDocument()
    expect(within(secret).queryByText('???')).toBeNull()
    expect(within(secret).getByText('OBTENU')).toBeInTheDocument()
  })

  it('sans méta fournie (composant pur) : ni badge ni vitrine — l’accueil historique est intact', () => {
    render(<Accueil {...PROPS_ACCUEIL} />)
    expect(screen.queryByTestId('badge-succes')).toBeNull()
    expect(screen.queryByText('Tableau des décorations')).toBeNull()
  })
})

// ————————————————————————— Succès — fin de run —————————————————————————

describe('FinDeRun — « Succès de la run »', () => {
  it('liste les succès débloqués pendant la run (tampon SUCCÈS + titre + description)', () => {
    useGameStore.setState({ etat: etatFinDeSprint(), ecran: 'FIN' })
    render(<FinDeRun succesDeLaRun={['premier-cerfa', 'ligne-darrivee']} />)

    const cerfa = screen.getByTestId('succes-run-premier-cerfa')
    expect(within(cerfa).getByText('Premier Cerfa')).toBeInTheDocument()
    expect(screen.getByTestId('succes-run-ligne-darrivee')).toHaveTextContent(`Ligne d'arrivée`)
  })

  it('aucun succès : le repli pince-sans-rire, jamais de cadre vide', () => {
    useGameStore.setState({ etat: etatFinDeSprint(), ecran: 'FIN' })
    render(<FinDeRun />)
    expect(screen.getByText(/Aucun succès débloqué pendant cette run/)).toBeInTheDocument()
  })
})

// ————————————————————————— Intégration — la boucle réelle —————————————————————————

describe('Intégration store → toasts → fin de run', () => {
  it('une run DECOUVERTE réelle débloque ses premiers succès : toast au cockpit, méta enrichie, section en FIN', async () => {
    useGameStore.getState().nouvellePartie(configPartie('DECOUVERTE'))
    // Le coach est passé (persisté) : on isole les toasts — le skip est couvert plus haut.
    await useGameStore.getState().passerTutoriel()
    render(<App />)

    let succesDuMois: string[] = []
    for (let mois = 1; mois <= 12 && succesDuMois.length === 0; mois++) {
      await act(async () => {
        await useGameStore.getState().finDuMois({})
      })
      succesDuMois = useGameStore.getState().dernierRapport?.achievements ?? []
    }
    expect(succesDuMois.length).toBeGreaterThan(0)

    // Toast à l'écran pour chaque succès du mois, titre du fichier de données.
    for (const id of succesDuMois) {
      const definition = ACHIEVEMENTS.find((succes) => succes.id === id)
      expect(definition).toBeDefined()
      expect(screen.getByTestId(`toast-succes-${id}`)).toHaveTextContent(definition!.titre)
    }
    // La méta-progression les porte (le store a persisté — couvert par tests/store/meta).
    expect(useGameStore.getState().metaProfil.achievements).toEqual(
      expect.arrayContaining(succesDuMois),
    )

    // Écran FIN : la section « Succès de la run » liste ce que l'App a accumulé.
    act(() => {
      useGameStore.setState({ ecran: 'FIN' })
    })
    for (const id of succesDuMois) {
      expect(screen.getByTestId(`succes-run-${id}`)).toBeInTheDocument()
    }
  })
})
