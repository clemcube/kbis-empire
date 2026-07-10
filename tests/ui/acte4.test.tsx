// @vitest-environment jsdom
// UI acte IV — l'onglet « Groupe » du cockpit : holding & filiales, pipeline M&A, dette LBO
// et covenant, consolidation, bannière de procédure collective — et le point d'entrée
// « Créer la holding » de l'onglet Direction. L'état de test est construit par le VRAI moteur
// (creerPartie) puis hissé en acte III/IV par l'état (pools, groupe, LBO), et injecté via
// useGameStore.setState — l'UI affiche les agrégats moteur et empile des décisions typées
// au parapheur, fusionnées à la clôture (R1/R2).

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { creerPartie } from '../../src/engine/sim/init'
import type {
  DecisionsMensuelles,
  EtatPartie,
  RapportMensuel,
} from '../../src/engine/sim/state'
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

/** État d'acte III sans groupe : 52 ETP en pools — l'onglet Direction existe, pas le Groupe. */
function etatActe3(): EtatPartie {
  const etat = creerPartie({
    seed: 11,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Compagnie Générale des Dossiers',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
  etat.meta = { ...etat.meta, mois: 30, moisCalendaire: 6, annee: 2028 }
  etat.salaries = []
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 40, brutMoyenMensuel: 2_400 },
    { service: 'COMMERCIAL', etp: 12, brutMoyenMensuel: 2_800 },
  ]
  etat.compteurs.masseSalarialeAnnee = 300_000
  etat.compteurs.caFactureAnnee = 1_000_000
  etat.compteurs.caN1 = 900_000
  return etat
}

/** État d'acte IV : holding, deux filiales (100 % et 60 %), une cible M&A, un LBO en bris. */
function etatActe4(): EtatPartie {
  const etat = etatActe3()
  etat.groupe = {
    holdingCreee: true,
    plusValueEnReport: 1_200_000,
    filiales: [
      {
        id: 'fil-vairon',
        nom: 'Établissements Vairon & Fils',
        archetypeId: 'conseil-b2b',
        detentionPct: 1,
        ebitdaMensuelMoyen: 40_000,
        ca: 130_000,
        treso: 250_000,
        detteFinanciere: 0,
        managementFeesMensuels: 5_000,
        acquiseAuMois: 20,
      },
      {
        id: 'fil-mandrin',
        nom: 'Groupe Mandrin',
        archetypeId: 'conseil-b2b',
        detentionPct: 0.6,
        ebitdaMensuelMoyen: 15_000,
        ca: 60_000,
        treso: 80_000,
        detteFinanciere: 40_000,
        managementFeesMensuels: 0,
        acquiseAuMois: 24,
      },
    ],
  }
  etat.ciblesMA = [
    {
      id: 'cible-777',
      nom: 'SAS Toloméa',
      archetypeId: 'conseil-b2b',
      ebitdaAnnuel: 300_000,
      prixDemande: 1_800_000,
      squelettesCaches: { passifFiscal: 120_000 },
    },
  ]
  etat.lboEnCours = {
    detteRestante: 900_000,
    mensualite: 12_500,
    tauxAnnuel: 0.06,
    covenantSeuil: 4.5,
    waiversUtilises: 0,
    brisConsecutifs: 1,
  }
  return etat
}

