// @vitest-environment jsdom
// UI acte V — l'onglet « Monde » du cockpit : carte du monde des implantations (vignettes
// pays, TEI local, retenues à la source, flux intragroupe du rapport, badges embargo/choc de
// change), carte Bourse (éligibilité moteur, prévisualisation structurerIPO SANS MUTATION,
// profit warning), bannière d'OPA hostile (jauge contre le seuil de la donnée, défenses
// bornées) et carte de conformité mondiale (Pilier 2 / CBAM / prix de transfert). L'état de
// test est construit par le VRAI moteur (creerPartie) puis hissé en acte IV/V par l'état,
// injecté via useGameStore.setState — l'UI affiche les agrégats moteur et empile des
// décisions typées au parapheur, fusionnées à la clôture (R1/R2).

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { COUNTRIES_2026, FX_2026 } from '../../src/data/countries2026'
import { GROWTH_2026 } from '../../src/data/growth2026'
import type { EtatEvenements } from '../../src/engine/events/eventEngine'
import { valorisationSimple } from '../../src/engine/finance/equity'
import { structurerIPO } from '../../src/engine/finance/ipo'
import { multiplesSectoriels } from '../../src/engine/finance/valuation'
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

/** Espaces insécables (fines ou non) des formats fr-FR → espace simple, pour des assertions lisibles. */
function normaliser(texte: string | null | undefined): string {
  return (texte ?? '').replace(/[  ]/g, ' ')
}

/** Fraction → « 25,0 % » (même convention d'affichage que l'UI). */
function enPourcentage(fraction: number, decimales = 1): string {
  return `${(fraction * 100).toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })} %`
}

function rapportDeBase(mois: number): RapportMensuel {
  return {
    mois,
    moisCalendaire: ((mois - 1) % 12) + 1,
    annee: 2026 + Math.floor((mois - 1) / 12),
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
  }
}

function rapportAvecConsolidation(mois = 40): RapportMensuel {
  return {
    ...rapportDeBase(mois),
    consolidation: {
      caConsolide: 350_000,
      ebitdaConsolide: 100_000,
      resultatNetConsolide: 70_000,
      tresoConsolidee: 400_000,
      detteNetteConsolidee: 200_000,
      interetsMinoritaires: 0,
      eliminationsIntragroupe: 5_000,
      exclusionsMiseEnEquivalence: [],
    },
  }
}

