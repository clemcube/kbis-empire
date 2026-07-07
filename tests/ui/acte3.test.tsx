// @vitest-environment jsdom
// UI acte III — l'onglet « Direction » du cockpit : organigramme, politiques de délégation,
// dialogue NAO, table de capitalisation et KPI de direction. L'état de test est construit
// par le VRAI moteur (creerPartie) puis hissé en acte III (pools ETP ≥ 50), et injecté via
// useGameStore.setState — l'UI affiche et empile des décisions, le moteur a déjà calculé.

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { creerPartie } from '../../src/engine/sim/init'
import type { DecisionsMensuelles, EtatPartie } from '../../src/engine/sim/state'
import { useGameStore } from '../../src/store/gameStore'
import { Cockpit } from '../../src/ui/cockpit/Cockpit'

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => (
    <div data-testid="recharts-conteneur">{children}</div>
  ),
  LineChart: ({ children }: { children?: ReactNode }) => (
    <div data-testid="recharts-linechart">{children}</div>
  ),
  Line: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  ReferenceLine: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
}))

function etatActe1(): EtatPartie {
  return creerPartie({
    seed: 7,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Bureau des Hypothèses',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
}

/** État d'acte III : 52 ETP en pools (≥ 50), NAO ouverte, cap table diluée, candidats du mois. */
function etatActe3(): EtatPartie {
  const etat = etatActe1()
  etat.meta = { ...etat.meta, mois: 30, moisCalendaire: 6, annee: 2028 }
  etat.salaries = []
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 40, brutMoyenMensuel: 2_400 },
    { service: 'COMMERCIAL', etp: 12, brutMoyenMensuel: 2_800 },
  ]
  etat.climatSocial = 55
  etat.compteurs.masseSalarialeAnnee = 300_000
  etat.compteurs.caFactureAnnee = 1_000_000
  etat.compteurs.caN1 = 900_000
  etat.candidatsDirecteursDuMois = [
    { id: 'cand-com-1', poste: 'COMMERCIAL', nom: 'Sonia Verdier', brutMensuel: 5_400, competence: 0.82, moisEmbauche: 0 },
    { id: 'cand-com-2', poste: 'COMMERCIAL', nom: 'Julien Castel', brutMensuel: 4_700, competence: 0.61, moisEmbauche: 0 },
    { id: 'cand-fin-1', poste: 'FINANCE', nom: 'Clara Steinmetz', brutMensuel: 6_100, competence: 0.9, moisEmbauche: 0 },
  ]
  etat.naoEnCours = {
    bornes: { augmentationMin: 0.01, augmentationMax: 0.04, primeMax: 600 },
    moisOuverture: 29,
  }
  etat.capTable = {
    parts: [
      { id: 'fondateur', nom: 'Bureau des Hypothèses', role: 'FONDATEUR', pct: 0.65 },
      { id: 'inv-1', nom: 'Fonds SEED', role: 'INVESTISSEUR', pct: 0.35 },
    ],
  }
  return etat
}

function monterCockpit(
  etat: EtatPartie,
  surchargeStore: Partial<ReturnType<typeof useGameStore.getState>> = {},
): EtatPartie {
  useGameStore.setState({ etat, ecran: 'COCKPIT', dernierRapport: null, ...surchargeStore })
  render(<Cockpit />)
  return etat
}

