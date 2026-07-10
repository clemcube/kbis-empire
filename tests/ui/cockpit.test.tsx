// @vitest-environment jsdom
// Cockpit — l'écran de jeu principal : bandeau KPI, bannette d'événements, rapport du mois,
// échéancier, graphique (Recharts mocké : jsdom ne mesure pas les SVG) et panneau décisions.
// L'état de test est construit par le VRAI moteur (creerPartie) puis ajusté, et injecté via
// useGameStore.setState — le cockpit affiche, le moteur a déjà calculé.

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { creerPartie } from '../../src/engine/sim/init'
import type { DecisionsMensuelles, EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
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

const FORMAT_EURO = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

/** Montant formaté fr-FR, espaces (fines/insécables) ramenées à l'espace ASCII : le
 *  normaliseur de Testing Library fait de même sur le texte du DOM avant comparaison. */
function texteEuro(montant: number): string {
  return FORMAT_EURO.format(montant).replace(/\s/g, ' ')
}

function rapportTest(mois: number, surcharge: Partial<RapportMensuel> = {}): RapportMensuel {
  return {
    mois,
    moisCalendaire: ((mois - 1) % 12) + 1,
    annee: 2026 + Math.floor((mois - 1) / 12),
    caFacture: 4_000,
    ventesUnites: 10,
    encaissements: [{ libelle: 'Facture F-TEST-1', montant: 1_200 }],
    decaissements: [{ libelle: 'Loyer', montant: 600 }],
    totalEncaissements: 1_200,
    totalDecaissements: 600,
    tresoDebut: 9_000,
    tresoFin: 9_600,
    partMarche: 0.04,
    carnetCommandesUnites: 0,
    bfr: 800,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
    ...surcharge,
  }
}

function etatDeTest(): EtatPartie {
  const etat = creerPartie({
    seed: 7,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Bureau des Hypothèses',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
  etat.meta = { ...etat.meta, mois: 15, moisCalendaire: 3, annee: 2027 }
  etat.treso = 12_345.67
  etat.evenementsEnAttente = [{ evenementId: 'ctrl-urssaf', moisTirage: 15 }]
  etat.historique = [
    rapportTest(12),
    rapportTest(13),
    rapportTest(14, {
      alertes: ['Découvert autorisé entamé : la banque a téléphoné.'],
      echeancesImpayees: ['URSSAF — cotisations sur salaires du mois précédent'],
      leSaviezVous: 'La CFE est due même les années où tout va mal.',
    }),
  ]
  return etat
}

function monterCockpit(surchargeStore: Partial<ReturnType<typeof useGameStore.getState>> = {}): EtatPartie {
  const etat = etatDeTest()
  useGameStore.setState({
    etat,
    ecran: 'COCKPIT',
    dernierRapport: etat.historique.at(-1) ?? null,
    ...surchargeStore,
  })
  render(<Cockpit />)
  return etat
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

describe('Cockpit — bandeau KPI', () => {
  it('affiche le mois au format « Mars 2027 — Mois 15 » et la trésorerie formatée fr-FR', () => {
    const etat = monterCockpit()
    expect(screen.getByText('Mars 2027 — Mois 15')).toBeInTheDocument()
    expect(screen.getAllByText(texteEuro(etat.treso)).length).toBeGreaterThan(0)
  })

  it('affiche le CA du mois, la réputation en étoiles, la jauge d’énergie et le badge de légalité', () => {
    const etat = monterCockpit()
    expect(screen.getAllByText(texteEuro(4_000)).length).toBeGreaterThan(0)
    expect(
      screen.getByRole('img', { name: /Réputation : 2,5 sur 5/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Énergie du dirigeant' })).toHaveAttribute(
      'aria-valuenow',
      String(etat.fondateur.energie),
    )
    expect(screen.getByText('Score Légalité')).toBeInTheDocument()
    expect(screen.getByText(`${etat.scoreLegalite}/100`)).toBeInTheDocument()
  })
})

describe('Cockpit — bannette', () => {
  it('rend l’événement en attente en courrier et compte les plis non traités', () => {
    monterCockpit()
    expect(screen.getByText('Avis de contrôle URSSAF')).toBeInTheDocument()
    expect(screen.getByText('URSSAF — Direction du contrôle et du recouvrement')).toBeInTheDocument()
    expect(screen.getByTestId('badge-courriers')).toHaveTextContent('1')
  })

  it('répondre à un courrier remplit le buffer du store et marque le pli « Traité »', () => {
    monterCockpit()
    fireEvent.click(screen.getByRole('button', { name: /Préparer les classeurs/ }))
    expect(useGameStore.getState().reponsesEnAttente['ctrl-urssaf']).toBe(0)
    expect(screen.getByText('Traité')).toBeInTheDocument()
    expect(screen.getByTestId('badge-courriers')).toHaveTextContent('0')
    expect(screen.getByRole('button', { name: /Préparer les classeurs/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

describe('Cockpit — rapport du mois et échéancier', () => {
  it('affiche les flux ligne à ligne, l’alerte, l’impayé et l’encart « Le saviez-vous ? »', () => {
    monterCockpit()
    expect(screen.getByText('Facture F-TEST-1')).toBeInTheDocument()
    expect(
      screen.getByText(/Découvert autorisé entamé : la banque a téléphoné\./),
    ).toBeInTheDocument()
    expect(screen.getByText('Impayé')).toBeInTheDocument()
    expect(screen.getByText('Le saviez-vous ?')).toBeInTheDocument()
    expect(
      screen.getByText('La CFE est due même les années où tout va mal.'),
    ).toBeInTheDocument()
  })

  it('dresse l’échéancier du mois courant depuis le moteur (echeancesDuMois)', () => {
    monterCockpit()
    // conseil-b2b : loyer et charges fixes tombent le 1er — libellés du moteur, pas de l'UI.
    expect(screen.getByText('Charges fixes')).toBeInTheDocument()
    expect(screen.getAllByText('Loyer').length).toBeGreaterThan(0)
    expect(screen.getByText(/Besoin en fonds de roulement/)).toBeInTheDocument()
  })

  it('imprime le relevé de trésorerie (Recharts) dès deux mois d’historique', async () => {
    monterCockpit()
    // findBy : le relevé est chargé en différé (React.lazy) pour sortir recharts du chemin
    // critique de la première peinture — même contrat, résolution asynchrone.
    expect(await screen.findByTestId('recharts-linechart')).toBeInTheDocument()
  })
})

describe('Cockpit — panneau décisions et FIN DU MOIS', () => {
  it('le bouton « FIN DU MOIS » appelle finDuMois avec les décisions courantes', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = monterCockpit({ finDuMois: finDuMoisSpy })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(finDuMoisSpy).toHaveBeenCalledTimes(1)
    const decisions = finDuMoisSpy.mock.calls[0]?.[0]
    expect(decisions?.prixVente).toBe(etat.entreprise.prixVente)
    expect(decisions?.budgetMarketing).toBe(etat.entreprise.budgetMarketing)
    expect(decisions?.embauches).toBeUndefined()
    expect(decisions?.demandePret).toBeUndefined()
  })

  it('l’embauche express (poste + brut) part dans les décisions à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit({ finDuMois: finDuMoisSpy })
    fireEvent.change(screen.getByLabelText('Intitulé du poste'), {
      target: { value: 'Consultant junior' },
    })
    fireEvent.change(screen.getByLabelText('Brut mensuel (€)'), { target: { value: '2500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Embaucher' }))
    expect(screen.getByText(/Consultant junior —/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.embauches).toEqual([
      { poste: 'Consultant junior', brutMensuel: 2_500, contrat: 'CDI' },
    ])
  })

  it('une demande de prêt saisie (montant + durée) est jointe aux décisions', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit({ finDuMois: finDuMoisSpy })
    fireEvent.change(screen.getByLabelText(/Montant sollicité/), { target: { value: '15000' } })
    fireEvent.change(screen.getByLabelText(/Durée de remboursement/), { target: { value: '36' } })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.demandePret).toEqual({
      type: 'BANCAIRE',
      montant: 15_000,
      dureeMois: 36,
    })
  })

  it('le registre des sauvegardes s’ouvre en modale depuis le bandeau', async () => {
    monterCockpit()
    fireEvent.click(screen.getByRole('button', { name: 'Registre des sauvegardes' }))
    expect(await screen.findByRole('dialog', { name: 'Registre des sauvegardes' })).toBeInTheDocument()
    expect(screen.getByText('Dossier n° 1')).toBeInTheDocument()
    expect(screen.getByText('Sauvegarde automatique')).toBeInTheDocument()
  })
})