/** Rapport de clôture avec comptes consolidés — ratio covenant moteur : 900 000 / 100 000 = 9. */
function rapportAvecConsolidation(): RapportMensuel {
  return {
    mois: 30,
    moisCalendaire: 6,
    annee: 2028,
    caFacture: 200_000,
    ventesUnites: 100,
    encaissements: [],
    decaissements: [],
    totalEncaissements: 0,
    totalDecaissements: 0,
    tresoDebut: 100_000,
    tresoFin: 90_000,
    partMarche: 0.2,
    carnetCommandesUnites: 0,
    bfr: 0,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
    consolidation: {
      caConsolide: 350_000,
      ebitdaConsolide: 100_000,
      resultatNetConsolide: 70_000,
      tresoConsolidee: 400_000,
      detteNetteConsolidee: 900_000,
      interetsMinoritaires: 6_000,
      eliminationsIntragroupe: 5_000,
      exclusionsMiseEnEquivalence: [],
    },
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

function ouvrirOnglet(nom: 'Direction' | 'Groupe'): void {
  fireEvent.click(screen.getByRole('tab', { name: nom }))
}

function cloturer(): void {
  fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

describe('Cockpit acte IV — onglets et point d’entrée holding', () => {
  it("sans groupe : pas d'onglet Groupe, mais la carte « Constitution d'une société holding » dans Direction", () => {
    monterCockpit(etatActe3())
    expect(screen.queryByRole('tab', { name: 'Groupe' })).not.toBeInTheDocument()
    ouvrirOnglet('Direction')
    expect(screen.getByText("Constitution d'une société holding")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Créer la holding' })).toBeInTheDocument()
  })

  it('« Créer la holding » pousse creerHolding au parapheur puis dans finDuMois', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Direction')
    fireEvent.click(screen.getByRole('button', { name: 'Créer la holding' }))
    expect(
      screen.getByText('Constitution de la holding — apport-cession (art. 150-0 B ter)'),
    ).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.creerHolding).toBe(true)
  })

  it('la constitution annulée au parapheur ne part pas à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe3(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Direction')
    fireEvent.click(screen.getByRole('button', { name: 'Créer la holding' }))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la constitution' }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.creerHolding).toBeUndefined()
  })

  it("avec groupe : l'onglet Groupe ouvre les cinq volets et la carte de constitution disparaît de Direction", () => {
    const etat = etatActe4()
    etat.procedure = {
      etape: 'REDRESSEMENT_JUDICIAIRE',
      moisRestants: 4,
      observationMoisTotal: 6,
    }
    monterCockpit(etat, { dernierRapport: rapportAvecConsolidation() })
    ouvrirOnglet('Groupe')
    expect(screen.getByRole('tab', { name: 'Groupe' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Holding & filiales — registre du groupe')).toBeInTheDocument()
    expect(screen.getByText("Pipeline M&A — cibles à l'étude")).toBeInTheDocument()
    expect(screen.getByText('Dette LBO & covenant')).toBeInTheDocument()
    expect(screen.getByText('Comptes consolidés du groupe')).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Procédure collective en cours' }),
    ).toBeInTheDocument()
    ouvrirOnglet('Direction')
    expect(screen.queryByText("Constitution d'une société holding")).not.toBeInTheDocument()
  })
})

describe('Cockpit acte IV — holding & filiales', () => {
  it('affiche détention, agrégats mensuels moteur et le badge d’intégrabilité (une seule filiale ≥ 95 %)', () => {
    monterCockpit(etatActe4())
    ouvrirOnglet('Groupe')
    expect(screen.getByText('Établissements Vairon & Fils')).toBeInTheDocument()
    expect(screen.getByText('Groupe Mandrin')).toBeInTheDocument()
    expect(screen.getByText('100,0 %')).toBeInTheDocument()
    expect(screen.getByText('60,0 %')).toBeInTheDocument()
    expect(screen.getAllByText('Intégrable')).toHaveLength(1)
    expect(screen.getAllByText('EBITDA mensuel moyen')).toHaveLength(2)
    expect(screen.getAllByText('Fees mensuels en vigueur')).toHaveLength(2)
  })

  it('« Fixer les fees » pousse verserManagementFees à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe4(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    fireEvent.change(screen.getByLabelText('Management fees mensuels (€) — Groupe Mandrin'), {
      target: { value: '8000' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Fixer les management fees — Groupe Mandrin' }),
    )
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.verserManagementFees).toEqual({
      filialeId: 'fil-mandrin',
      montant: 8_000,
    })
  })

  it('« Remonter un dividende » pousse remonterDividende à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe4(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    fireEvent.change(
      screen.getByLabelText('Dividende à remonter (€) — Établissements Vairon & Fils'),
      { target: { value: '50000' } },
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remonter un dividende — Établissements Vairon & Fils',
      }),
    )
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.remonterDividende).toEqual({
      filialeId: 'fil-vairon',
      montant: 50_000,
    })
  })

  it("l'option d'intégration fiscale affiche le gating à 95 % et pousse opterIntegrationFiscale", () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe4(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    // Le seuil vient de GROWTH_2026.holdings.integrationFiscale.detentionMin (0,95).
    expect(screen.getByText('95 %')).toBeInTheDocument()
    const bouton = screen.getByRole('button', { name: "Opter pour l'intégration fiscale" })
    expect(bouton).toBeEnabled()
    fireEvent.click(bouton)
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.opterIntegrationFiscale).toBe(true)
  })

  it("sans filiale détenue à 95 % ou plus, le bouton d'option est désactivé", () => {
    const etat = etatActe4()
    const filiale = etat.groupe?.filiales[0]
    if (filiale !== undefined) filiale.detentionPct = 0.9
    monterCockpit(etat)
    ouvrirOnglet('Groupe')
    expect(
      screen.getByRole('button', { name: "Opter pour l'intégration fiscale" }),
    ).toBeDisabled()
    expect(screen.getByText(/lettre morte/)).toBeInTheDocument()
  })
})

