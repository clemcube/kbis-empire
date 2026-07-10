// @vitest-environment jsdom
// UI du Guichet réel (P5bis) — parapheur déclaratif ([Signer], [Corriger…], [Tout signer]),
// garde-fou de clôture (présent en REALISTE, absent en CAUCHEMAR, sans objet en DECOUVERTE),
// badge « N déclarations en attente » sur FIN DU MOIS, note EC en bannette, relevé des
// obligations en fin de run et radio de périodicité URSSAF au wizard. Les états de test sont
// construits par le VRAI moteur (creerPartie) puis garnis de plis injectés — l'UI affiche et
// bufferise des signatures, le moteur a calculé (R2) : les conséquences attendues dans le
// garde-fou sont celles de consequencesSiManquante (fonction moteur), jamais recomposées ici.

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { creerPartie } from '../../src/engine/sim/init'
import { consequencesSiManquante } from '../../src/engine/sim/guichet'
import type {
  DeclarationDue,
  DecisionsMensuelles,
  Difficulte,
  EtatPartie,
  RapportMensuel,
} from '../../src/engine/sim/state'
import { useGameStore } from '../../src/store/gameStore'
import { Cockpit } from '../../src/ui/cockpit/Cockpit'
import { FinDeRun } from '../../src/ui/ecrans/FinDeRun'
import { AssistantCreation } from '../../src/ui/creation/AssistantCreation'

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

// ————————————————————————— Fabriques d'état et de plis —————————————————————————

function pliMicro(surcharge: Partial<DeclarationDue> = {}): DeclarationDue {
  return {
    id: 'URSSAF_MICRO-2026-5',
    type: 'URSSAF_MICRO',
    formulaire: 'Déclaration de chiffre d’affaires — autoentrepreneur.urssaf.fr',
    periodeLibelle: 'CA d’avril 2026',
    moisLimite: 5,
    jourLimite: 30,
    montantPreRempli: 4_000,
    montantDuPreRempli: 848,
    sousDeclarable: true,
    statut: 'A_TRAITER',
    moisCouverts: 1,
    ...surcharge,
  }
}

function pliDSN(): DeclarationDue {
  return {
    id: 'DSN-2026-5',
    type: 'DSN',
    formulaire: 'DSN — déclaration sociale nominative',
    periodeLibelle: 'paie d’avril 2026',
    moisLimite: 5,
    jourLimite: 5,
    montantPreRempli: 2_000,
    montantDuPreRempli: 2_000,
    sousDeclarable: true,
    statut: 'A_TRAITER',
  }
}

function pliPiege(): DeclarationDue {
  return {
    id: 'PIEGE-2026-5',
    type: 'PIEGE',
    formulaire: 'Bulletin d’inscription à l’annuaire professionnel obligatoire',
    periodeLibelle: 'réf. ANNUAIRE-PROFESSIONNEL-2026',
    moisLimite: 5,
    jourLimite: 2,
    montantPreRempli: 149,
    montantDuPreRempli: 149,
    sousDeclarable: false,
    statut: 'A_TRAITER',
    piege: {
      expediteur: 'Registre des Sociétés et des Indépendants — service des inscriptions',
      corps:
        'Suite à votre immatriculation, votre inscription doit être régularisée SOUS 48 HEURES.',
      indices: [
        'Aucune mention légale au bas du courrier.',
        'Aucun annuaire professionnel n’est légalement obligatoire ni payant.',
      ],
    },
  }
}

function etatAvecPlis(difficulte: Difficulte, plis: DeclarationDue[]): EtatPartie {
  const etat = creerPartie({
    seed: 7,
    archetypeId: 'food-truck',
    nomEntreprise: 'La Plancha Républicaine',
    statut: 'MICRO',
    difficulte,
    modeRun: 'SPRINT',
    periodiciteUrssaf: 'MENSUELLE',
  })
  etat.meta = { ...etat.meta, mois: 5, moisCalendaire: 5, annee: 2026 }
  if (etat.guichet !== undefined) etat.guichet.declarations = plis
  return etat
}