function ouvrirDirection(): void {
  fireEvent.click(screen.getByRole('tab', { name: 'Direction' }))
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

describe('Cockpit acte III — onglet Direction', () => {
  it("acte 1 : aucun onglet, aucun volet direction, aucun KPI de direction", () => {
    monterCockpit(etatActe1())
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByText('Organigramme de direction')).not.toBeInTheDocument()
    expect(screen.queryByText('Masse sal. / CA')).not.toBeInTheDocument()
    expect(screen.queryByRole('meter', { name: 'Climat social' })).not.toBeInTheDocument()
  })

  it("acte 3 : les onglets « Guichet » et « Direction » existent et l'onglet Direction ouvre ses quatre volets", () => {
    monterCockpit(etatActe3())
    expect(screen.getByRole('tab', { name: 'Guichet' })).toHaveAttribute('aria-selected', 'true')
    ouvrirDirection()
    expect(screen.getByRole('tab', { name: 'Direction' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Organigramme de direction')).toBeInTheDocument()
    expect(screen.getByText('Politiques de délégation')).toBeInTheDocument()
    expect(screen.getByText('Dialogue social — négociation annuelle obligatoire')).toBeInTheDocument()
    expect(screen.getByText('Table de capitalisation')).toBeInTheDocument()
  })

  it('acte 3 : le bandeau KPI affiche « Masse sal. / CA » (ratio des cumuls moteur) et la jauge de climat social', () => {
    monterCockpit(etatActe3())
    expect(screen.getByText('Masse sal. / CA')).toBeInTheDocument()
    // 300 000 / 1 000 000 — Σ de présentation de deux compteurs moteur.
    expect(screen.getByText('30,0 %')).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Climat social' })).toHaveAttribute(
      'aria-valuenow',
      '55',
    )
  })
})

describe('Cockpit acte III — organigramme et recrutement', () => {
  it('affiche le fondateur, les postes vacants en pointillés et les fiches candidats en modale', () => {
    monterCockpit(etatActe3())
    ouvrirDirection()
    expect(screen.getByText('Vous — fondateur et dirigeant')).toBeInTheDocument()
    expect(screen.getAllByText('Poste à pourvoir')).toHaveLength(4)
    fireEvent.click(
      screen.getByRole('button', { name: 'Consulter les candidatures — Directeur commercial' }),
    )
    const modale = screen.getByRole('dialog', { name: /Candidatures du mois/ })
    expect(within(modale).getByText('Sonia Verdier')).toBeInTheDocument()
    expect(within(modale).getByText('Julien Castel')).toBeInTheDocument()
    // Candidate FINANCE hors du dossier COMMERCIAL.
    expect(within(modale).queryByText('Clara Steinmetz')).not.toBeInTheDocument()
    // Compétence en étoiles : 0,82 × 5 ≈ 4 sur 5 (conversion d'affichage).
    expect(within(modale).getByRole('img', { name: 'Compétence : 4 sur 5' })).toBeInTheDocument()
  })

  it('recruter un candidat pousse la décision embaucheDirecteur à la clôture du mois', async () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirDirection()
    fireEvent.click(
      screen.getByRole('button', { name: 'Consulter les candidatures — Directeur commercial' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Recruter Sonia Verdier' }))
    // La promesse est au parapheur, visible avant la clôture.
    expect(screen.getByText(/Au parapheur :/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(finDuMoisSpy).toHaveBeenCalledTimes(1)
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.embaucheDirecteur).toEqual({
      poste: 'COMMERCIAL',
      candidatId: 'cand-com-1',
    })
  })
})

describe('Cockpit acte III — dialogue NAO', () => {
  it('les curseurs sont bornés par les bornes moteur portées par naoEnCours', () => {
    monterCockpit(etatActe3())
    ouvrirDirection()
    const curseurAugmentation = screen.getByLabelText('Augmentation générale proposée')
    expect(curseurAugmentation).toHaveAttribute('min', '0.01')
    expect(curseurAugmentation).toHaveAttribute('max', '0.04')
    const curseurPrime = screen.getByLabelText('Prime exceptionnelle proposée (par ETP)')
    expect(curseurPrime).toHaveAttribute('min', '0')
    expect(curseurPrime).toHaveAttribute('max', '600')
    // Le courrier mentionne le délai de résolution forcée à l'inaction.
    expect(screen.getByText(/résolution forcée/)).toBeInTheDocument()
  })

  it('« Envoyer la proposition » pousse propositionNAO (dans les bornes) à la clôture', async () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirDirection()
    fireEvent.change(screen.getByLabelText('Augmentation générale proposée'), {
      target: { value: '0.025' },
    })
    fireEvent.change(screen.getByLabelText('Prime exceptionnelle proposée (par ETP)'), {
      target: { value: '400' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la proposition' }))
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    const decisions = finDuMoisSpy.mock.calls[0]?.[0]
    expect(decisions?.propositionNAO).toEqual({ augmentation: 0.025, prime: 400 })
  })
})

describe('Cockpit acte III — politiques de délégation', () => {
  it('le bandeau d’avertissement sur les décisions manuelles est affiché', () => {
    monterCockpit(etatActe3())
    ouvrirDirection()
    expect(
      screen.getByText('Chaque décision manuelle par-dessus une politique fatigue le dirigeant.'),
    ).toBeInTheDocument()
  })

  it('activer la délégation et choisir un pricing pousse politiques + delegationActive à la clôture', async () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirDirection()
    fireEvent.click(screen.getByRole('checkbox', { name: /Déléguer l'exécution aux directeurs/ }))
    fireEvent.click(screen.getByRole('radio', { name: /Premium/ }))
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    const decisions = finDuMoisSpy.mock.calls[0]?.[0]
    expect(decisions?.delegationActive).toBe(true)
    // Défauts d'affichage : cible = effectif actuel (52 ETP), marché → PREMIUM après clic.
    expect(decisions?.politiques).toEqual({
      pricing: 'PREMIUM',
      recrutementCibleETP: 52,
      marketingPctCA: 0.05,
      distributionDividendes: 'AUCUNE',
    })
  })
})

describe('Cockpit acte III — table de capitalisation et levée de fonds', () => {
  it('rend les parts de la cap table (barres + légende aux pourcentages moteur)', () => {
    monterCockpit(etatActe3())
    ouvrirDirection()
    expect(
      screen.getByRole('img', {
        name: 'Répartition du capital : Bureau des Hypothèses 65,0 %, Fonds SEED 35,0 %',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('65,0 %')).toBeInTheDocument()
    expect(screen.getByText('35,0 %')).toBeInTheDocument()
    expect(screen.getByText('Fonds SEED')).toBeInTheDocument()
  })

  it('la modale « Lever des fonds » borne la pré-money par la term sheet moteur et prévisualise la dilution SANS muter l’état', () => {
    const etat = monterCockpit(etatActe3())
    const capTableAvant = structuredClone(etat.capTable)
    ouvrirDirection()
    fireEvent.click(screen.getByRole('button', { name: 'Lever des fonds' }))
    const modale = screen.getByRole('dialog', { name: 'Lever des fonds' })
    fireEvent.change(within(modale).getByLabelText('Montant recherché (€)'), {
      target: { value: '500000' },
    })
    // 500 000 € → ticket SEED : pré-money bornée [2 M€, 6 M€] par bornesTermSheet (GROWTH_2026).
    expect(within(modale).getByText(/SEED/)).toBeInTheDocument()
    const curseurValo = within(modale).getByLabelText('Valorisation pré-money proposée')
    expect(curseurValo).toHaveAttribute('min', '2000000')
    expect(curseurValo).toHaveAttribute('max', '6000000')
    // Préviz : 500 000 / (2 000 000 + 500 000) = 20 % pour les entrants — sur COPIE.
    const previsualisation = within(modale).getByTestId('previsualisation-dilution')
    expect(previsualisation).toHaveTextContent('20,0 %')
    // L'état n'a pas bougé : même référence, même contenu — la dilution attendra la clôture.
    expect(useGameStore.getState().etat?.capTable).toBe(etat.capTable)
    expect(useGameStore.getState().etat?.capTable).toEqual(capTableAvant)
  })

  it('« Signer la term sheet » pousse la décision leveeDeFonds à la clôture', async () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirDirection()
    fireEvent.click(screen.getByRole('button', { name: 'Lever des fonds' }))
    const modale = screen.getByRole('dialog', { name: 'Lever des fonds' })
    fireEvent.change(within(modale).getByLabelText('Montant recherché (€)'), {
      target: { value: '500000' },
    })
    fireEvent.click(within(modale).getByRole('button', { name: 'Signer la term sheet' }))
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.leveeDeFonds).toEqual({
      montant: 500_000,
      preMoney: 2_000_000,
    })
  })
})
