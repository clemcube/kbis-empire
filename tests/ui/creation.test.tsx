// @vitest-environment jsdom
// Wizard de création (Phase 0) — parcours des 7 volets jusqu'à nouvellePartie, comparatif des
// 6 statuts (meilleure ligne surlignée), alerte ARE « maintien intégral », bornes LÉGALES du
// prêt d'honneur, refus bancaire affiché AVANT la création, plan d'affaires appliqué à l'état.

import { afterEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { AssistantCreation } from '../../src/ui/creation/AssistantCreation'
import { useGameStore } from '../../src/store/gameStore'
import { ARCHETYPES } from '../../src/data/archetypes'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'

const nouvellePartieReelle = useGameStore.getState().nouvellePartie

const EURO = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

afterEach(() => {
  cleanup()
  useGameStore.setState({
    nouvellePartie: nouvellePartieReelle,
    etat: null,
    ecran: 'ACCUEIL',
    dernierRapport: null,
    tamponEnCours: null,
    reponsesEnAttente: {},
  })
})

function continuer(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Volet suivant' }))
}

function choisirCarte(nom: RegExp): void {
  fireEvent.click(screen.getByRole('button', { name: nom }))
}

function reglerCurseur(libelle: RegExp, valeur: number): void {
  fireEvent.change(screen.getByLabelText(libelle), { target: { value: String(valeur) } })
}

interface OptionsParcours {
  profil?: RegExp
  archetype?: RegExp
  /** Libellé du statut à retenir au volet 4 (ex. « SASU (IS) », « Micro-entreprise »). */
  statut?: string
}

/** Avance le wizard jusqu'au volet demandé, avec des choix par défaut sûrs. */
function allerAuVolet(cible: number, options: OptionsParcours = {}): void {
  choisirCarte(options.profil ?? /Salarié en double vie/)
  if (cible <= 1) return
  continuer()
  choisirCarte(options.archetype ?? /Conseil B2B/)
  if (cible <= 2) return
  continuer()
  if (cible <= 3) return
  continuer()
  if (cible <= 4) return
  const bouton = screen.getAllByRole('button', {
    name: `Choisir ${options.statut ?? 'SASU (IS)'}`,
  })[0]
  if (bouton === undefined) throw new Error('Bouton de choix de statut introuvable au volet 4.')
  fireEvent.click(bouton)
  continuer()
  if (cible <= 5) return
  continuer()
  if (cible <= 6) return
  continuer()
}

describe('AssistantCreation — parcours du formulaire 2026-KBIS-02', () => {
  it('volet 1 : quatre profils de fondateur, champ ARE révélé par le profil demandeur d’emploi', () => {
    render(<AssistantCreation />)
    expect(
      screen.getByRole('heading', { level: 1, name: /Volet 1\/7 — Situation du déclarant/ }),
    ).toBeInTheDocument()
    expect(screen.getAllByTestId('carte-profil')).toHaveLength(4)
    expect(screen.queryByLabelText(/Allocation journalière/)).toBeNull()

    choisirCarte(/Demandeur d.emploi indemnisé/)
    expect(screen.getByLabelText(/Allocation journalière/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Mois de droits restants/)).toBeInTheDocument()
  })

  it('volet 2 : les 12 archétypes de la table de design, tous nommés', () => {
    const { container } = render(<AssistantCreation />)
    allerAuVolet(2)
    const archetypes = Object.values(ARCHETYPES)
    expect(archetypes).toHaveLength(12)
    expect(screen.getAllByTestId('carte-archetype')).toHaveLength(12)
    for (const archetype of archetypes) {
      expect(container.textContent).toContain(archetype.nom)
    }
  })

  it('volet 3 : segments réels de l’archétype et encart BFR pour les délais B2B', () => {
    const { container } = render(<AssistantCreation />)
    allerAuVolet(3, { archetype: /Food-truck/ })
    expect(container.textContent).toContain('Traiteur pour entreprises')
    expect(container.textContent).toContain('à 30 jours')
    expect(container.textContent).toContain('besoin en fonds de roulement')
  })

  it('volet 4 : le tableau comparatif affiche 6 statuts et surligne le meilleur au Surligneur', () => {
    render(<AssistantCreation />)
    allerAuVolet(4)
    const table = screen.getByRole('table')
    // 1 ligne d'en-tête + 6 lignes de statuts
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    const badges = within(table).getAllByText('Recommandé')
    expect(badges).toHaveLength(1)
    const ligneMeilleure = badges[0]?.closest('tr')
    expect(ligneMeilleure?.className).toContain('bg-surligneur')
    // Version mobile : 6 cartes empilées portant les mêmes données
    expect(screen.getAllByTestId('carte-statut')).toHaveLength(6)
  })

  it('volet 5 : profil ARE + rémunération 0 → l’alerte « maintien intégral » du simulateur est reprise', () => {
    const { container } = render(<AssistantCreation />)
    allerAuVolet(5, { profil: /Demandeur d.emploi indemnisé/, statut: 'SASU (IS)' })
    expect(container.textContent).toContain('maintien intégral')
  })

  it('volet 6 : les bornes du prêt d’honneur affichées viennent de LEGAL_FR_2026.aidesCreateur', () => {
    const { container } = render(<AssistantCreation />)
    allerAuVolet(6)
    fireEvent.click(screen.getByRole('radio', { name: /Prêt d.honneur/ }))
    const { min, max } = LEGAL_FR_2026.aidesCreateur.pretHonneur
    expect(container.textContent).toContain(EURO.format(min))
    expect(container.textContent).toContain(EURO.format(max))
  })

  it('volet 6 : un prêt bancaire hors des clous est refusé AVANT la création, motif du moteur affiché', () => {
    const { container } = render(<AssistantCreation />)
    allerAuVolet(6, { profil: /Étudiant-entrepreneur/ })
    reglerCurseur(/Apport versé/, 0)
    fireEvent.click(screen.getByRole('radio', { name: /Prêt bancaire/ }))
    expect(container.textContent).toContain('Refusé')
    expect(container.textContent).toContain('Apport insuffisant')
    expect(container.textContent).toContain('partira sans ce financement')
  })

  it('parcours complet : « Déposer le dossier » appelle nouvellePartie avec la configuration choisie', () => {
    const espionNouvellePartie = vi.fn()
    useGameStore.setState({ nouvellePartie: espionNouvellePartie })
    render(<AssistantCreation />)
    allerAuVolet(7, { profil: /Cadre licencié/, archetype: /Conseil B2B/, statut: 'SASU (IS)' })

    fireEvent.change(screen.getByLabelText(/Nom de l.entreprise/), {
      target: { value: 'Bureau des Légendes' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Déposer le dossier' }))

    expect(espionNouvellePartie).toHaveBeenCalledTimes(1)
    const config = espionNouvellePartie.mock.calls[0]?.[0] as Record<string, unknown>
    expect(config).toMatchObject({
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Bureau des Légendes',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'SPRINT',
    })
    expect(typeof config['seed']).toBe('number')
    // Apport du cadre licencié (9 000 €) net des frais d'immatriculation SASU (> 0 €)
    expect(config['apportInitial']).toBeGreaterThan(0)
    expect(config['apportInitial']).toBeLessThan(9_000)
    expect(config['pretInitial']).toBeUndefined()
  })

  it('le bouton « Déposer le dossier » reste verrouillé tant que la dénomination est vide', () => {
    render(<AssistantCreation />)
    allerAuVolet(7)
    const bouton = screen.getByRole('button', { name: 'Déposer le dossier' })
    expect(bouton).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Nom de l.entreprise/), {
      target: { value: 'Cabinet Sans Nom' },
    })
    expect(bouton).toBeEnabled()
  })

  it('intégration réelle : le plan d’affaires et la situation ARE sont appliqués à l’état créé', () => {
    render(<AssistantCreation />)
    allerAuVolet(5, {
      profil: /Demandeur d.emploi indemnisé/,
      archetype: /Food-truck/,
      statut: 'Micro-entreprise',
    })
    reglerCurseur(/Prix de vente de départ/, 14)
    reglerCurseur(/Budget marketing mensuel initial/, 300)
    continuer()
    continuer()
    fireEvent.change(screen.getByLabelText(/Nom de l.entreprise/), {
      target: { value: 'La Plancha Républicaine' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Déposer le dossier' }))

    const store = useGameStore.getState()
    expect(store.ecran).toBe('COCKPIT')
    expect(store.tamponEnCours).toBe('DÉPOSÉ')
    expect(store.etat?.entreprise.nom).toBe('La Plancha Républicaine')
    expect(store.etat?.entreprise.statut).toBe('MICRO')
    expect(store.etat?.entreprise.prixVente).toBe(14)
    expect(store.etat?.entreprise.budgetMarketing).toBe(300)
    expect(store.etat?.fondateur.remunerationMensuelle).toBe(0)
    // Maintien de l'ARE : la situation déclarée au volet 1 (défauts) est transmise au moteur
    expect(store.etat?.fondateur.areAllocationJournaliere).toBe(45)
    expect(store.etat?.fondateur.areMoisRestants).toBe(18)
  })

  it('la navigation arrière conserve les choix déjà cochés', () => {
    render(<AssistantCreation />)
    choisirCarte(/Étudiant-entrepreneur/)
    continuer()
    choisirCarte(/Food-truck/)
    fireEvent.click(screen.getByRole('button', { name: 'Volet précédent' }))
    expect(
      screen.getByRole('heading', { level: 1, name: /Volet 1\/7/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Étudiant-entrepreneur/, pressed: true }),
    ).toBeInTheDocument()
    continuer()
    expect(
      screen.getByRole('button', { name: /Food-truck/, pressed: true }),
    ).toBeInTheDocument()
  })
})