/** État d'acte IV : holding + une filiale française — ni filiale étrangère, ni cotation. */
function etatActe4(): EtatPartie {
  const etat = creerPartie({
    seed: 11,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Compagnie Générale des Dossiers',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
  etat.meta = { ...etat.meta, mois: 40, moisCalendaire: 4, annee: 2029 }
  etat.salaries = []
  etat.poolsETP = [{ service: 'PRODUCTION', etp: 52, brutMoyenMensuel: 2_400 }]
  etat.compteurs.caFactureAnnee = 1_000_000
  etat.compteurs.caN1 = 900_000
  etat.groupe = {
    holdingCreee: true,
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
    ],
  }
  return etat
}

/** État d'acte V par l'international : + une filiale américaine et un cours du mois seedé. */
function etatMonde(): EtatPartie {
  const etat = etatActe4()
  etat.groupe?.filiales.push({
    id: 'fil-us',
    nom: 'Conseil US Inc.',
    archetypeId: 'conseil-b2b',
    pays: 'US',
    detentionPct: 1,
    ebitdaMensuelMoyen: 80_000,
    ca: 260_000,
    treso: 400_000,
    detteFinanciere: 0,
    managementFeesMensuels: 10_000,
    acquiseAuMois: 30,
  })
  etat.coursDevises = { USD: 1.2 }
  return etat
}

/** État d'acte V par la cotation seule : bourse posée, aucune filiale étrangère. */
function etatCote(): EtatPartie {
  const etat = etatActe4()
  etat.bourse = { coteeDepuisMois: 35, moisCalendaireIntroduction: 4, flottantPct: 0.3 }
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

function ouvrirOnglet(nom: 'Direction' | 'Groupe' | 'Monde'): void {
  fireEvent.click(screen.getByRole('tab', { name: nom }))
}

function cloturer(): void {
  fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
}

beforeEach(() => {
  useGameStore.setState(useGameStore.getInitialState(), true)
})

afterEach(cleanup)

describe('Cockpit acte V — gating de l’onglet Monde', () => {
  it("acte IV sans filiale étrangère ni cotation : pas d'onglet Monde", () => {
    monterCockpit(etatActe4())
    expect(screen.getByRole('tab', { name: 'Groupe' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Monde' })).not.toBeInTheDocument()
  })

  it("une filiale étrangère ouvre l'onglet Monde : carte du monde, vignettes siège et pays", () => {
    monterCockpit(etatMonde())
    ouvrirOnglet('Monde')
    expect(screen.getByRole('tab', { name: 'Monde' })).toHaveAttribute('aria-selected', 'true')
    expect(
      screen.getByText('Carte du monde — implantations du groupe'),
    ).toBeInTheDocument()
    const vignetteFR = screen.getByTestId('vignette-pays-FR')
    expect(within(vignetteFR).getByText('Siège social')).toBeInTheDocument()
    expect(screen.getByTestId('vignette-pays-US')).toBeInTheDocument()
  })

  it("la seule cotation ouvre aussi l'onglet Monde, avec la carte Bourse de société cotée", () => {
    monterCockpit(etatCote())
    ouvrirOnglet('Monde')
    expect(
      screen.getByText('Bourse — société cotée (Euronext Paris)'),
    ).toBeInTheDocument()
  })
})

describe('Cockpit acte V — carte du monde', () => {
  it('la vignette pays rend le TEI local, la retenue à la source et le CA converti au cours du mois (données moteur)', () => {
    monterCockpit(etatMonde())
    ouvrirOnglet('Monde')
    const vignette = screen.getByTestId('vignette-pays-US')
    const paramsUS = COUNTRIES_2026.US
    // TEI local = taux que le turnResolver applique (réduit s'il existe, sinon standard).
    expect(
      within(vignette).getAllByText(enPourcentage(paramsUS.is.reduit ?? paramsUS.is.standard))
        .length,
    ).toBeGreaterThan(0)
    expect(
      within(vignette).getByText(enPourcentage(paramsUS.retenueSourceDividendesVersFR)),
    ).toBeInTheDocument()
    expect(normaliser(vignette.textContent)).toContain('1 € = 1,2 USD')
    // Contre-valeur du mois : CA en EUR de référence × (cours de départ / cours du mois) —
    // même convention de cotation que le moteur (fx.ts, golden T21).
    const caConverti = 260_000 * (FX_2026.coursDepart.USD / 1.2)
    const attendu = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(
      caConverti,
    )
    expect(normaliser(vignette.textContent)).toContain(normaliser(attendu))
  })

  it('embargo et choc de change actifs : badges rendus, flux affichés suspendus', () => {
    const etat = etatMonde()
    const extension = etat as EtatEvenements
    extension.embargos = [{ pays: 'US', moisFin: etat.meta.mois + 3 }]
    extension.chocsChange = [{ pays: 'US', facteur: 0.85, moisFin: etat.meta.mois + 2 }]
    monterCockpit(etat)
    ouvrirOnglet('Monde')
    const vignette = screen.getByTestId('vignette-pays-US')
    expect(within(vignette).getByText('Embargo')).toBeInTheDocument()
    expect(within(vignette).getByText('Choc de change ×0,85')).toBeInTheDocument()
    expect(within(vignette).getByText('Flux suspendus')).toBeInTheDocument()
  })

  it('les flux intragroupe du rapport (fees, dividendes) sont rendus tels quels, flèche vers la holding', () => {
    const rapport = rapportAvecConsolidation()
    rapport.encaissements = [
      { libelle: 'Management fees — Conseil US Inc.', montant: 10_000 },
      {
        libelle: 'Dividende remonté — Conseil US Inc. (net de retenue à la source)',
        montant: 45_000,
      },
    ]
    rapport.alertes = [
      'Retenue à la source — États-Unis : 2500 € prélevés (taux conventionnel 5 %), ' +
        "crédit d'impôt conventionnel de 2500 € imputable sur l'IS français.",
    ]
    monterCockpit(etatMonde(), { dernierRapport: rapport })
    ouvrirOnglet('Monde')
    const flux = screen.getByRole('list', { name: 'Flux intragroupe du mois' })
    expect(normaliser(flux.textContent)).toContain('Conseil US Inc.')
    expect(normaliser(flux.textContent)).toContain('10 000,00 €')
    expect(normaliser(flux.textContent)).toContain('45 000,00 €')
    expect(normaliser(flux.textContent)).toContain('(Dividende)')
    // La retenue à la source du dernier dividende (alerte moteur) est reprise sur la vignette.
    const vignette = screen.getByTestId('vignette-pays-US')
    expect(
      within(vignette).getByText(/Retenue à la source — États-Unis : 2500 € prélevés/),
    ).toBeInTheDocument()
  })
})

describe('Cockpit acte V — implantation à l’étranger', () => {
  it("la fiche pays lit COUNTRIES_2026 et « Constituer la filiale » pousse creerFilialeEtrangere à la clôture", () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatMonde(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Monde')
    fireEvent.change(screen.getByLabelText("Pays d'implantation"), { target: { value: 'DE' } })
    const coutAttendu = new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(COUNTRIES_2026.DE.coutImplantationFiliale)
    const carte = screen
      .getByText("Implantation à l'étranger — constitution de filiale")
      .closest('section')
    expect(carte).not.toBeNull()
    expect(normaliser(carte?.textContent)).toContain(normaliser(coutAttendu))
    fireEvent.change(screen.getByLabelText('Dotation en capital (€)'), {
      target: { value: '500000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Constituer la filiale — Allemagne' }))
    expect(screen.getByText(/Filiale étrangère — Allemagne/)).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.creerFilialeEtrangere).toEqual({
      pays: 'DE',
      capital: 500_000,
    })
  })

  it('un embargo sur le pays choisi désactive la constitution', () => {
    const etat = etatMonde()
    ;(etat as EtatEvenements).embargos = [{ pays: 'CN', moisFin: etat.meta.mois + 6 }]
    monterCockpit(etat)
    ouvrirOnglet('Monde')
    fireEvent.change(screen.getByLabelText("Pays d'implantation"), { target: { value: 'CN' } })
    fireEvent.change(screen.getByLabelText('Dotation en capital (€)'), {
      target: { value: '500000' },
    })
    expect(
      screen.getByRole('button', { name: 'Constituer la filiale — Chine' }),
    ).toBeDisabled()
    expect(screen.getByText(/Mesures restrictives en vigueur — Chine/)).toBeInTheDocument()
  })

  it("l'implantation annulée au parapheur ne part pas à la clôture", () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatMonde(), { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Monde')
    fireEvent.change(screen.getByLabelText('Dotation en capital (€)'), {
      target: { value: '250000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Constituer la filiale — / }))
    fireEvent.click(screen.getByRole('button', { name: "Annuler l'implantation" }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.creerFilialeEtrangere).toBeUndefined()
  })
})

describe('Cockpit acte V — carte Bourse', () => {
  it("sans filiale étrangère ni cotation, la carte Bourse vit dans l'onglet Groupe avec les conditions de la donnée", () => {
    monterCockpit(etatActe4())
    ouvrirOnglet('Groupe')
    const carte = screen.getByText('Bourse — Euronext Paris').closest('section')
    expect(carte).not.toBeNull()
    const montantMin = new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(GROWTH_2026.financement.ipo.montantMin)
    expect(normaliser(carte?.textContent)).toContain(normaliser(montantMin))
    expect(normaliser(carte?.textContent)).toContain(
      String(GROWTH_2026.financement.ipo.anneesComptesCertifiesMin),
    )
  })

  it('la prévisualisation structurerIPO est fidèle au moteur et NE MUTE PAS la cap table de l’état', () => {
    const etat = etatActe4()
    etat.capTable = {
      parts: [
        { id: 'fondateur', nom: 'Compagnie Générale des Dossiers', role: 'FONDATEUR', pct: 0.8 },
        { id: 'inv-seed', nom: 'Fonds Seed', role: 'INVESTISSEUR', pct: 0.2 },
      ],
    }
    // 3 exercices de comptes certifiés — même libellé pivot que le moteur (honoraires CAC payés).
    etat.historique = [10, 22, 34].map((mois) => ({
      ...rapportDeBase(mois),
      decaissements: [{ libelle: 'Honoraires du commissaire aux comptes', montant: 5_000 }],
    }))
    const referenceCapTable = etat.capTable
    const clicheCapTable = JSON.stringify(etat.capTable)
    monterCockpit(etat, { dernierRapport: rapportAvecConsolidation() })
    ouvrirOnglet('Groupe')
    fireEvent.click(screen.getByRole('button', { name: 'Entrer en bourse' }))
    fireEvent.change(screen.getByLabelText('Augmentation de capital visée (€)'), {
      target: { value: '20000000' },
    })
    const previsualisation = screen.getByTestId('previsualisation-ipo')
    // Le même calcul PUR que l'UI compose : valorisation indicative moteur → structurerIPO.
    const attendu = structurerIPO({
      capTable: structuredClone(referenceCapTable),
      valorisationPreIPO: valorisationSimple({
        ebitdaAnnuel: 100_000 * 12,
        multiple: multiplesSectoriels('conseil-b2b'),
      }),
      montantLeve: 20_000_000,
    })
    expect(normaliser(previsualisation.textContent)).toContain(
      enPourcentage(attendu.flottantPct),
    )
    // AUCUNE mutation : même référence, même contenu octet à octet.
    expect(useGameStore.getState().etat?.capTable).toBe(referenceCapTable)
    expect(JSON.stringify(referenceCapTable)).toBe(clicheCapTable)
  })

  it('« Signer le prospectus » pousse entrerEnBourse à la clôture', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatActe4()
    etat.historique = [10, 22, 34].map((mois) => ({
      ...rapportDeBase(mois),
      decaissements: [{ libelle: 'Honoraires du commissaire aux comptes', montant: 5_000 }],
    }))
    monterCockpit(etat, {
      dernierRapport: rapportAvecConsolidation(),
      finDuMois: finDuMoisSpy,
    })
    ouvrirOnglet('Groupe')
    fireEvent.click(screen.getByRole('button', { name: 'Entrer en bourse' }))
    fireEvent.change(screen.getByLabelText('Augmentation de capital visée (€)'), {
      target: { value: '20000000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Signer le prospectus' }))
    expect(screen.getByText(/Introduction en bourse — /)).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.entrerEnBourse).toEqual({
      montantLeve: 20_000_000,
    })
  })

  it("sans historique de comptes certifiés, le motif d'inéligibilité du moteur est affiché", () => {
    monterCockpit(etatActe4())
    ouvrirOnglet('Groupe')
    fireEvent.click(screen.getByRole('button', { name: 'Entrer en bourse' }))
    fireEvent.change(screen.getByLabelText('Augmentation de capital visée (€)'), {
      target: { value: '20000000' },
    })
    const motifs = screen.getByRole('list', { name: "Motifs d'inéligibilité" })
    expect(
      within(motifs).getByText(/exercices de comptes certifiés — vous en présentez 0/),
    ).toBeInTheDocument()
  })

  it('société cotée : flottant et frais de cotation affichés ; le profit warning pousse reponseProfitWarning', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatCote()
    ;(etat as EtatEvenements).profitWarningExige = true
    monterCockpit(etat, {
      dernierRapport: rapportAvecConsolidation(),
      finDuMois: finDuMoisSpy,
    })
    ouvrirOnglet('Monde')
    const carteCotee = screen
      .getByText('Bourse — société cotée (Euronext Paris)')
      .closest('section')
    expect(carteCotee).not.toBeNull()
    expect(within(carteCotee as HTMLElement).getByText('30,0 %')).toBeInTheDocument() // flottant de l'état
    expect(screen.getByText(/prélevés chaque avril/)).toBeInTheDocument()
    expect(screen.getByTestId('valorisation-indicative')).toBeInTheDocument()
    expect(
      screen.getByText('Avertissement sur résultats exigé par le conseil'),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: "Publier l'avertissement (communiquer)" }),
    )
    expect(
      screen.getByText('Avertissement sur résultats — publication au marché'),
    ).toBeInTheDocument()
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.reponseProfitWarning).toBe('COMMUNIQUER')
  })

  it('« taire » annulé au parapheur ne part pas ; re-signé, il part', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatCote()
    ;(etat as EtatEvenements).profitWarningExige = true
    monterCockpit(etat, { finDuMois: finDuMoisSpy })
    ouvrirOnglet('Monde')
    fireEvent.click(screen.getByRole('button', { name: 'Garder le silence (taire)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la réponse' }))
    fireEvent.click(screen.getByRole('button', { name: 'Garder le silence (taire)' }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.reponseProfitWarning).toBe('TAIRE')
  })
})

describe('Cockpit acte V — bannière OPA hostile', () => {
  function etatSousOPA(): EtatPartie {
    const etat = etatCote()
    etat.capTable = {
      parts: [
        { id: 'fondateur', nom: 'Compagnie Générale des Dossiers', role: 'FONDATEUR', pct: 0.7 },
        { id: 'flottant', nom: 'Marché (flottant)', role: 'INVESTISSEUR', pct: 0.3 },
      ],
    }
    etat.opaEnCours = { titresAcquisPct: 0.12, primePct: 0.32, lanceeAuMois: 38 }
    return etat
  }

  it("la bannière surplombe tous les onglets : jauge au seuil de la donnée, prime de l'état, alertes du rapport", () => {
    const rapport = rapportDeBase(40)
    rapport.alertes = [
      "OPA en cours : l'initiateur détient 12,0 % du capital (seuil de contrôle 30 %) — 18,0 % restent à ramasser.",
    ]
    monterCockpit(etatSousOPA(), { dernierRapport: rapport })
    // Onglet Guichet par défaut : la bannière est déjà là, sans naviguer.
    const banniere = screen.getByRole('region', { name: 'OPA hostile en cours' })
    const jauge = within(banniere).getByRole('meter', {
      name: "Titres acquis par l'initiateur",
    })
    expect(jauge).toHaveAttribute(
      'aria-valuemax',
      String(GROWTH_2026.opa.seuilControle),
    )
    expect(jauge).toHaveAttribute('aria-valuenow', '0.12')
    expect(within(banniere).getByText('32 %')).toBeInTheDocument() // prime d'offre de l'état
    expect(
      within(banniere).getByText(/18,0 % restent à ramasser/),
    ).toBeInTheDocument()
  })

  it("le rachat d'actions pousse rachatActionsDefense, annulable au parapheur", () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    monterCockpit(etatSousOPA(), { finDuMois: finDuMoisSpy })
    fireEvent.change(screen.getByLabelText("Rachat d'actions au prix d'offre (€)"), {
      target: { value: '100000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Racheter des actions' }))
    expect(screen.getByText(/Défense anti-OPA — rachat d'actions/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler le rachat' }))
    fireEvent.change(screen.getByLabelText("Rachat d'actions au prix d'offre (€)"), {
      target: { value: '150000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Racheter des actions' }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.rachatActionsDefense).toEqual({
      montant: 150_000,
    })
  })

  it('le chevalier blanc exige la réputation minimale : actif à 4,5, désactivé à 2', () => {
    const finDuMoisSpy = vi.fn(async (_decisions: DecisionsMensuelles) => {})
    const etat = etatSousOPA()
    etat.entreprise.reputation = 4.5
    monterCockpit(etat, { finDuMois: finDuMoisSpy })
    fireEvent.click(screen.getByRole('button', { name: 'Appeler un chevalier blanc' }))
    cloturer()
    expect(finDuMoisSpy.mock.calls[0]?.[0]?.chevalierBlanc).toBe(true)
    cleanup()
    const etatFaible = etatSousOPA()
    etatFaible.entreprise.reputation = 2
    monterCockpit(etatFaible)
    expect(
      screen.getByRole('button', { name: 'Appeler un chevalier blanc' }),
    ).toBeDisabled()
    expect(screen.getByText(/Réputation insuffisante/)).toBeInTheDocument()
  })
})

describe('Cockpit acte V — conformité mondiale (Pilier 2, CBAM, prix de transfert)', () => {
  it('les agrégats de l’état sont rendus tels quels : top-up constaté, cumuls CBAM, assiette PT par pays', () => {
    const etat = etatMonde()
    etat.topUpPilier2Du = 600_000
    etat.cbamTonnesAnnee = 123.4
    etat.cbamCoutRegleAnnee = 8_000
    etat.assiettePrixTransfert = { US: 50_000 }
    const rapport = rapportAvecConsolidation()
    rapport.decaissements = [
      {
        libelle: 'Certificats CBAM — imports acier (ajustement carbone aux frontières)',
        montant: 1_200,
      },
    ]
    monterCockpit(etat, { dernierRapport: rapport })
    ouvrirOnglet('Monde')
    expect(normaliser(screen.getByTestId('pilier2-topup').textContent)).toContain(
      '600 000,00 €',
    )
    expect(normaliser(screen.getByTestId('cbam-tonnes').textContent)).toContain('123,4 t')
    expect(normaliser(screen.getByTestId('cbam-cout').textContent)).toContain('8 000,00 €')
    const assietteUS = screen.getByTestId('pt-assiette-US')
    expect(normaliser(assietteUS.textContent)).toContain('États-Unis')
    expect(normaliser(assietteUS.textContent)).toContain('50 000,00 €')
  })

  it('hors des champs : Pilier 2 « hors champ », CBAM « hors du champ », aucun écart PT', () => {
    monterCockpit(etatMonde())
    ouvrirOnglet('Monde')
    expect(screen.getByText('Hors champ')).toBeInTheDocument()
    expect(screen.getByText(/Hors du champ à ce jour/)).toBeInTheDocument()
    expect(screen.getByText(/Aucun écart accumulé/)).toBeInTheDocument()
  })
})