describe('Cockpit acte IV — pipeline M&A', () => {
  it('la cible affiche son prix demandé et les bornes des champs (earn-out ≤ 50 %, levier 3-5 des données de marché)', () => {
    const etat = etatActe4()
    delete etat.lboEnCours // pas de dette senior : le financement LBO est proposable
    monterCockpit(etat)
    ouvrirOnglet('Groupe')
    expect(screen.getByText('SAS Toloméa')).toBeInTheDocument()
    expect(screen.getByText('Prix demandé :')).toBeInTheDocument()
    const earnOut = screen.getByLabelText('Earn-out (% du prix, optionnel) — SAS Toloméa')
    expect(earnOut).toHaveAttribute('min', '0')
    expect(earnOut).toHaveAttribute('max', '50')
    expect(screen.getByLabelText("Budget d'audit (€) — SAS Toloméa")).toHaveAttribute('min', '0')
    fireEvent.click(screen.getByRole('checkbox', { name: /Financer par LBO/ }))
    const levier = screen.getByLabelText('Levier (× EBITDA) — SAS Toloméa')
    // Bornes GROWTH_2026.lbo.levierEbitda = [3, 5], affichées et appliquées à la saisie.
    expect(levier).toHaveAttribute('min', '3')
    expect(levier).toHaveAttribute('max', '5')
  })

  it('la due diligence budgétée pousse lancerDueDiligence à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe4(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    fireEvent.change(screen.getByLabelText("Budget d'audit (€) — SAS Toloméa"), {
      target: { value: '25000' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Lancer la due diligence — SAS Toloméa' }),
    )
    expect(screen.getByText(/Due diligence — SAS Toloméa/)).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.lancerDueDiligence).toEqual({
      cibleId: 'cible-777',
      budget: 25_000,
    })
  })

  it("l'offre avec earn-out et financement LBO pousse faireOffre ET monterLBO à la clôture", () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatActe4()
    delete etat.lboEnCours
    monterCockpit(etat, { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    fireEvent.change(screen.getByLabelText("Montant de l'offre (€) — SAS Toloméa"), {
      target: { value: '1700000' },
    })
    fireEvent.change(screen.getByLabelText('Earn-out (% du prix, optionnel) — SAS Toloméa'), {
      target: { value: '20' },
    })
    fireEvent.click(screen.getByRole('checkbox', { name: /Financer par LBO/ }))
    fireEvent.change(screen.getByLabelText('Levier (× EBITDA) — SAS Toloméa'), {
      target: { value: '4' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Faire une offre — SAS Toloméa' }))
    cloturer()
    const decisions = finDuMoisSpy.mock.calls[0]?.[0]
    expect(decisions?.faireOffre).toEqual({
      cibleId: 'cible-777',
      montant: 1_700_000,
      earnOutPct: 0.2,
    })
    expect(decisions?.monterLBO).toEqual({ cibleId: 'cible-777', levier: 4 })
  })

  it('avec une dette senior en cours, le financement LBO est indisponible (une seule opération à la fois)', () => {
    monterCockpit(etatActe4())
    ouvrirOnglet('Groupe')
    expect(screen.getByRole('checkbox', { name: /Financer par LBO/ })).toBeDisabled()
  })

  it("les retours d'audit de la dernière clôture (squelettes révélés par le moteur) sont repris tels quels", () => {
    const rapport = rapportAvecConsolidation()
    rapport.alertes = [
      'Due diligence — SAS Toloméa : squelette révélé (passifFiscal, ≈ 120000 €) — le point sera purgé dans la négociation.',
    ]
    monterCockpit(etatActe4(), { dernierRapport: rapport })
    ouvrirOnglet('Groupe')
    const retours = screen.getByRole('list', { name: "Squelettes révélés par l'audit" })
    expect(within(retours).getByText(/squelette révélé \(passifFiscal/)).toBeInTheDocument()
  })
})

describe('Cockpit acte IV — dette LBO & covenant', () => {
  it('affiche la dette restante, la mensualité et la jauge covenant au ratio du rapport moteur', () => {
    monterCockpit(etatActe4(), { dernierRapport: rapportAvecConsolidation() })
    ouvrirOnglet('Groupe')
    expect(screen.getByText('Dette restante')).toBeInTheDocument()
    expect(screen.getByText('Mensualité')).toBeInTheDocument()
    // ratioDetteNetteEbitda(consolidation) = 900 000 / 100 000 = 9 > seuil 4,5 (état LBO).
    const jauge = screen.getByRole('meter', { name: 'Covenant dette nette sur EBITDA' })
    expect(jauge).toHaveAttribute('aria-valuemax', '4.5')
    expect(jauge).toHaveAttribute('aria-valuenow', '4.5')
    expect(jauge).toHaveAttribute('aria-valuetext', 'Ratio 9 pour un seuil de 4,5')
  })

  it('bris signalé par le moteur : « Négocier un waiver » pousse demanderWaiver, annulable au parapheur', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatActe4(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    expect(screen.getByText(/Bris de covenant constaté/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Négocier un waiver' }))
    expect(screen.getByText('Waiver de covenant — demande au pool bancaire')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la demande' }))
    fireEvent.click(screen.getByRole('button', { name: 'Négocier un waiver' }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.demanderWaiver).toBe(true)
  })

  it('sans bris (compteur moteur à zéro), aucun bouton de waiver', () => {
    const etat = etatActe4()
    if (etat.lboEnCours !== undefined) etat.lboEnCours.brisConsecutifs = 0
    monterCockpit(etat)
    ouvrirOnglet('Groupe')
    expect(screen.queryByRole('button', { name: 'Négocier un waiver' })).not.toBeInTheDocument()
  })
})

describe('Cockpit acte IV — consolidation et procédure collective', () => {
  it('la carte consolidation rend les agrégats du rapport tels quels, et un état vierge sans rapport', () => {
    monterCockpit(etatActe4(), { dernierRapport: rapportAvecConsolidation() })
    ouvrirOnglet('Groupe')
    expect(screen.getByText('Chiffre d’affaires consolidé')).toBeInTheDocument()
    expect(screen.getByText('EBITDA consolidé')).toBeInTheDocument()
    expect(screen.getByText('Intérêts minoritaires')).toBeInTheDocument()
    expect(screen.getByText('Éliminations intragroupe')).toBeInTheDocument()
    cleanup()
    monterCockpit(etatActe4())
    ouvrirOnglet('Groupe')
    expect(screen.getByText(/Première consolidation à la prochaine clôture/)).toBeInTheDocument()
  })

  it('une procédure en cours affiche son étape et la période d’observation du tribunal', () => {
    const etat = etatActe4()
    etat.procedure = {
      etape: 'REDRESSEMENT_JUDICIAIRE',
      moisRestants: 4,
      observationMoisTotal: 6,
    }
    monterCockpit(etat)
    ouvrirOnglet('Groupe')
    const banniere = screen.getByRole('region', { name: 'Procédure collective en cours' })
    expect(within(banniere).getByText('Redressement judiciaire')).toBeInTheDocument()
    expect(within(banniere).getByText('4')).toBeInTheDocument()
    expect(within(banniere).getByText('6')).toBeInTheDocument()
  })

  it('en cessation sans procédure : options du moteur, avertissement des 45 jours, et « Déposer le bilan » pousse ouvrirProcedure', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatActe4()
    etat.cessation = { active: true, moisDebut: 28 } // 2 mois × 30 j = 60 j > 45 j légaux
    monterCockpit(etat, { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Groupe')
    const banniere = screen.getByRole('region', {
      name: 'Cessation des paiements — déclaration au tribunal',
    })
    // Options retournées par optionsDisponibles (moteur) : RJ et LJ après cessation.
    expect(
      within(banniere).getByText(/Redressement judiciaire, Liquidation judiciaire/),
    ).toBeInTheDocument()
    expect(within(banniere).getByText(/délai légal de 45 jours/)).toBeInTheDocument()
    fireEvent.click(
      within(banniere).getByRole('button', { name: 'Déposer le bilan (redressement judiciaire)' }),
    )
    expect(
      screen.getByText("Dépôt de bilan — ouverture d'un redressement judiciaire"),
    ).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.ouvrirProcedure).toBe(true)
  })
})