function rapportTest(surcharge: Partial<RapportMensuel> = {}): RapportMensuel {
  return {
    mois: 4,
    moisCalendaire: 4,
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

function monterCockpit(
  etat: EtatPartie,
  surchargeStore: Partial<ReturnType<typeof useGameStore.getState>> = {},
): EtatPartie {
  useGameStore.setState({ etat, ecran: 'COCKPIT', dernierRapport: null, ...surchargeStore })
  render(<Cockpit />)
  return etat
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

// ————————————————————————— Parapheur déclaratif —————————————————————————

describe('Parapheur déclaratif — signatures', () => {
  it('liste les plis dus (vrai nom, période, date limite) et « Tout signer (N) » bufferise tous les pré-remplis', () => {
    monterCockpit(etatAvecPlis('REALISTE', [pliMicro(), pliDSN()]))
    expect(
      screen.getByText('Déclaration de chiffre d’affaires — autoentrepreneur.urssaf.fr'),
    ).toBeInTheDocument()
    expect(screen.getByText(/CA d’avril 2026 — date limite : le 30 du mois/)).toBeInTheDocument()
    expect(screen.getByTestId('badge-declarations')).toHaveTextContent('2')

    fireEvent.click(screen.getByRole('button', { name: 'Tout signer (2)' }))
    expect(useGameStore.getState().signaturesEnAttente).toEqual({
      'URSSAF_MICRO-2026-5': 4_000,
      'DSN-2026-5': 2_000,
    })
    // Les lignes passent « Traité » et le compteur du parapheur retombe à zéro.
    expect(screen.getAllByText('Traité')).toHaveLength(2)
    expect(screen.getByTestId('badge-declarations')).toHaveTextContent('0')
  })

  it('intégration réelle : Tout signer puis FIN DU MOIS — le rapport moteur consigne le pli signé, le buffer se vide', async () => {
    monterCockpit(etatAvecPlis('REALISTE', [pliMicro()]))
    fireEvent.click(screen.getByRole('button', { name: 'Tout signer (1)' }))
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    await waitFor(() => expect(useGameStore.getState().etat?.meta.mois).toBe(6))
    const store = useGameStore.getState()
    expect(store.dernierRapport?.guichet?.signees).toEqual([
      'Déclaration de chiffre d’affaires — autoentrepreneur.urssaf.fr — CA d’avril 2026',
    ])
    expect(store.dernierRapport?.guichet?.manquantes).toEqual([])
    expect(store.signaturesEnAttente).toEqual({})
  })

  it('« Corriger… » : mention de l’article 1729, saisie clampée à l’affichage dans [0, pré-rempli]', () => {
    monterCockpit(etatAvecPlis('REALISTE', [pliMicro()]))
    const corriger = screen.getByRole('button', { name: /^Corriger — Déclaration/ })
    fireEvent.click(corriger)
    expect(
      screen.getByText('Toute minoration expose aux majorations de l\'article 1729 du CGI.'),
    ).toBeInTheDocument()
    // Sur-déclaration impossible : clamp de présentation au pré-rempli (le moteur re-clampe).
    fireEvent.change(screen.getByLabelText(/Montant à déclarer/), {
      target: { value: '999999' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Signer ce montant' }))
    expect(useGameStore.getState().signaturesEnAttente['URSSAF_MICRO-2026-5']).toBe(4_000)
    // Montant négatif : plancher zéro.
    fireEvent.click(corriger)
    fireEvent.change(screen.getByLabelText(/Montant à déclarer/), { target: { value: '-25' } })
    fireEvent.click(screen.getByRole('button', { name: 'Signer ce montant' }))
    expect(useGameStore.getState().signaturesEnAttente['URSSAF_MICRO-2026-5']).toBe(0)
  })

  it('sous-déclarer demande une action délibérée : le détail affiche les conséquences d’oubli du moteur', () => {
    const etat = etatAvecPlis('REALISTE', [pliMicro()])
    monterCockpit(etat)
    fireEvent.click(screen.getByRole('button', { name: /^Corriger — Déclaration/ }))
    const detailAttendu = consequencesSiManquante(pliMicro(), etat).details[0]
    expect(detailAttendu).toBeDefined()
    expect(screen.getByText(detailAttendu as string)).toBeInTheDocument()
  })
})

// ————————————————————————— Garde-fou de clôture —————————————————————————

describe('Garde-fou de clôture', () => {
  it('REALISTE : la modale liste les manquantes avec les conséquences du moteur ; « Retourner au parapheur » ne clôture pas', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = monterCockpit(etatAvecPlis('REALISTE', [pliMicro()]), {
      finDuMois: finDuMoisSpy,
    })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    const modale = screen.getByRole('dialog', { name: /Une déclaration n’est pas signée/ })
    expect(modale).toHaveAttribute('aria-modal', 'true')
    expect(
      within(modale).getByText('Déclaration de chiffre d’affaires — autoentrepreneur.urssaf.fr'),
    ).toBeInTheDocument()
    // Conséquences chiffrées PAR le moteur (R2) — l'UI n'assemble aucun montant.
    for (const detail of consequencesSiManquante(pliMicro(), etat).details) {
      expect(within(modale).getByText(detail)).toBeInTheDocument()
    }
    expect(finDuMoisSpy).not.toHaveBeenCalled()
    fireEvent.click(within(modale).getByRole('button', { name: 'Retourner au parapheur' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(finDuMoisSpy).not.toHaveBeenCalled()
  })

  it('REALISTE : « Clôturer quand même » assume l’oubli et clôture avec les décisions du panneau', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatAvecPlis('REALISTE', [pliMicro()]), { finDuMois: finDuMoisSpy })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Clôturer quand même' }))
    expect(finDuMoisSpy).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('CAUCHEMAR : aucune modale — FIN DU MOIS clôture sans confirmation (le badge est la seule alerte)', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatAvecPlis('CAUCHEMAR', [pliMicro()]), { finDuMois: finDuMoisSpy })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(finDuMoisSpy).toHaveBeenCalledTimes(1)
  })

  it('DECOUVERTE : sans objet — l’expert-comptable signe, la clôture passe sans modale', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatAvecPlis('DECOUVERTE', [pliMicro()]), { finDuMois: finDuMoisSpy })
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(finDuMoisSpy).toHaveBeenCalledTimes(1)
  })
})

// ————————————————————————— Lecture seule, badge, pièges, note EC —————————————————————————

describe('Parapheur — lecture seule en DECOUVERTE', () => {
  it('aucun bouton de signature, lignes tamponnées « Traité » par l’expert-comptable', () => {
    monterCockpit(etatAvecPlis('DECOUVERTE', [pliMicro(), pliDSN()]))
    expect(screen.queryByRole('button', { name: /Tout signer/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Signer — / })).not.toBeInTheDocument()
    expect(screen.getAllByText('Traité')).toHaveLength(2)
    expect(
      screen.getAllByText(/Sera télétransmise par votre expert-comptable au montant exact/),
    ).toHaveLength(2)
    // Le détail reste consultable : on apprend la forme avant le fond (R-P).
    expect(screen.getAllByRole('button', { name: /^Examiner — / })).toHaveLength(2)
  })
})

describe('Bouton FIN DU MOIS — badge des déclarations en attente', () => {
  it('affiche « N déclarations en attente » et décrémente à chaque signature', () => {
    monterCockpit(etatAvecPlis('REALISTE', [pliMicro(), pliDSN()]))
    const boutonFin = screen.getByRole('button', { name: /Fin du mois/i })
    expect(boutonFin).toHaveTextContent('2 déclarations en attente')
    fireEvent.click(
      screen.getByRole('button', { name: /^Signer — DSN/ }),
    )
    expect(boutonFin).toHaveTextContent('1 déclaration en attente')
  })

  it('sans pli en attente, aucun badge sur le bouton', () => {
    monterCockpit(etatAvecPlis('REALISTE', []))
    expect(screen.queryByTestId('badge-declarations-cloture')).not.toBeInTheDocument()
  })
})

describe('Plis pièges (CAUCHEMAR)', () => {
  it('rendus comme les vrais, indices présents au détail — « Tout signer » les signe aussi', () => {
    monterCockpit(etatAvecPlis('CAUCHEMAR', [pliMicro(), pliPiege()]))
    expect(
      screen.getByText('Bulletin d’inscription à l’annuaire professionnel obligatoire'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Examiner — Bulletin/ }))
    expect(
      screen.getByText('Registre des Sociétés et des Indépendants — service des inscriptions'),
    ).toBeInTheDocument()
    expect(screen.getByText(/SOUS 48 HEURES/)).toBeInTheDocument()
    // Les indices sont TOUJOURS présents — compétence anti-arnaque, pas une loterie.
    expect(screen.getByText('Aucune mention légale au bas du courrier.')).toBeInTheDocument()
    // L'automatisme sans lecture coûte de l'argent : le piège part avec « Tout signer ».
    fireEvent.click(screen.getByRole('button', { name: 'Tout signer (2)' }))
    expect(useGameStore.getState().signaturesEnAttente['PIEGE-2026-5']).toBe(149)
  })
})

describe('Note de l’expert-comptable en bannette', () => {
  it('rendue comme un courrier informatif, sans gonfler le compteur des plis en souffrance', () => {
    const etat = etatAvecPlis('DECOUVERTE', [])
    const rapport = rapportTest({
      guichet: {
        signees: ['Déclaration de chiffre d’affaires — CA de mars 2026'],
        manquantes: [],
        taxeesOffice: [],
        noteEC:
          'Votre expert-comptable a traité 1 déclaration ce mois-ci.\nVous nous remercierez plus tard.',
      },
    })
    monterCockpit(etat, { dernierRapport: rapport })
    expect(screen.getByText('Note du mois — déclarations télétransmises')).toBeInTheDocument()
    expect(screen.getByText(/Vous nous remercierez plus tard\./)).toBeInTheDocument()
    expect(screen.getByTestId('badge-courriers')).toHaveTextContent('0')
  })
})

// ————————————————————————— Relevé des obligations (fin de run) —————————————————————————

describe('FinDeRun — relevé des obligations', () => {
  it('un tableau par obligation : dues / à l’heure / tardives / taxées d’office, tampons VALIDÉ, EN RETARD, REDRESSÉ', () => {
    const etat = etatAvecPlis('REALISTE', [])
    if (etat.guichet === undefined) throw new Error('guichet absent de l’état de test')
    etat.guichet.releve = {
      URSSAF_MICRO: { dues: 12, aLHeure: 10, tardives: 2, taxeesOffice: 0 },
      AVIS_CFE: { dues: 1, aLHeure: 1, tardives: 0, taxeesOffice: 0 },
      DSN: { dues: 6, aLHeure: 3, tardives: 2, taxeesOffice: 1 },
    }
    useGameStore.setState({ etat, ecran: 'FIN' })
    render(<FinDeRun />)
    expect(screen.getByText('Relevé des obligations déclaratives')).toBeInTheDocument()

    const ligneMicro = screen
      .getByText('Déclaration de CA — micro-entreprise')
      .closest('tr') as HTMLElement
    expect(within(ligneMicro).getByText('12')).toBeInTheDocument()
    expect(within(ligneMicro).getByText('10')).toBeInTheDocument()
    expect(within(ligneMicro).getByText('EN RETARD')).toBeInTheDocument()

    const ligneCFE = screen
      .getByText('Avis de CFE (à payer, jamais à déclarer)')
      .closest('tr') as HTMLElement
    expect(within(ligneCFE).getByText('VALIDÉ')).toBeInTheDocument()

    const ligneDSN = screen
      .getByText('DSN — déclaration sociale nominative')
      .closest('tr') as HTMLElement
    expect(within(ligneDSN).getByText('REDRESSÉ')).toBeInTheDocument()

    // Renvois codex branchés (P7) : chaque ligne renvoie à sa fiche « Permis d'entreprendre ».
    expect(
      screen.getAllByRole('button', { name: /Codex « Permis d'entreprendre » — consulter la fiche/ }),
    ).toHaveLength(3)
  })
})

// ————————————————————————— Wizard — périodicité URSSAF (volet 4) —————————————————————————

function continuer(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Volet suivant' }))
}

function parcoursJusquAuStatut(archetype: RegExp, statut: string): void {
  fireEvent.click(screen.getByRole('button', { name: /Salarié en double vie/ }))
  continuer()
  fireEvent.click(screen.getByRole('button', { name: archetype }))
  continuer()
  continuer()
  const bouton = screen.getAllByRole('button', { name: `Choisir ${statut}` })[0]
  if (bouton === undefined) throw new Error('Bouton de choix de statut introuvable au volet 4.')
  fireEvent.click(bouton)
}

describe('Wizard — radio de périodicité URSSAF (micro uniquement)', () => {
  it('la radio n’apparaît que pour un statut micro, mensuelle cochée par défaut', () => {
    render(<AssistantCreation />)
    parcoursJusquAuStatut(/Conseil B2B/, 'SASU (IS)')
    expect(screen.queryByRole('radio', { name: /Trimestrielle/ })).not.toBeInTheDocument()
    const boutonMicro = screen.getAllByRole('button', { name: 'Choisir Micro-entreprise' })[0]
    if (boutonMicro !== undefined) fireEvent.click(boutonMicro)
    expect(screen.getByRole('radio', { name: /Mensuelle/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Trimestrielle/ })).not.toBeChecked()
  })

  it('le choix TRIMESTRIELLE est transmis à nouvellePartie au dépôt du dossier', () => {
    const espionNouvellePartie = vi.fn()
    useGameStore.setState({ nouvellePartie: espionNouvellePartie })
    render(<AssistantCreation />)
    parcoursJusquAuStatut(/Food-truck/, 'Micro-entreprise')
    fireEvent.click(screen.getByRole('radio', { name: /Trimestrielle/ }))
    continuer()
    continuer()
    continuer()
    fireEvent.change(screen.getByLabelText(/Nom de l.entreprise/), {
      target: { value: 'La Plancha Républicaine' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Déposer le dossier' }))
    expect(espionNouvellePartie).toHaveBeenCalledTimes(1)
    const config = espionNouvellePartie.mock.calls[0]?.[0] as Record<string, unknown>
    expect(config['statut']).toBe('MICRO')
    expect(config['periodiciteUrssaf']).toBe('TRIMESTRIELLE')
  })
})
