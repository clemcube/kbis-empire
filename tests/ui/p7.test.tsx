// @vitest-environment jsdom
// UI de la couche IA et de la pédagogie (P7) — salle de négociation (courrier interactif
// branché sur les sessions du store, rules par défaut : ZÉRO réseau), jauge IA, réglages
// (clés en localStorage UNIQUEMENT — jamais dans l'état de partie ni un export), carte
// « Le saviez-vous ? » en bannette et codex « Permis d'entreprendre » (les {ref:} rendus
// avec les VRAIS montants des fichiers de vérité, quiz à feedback immédiat).
// Les états de test sont construits par le VRAI moteur (creerPartie) puis patchés VIA l'état ;
// les bornes attendues sont recalculées par les MÊMES fonctions moteur (R2), jamais recopiées.

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { creerPartie } from '../../src/engine/sim/init'
import { bornesInterviewDepuisEtat } from '../../src/engine/nego/bornes'
import type { EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { CODEX, formaterRefCodex } from '../../src/data/codex'
import { SAVIEZ_VOUS } from '../../src/data/saviezVous'
import { CLE_REGLAGES_IA } from '../../src/ai/reglages'
import { useGameStore } from '../../src/store/gameStore'
import { Cockpit } from '../../src/ui/cockpit/Cockpit'
import { Codex } from '../../src/ui/ecrans/Codex'
import { FinDeRun } from '../../src/ui/ecrans/FinDeRun'
import { ReglagesIA } from '../../src/ui/ecrans/ReglagesIA'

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

// ————————————————————————— Fabriques d'état —————————————————————————

/** Partie d'acte I avec de quoi négocier un prêt (trésorerie et CA encaissé patchés VIA
 *  l'état — mêmes conventions que tests/store/negociation.test.ts). DECOUVERTE :
 *  l'auto-signature du guichet évite le garde-fou de clôture, hors sujet ici. */
function etatNegociable(): EtatPartie {
  const etat = creerPartie({
    seed: 20260707,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Bureau des Négociations',
    statut: 'SASU',
    difficulte: 'DECOUVERTE',
    modeRun: 'EMPIRE',
  })
  etat.treso = 100_000
  etat.compteurs.caEncaisseMoisPrecedent = 20_000
  etat.compteurs.caFactureAnnee = 240_000
  return etat
}

/** État d'acte III (52 ETP en pools) : NAO ouverte + cap table — pour les points d'entrée
 *  « Négocier » de la Direction (mêmes conventions que tests/ui/acte3.test.tsx). */
function etatActe3(): EtatPartie {
  const etat = etatNegociable()
  etat.meta = { ...etat.meta, mois: 30, moisCalendaire: 6, annee: 2028 }
  etat.salaries = []
  etat.poolsETP = [
    { service: 'PRODUCTION', etp: 40, brutMoyenMensuel: 2_400 },
    { service: 'COMMERCIAL', etp: 12, brutMoyenMensuel: 2_800 },
  ]
  etat.climatSocial = 55
  etat.compteurs.masseSalarialeAnnee = 300_000
  etat.compteurs.caN1 = 900_000
  etat.naoEnCours = {
    bornes: { augmentationMin: 0.01, augmentationMax: 0.04, primeMax: 600 },
    moisOuverture: 29,
  }
  etat.capTable = {
    parts: [
      { id: 'fondateur', nom: 'Bureau des Négociations', role: 'FONDATEUR', pct: 0.8 },
      { id: 'inv-1', nom: 'Fonds SEED', role: 'INVESTISSEUR', pct: 0.2 },
    ],
  }
  return etat
}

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
  localStorage.clear()
})

afterEach(cleanup)

// ————————————————————————— Salle de négociation — prêt, de bout en bout —————————————————————————

/** Ouvre la négociation de prêt depuis le panneau des décisions (50 000 € sur 48 mois). */
async function ouvrirNegoPret(): Promise<void> {
  fireEvent.change(screen.getByLabelText(/Montant sollicité/), { target: { value: '50000' } })
  fireEvent.change(screen.getByLabelText('Durée de remboursement (mois)'), {
    target: { value: '48' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Négocier avec le banquier' }))
  await waitFor(() =>
    expect(
      screen.getByRole('dialog', { name: /prêt bancaire professionnel/ }),
    ).toBeInTheDocument(),
  )
}

describe('Salle de négociation — prêt bancaire (rules, zéro réseau)', () => {
  it('de bout en bout : courrier du banquier, issue tamponnée ACCORDÉ, signature au parapheur, prêt réel à la clôture', async () => {
    monterCockpit(etatNegociable())
    await ouvrirNegoPret()

    const salle = screen.getByRole('dialog', { name: /prêt bancaire professionnel/ })
    expect(salle).toHaveAttribute('aria-modal', 'true')
    // Papier à en-tête + compteur d'échanges restants.
    expect(within(salle).getAllByText('Le banquier').length).toBeGreaterThanOrEqual(1)
    expect(within(salle).getByTestId('echanges-restants')).toHaveTextContent(/^\d+$/)
    // Le persona a écrit (session rules seedée — au moins une réplique).
    const session = useGameStore.getState().negociation
    expect(session?.messages.some((m) => m.auteur === 'PERSONA')).toBe(true)
    // L'issue clampée s'affiche tamponnée.
    const issue = within(salle).getByTestId('issue-negociation')
    expect(within(issue).getByText('ACCORDÉ')).toBeInTheDocument()
    expect(within(issue).getByText(/Prêt bancaire — 50 000,00 € sur 48 mois au taux de/)).toBeInTheDocument()

    // Signature : l'issue part au parapheur de direction, la salle se referme.
    fireEvent.click(within(salle).getByRole('button', { name: 'Signer au parapheur' }))
    expect(screen.queryByRole('dialog', { name: /prêt bancaire professionnel/ })).toBeNull()
    expect(useGameStore.getState().negociation).toBeNull()
    const parapheur = screen.getByRole('list', { name: 'Décisions de direction en attente' })
    expect(within(parapheur).getByText(/Prêt négocié — 50 000,00 € sur 48 mois/)).toBeInTheDocument()

    // Clôture : le moteur applique la décision négociée — le prêt est dans l'état, au taux
    // borné dans la fourchette LÉGALE (le turnResolver re-clampe, R2).
    fireEvent.click(screen.getByRole('button', { name: /Fin du mois/i }))
    await waitFor(() => expect(useGameStore.getState().etat?.meta.mois).toBe(2))
    const pret = useGameStore.getState().etat?.prets.find((p) => p.type === 'BANCAIRE')
    expect(pret).toBeDefined()
    const { tauxMin, tauxMax } = LEGAL_FR_2026.aidesCreateur.pretBancaire
    expect(pret!.tauxAnnuel).toBeGreaterThanOrEqual(tauxMin)
    expect(pret!.tauxAnnuel).toBeLessThanOrEqual(tauxMax)
  })

  it('déterministe (R6) : même seed ⇒ mêmes répliques et même issue à travers l’UI', async () => {
    monterCockpit(etatNegociable())
    await ouvrirNegoPret()
    const premiere = JSON.stringify({
      messages: useGameStore.getState().negociation?.messages,
      issue: useGameStore.getState().negociation?.issue,
    })

    cleanup()
    useGameStore.setState(useGameStore.getInitialState(), true)
    monterCockpit(etatNegociable())
    await ouvrirNegoPret()
    const seconde = JSON.stringify({
      messages: useGameStore.getState().negociation?.messages,
      issue: useGameStore.getState().negociation?.issue,
    })
    expect(seconde).toBe(premiere)
  })
})

// ————————————————————————— Points d'entrée NAO, levée, interview —————————————————————————

describe('Points d’entrée « Négocier »', () => {
  it('NAO : « Négocier avec le délégué » ouvre la salle, l’issue est la proposition clampée dans les bornes moteur', async () => {
    const etat = monterCockpit(etatActe3())
    fireEvent.click(screen.getByRole('tab', { name: 'Direction' }))
    fireEvent.click(screen.getByRole('button', { name: 'Négocier avec le délégué' }))
    await waitFor(() =>
      expect(
        screen.getByRole('dialog', { name: /Négociation annuelle obligatoire/ }),
      ).toBeInTheDocument(),
    )
    const salle = screen.getByRole('dialog', { name: /Négociation annuelle obligatoire/ })
    expect(within(salle).getAllByText('Le délégué syndical').length).toBeGreaterThanOrEqual(1)
    const bornes = etat.naoEnCours!.bornes
    const issue = useGameStore.getState().negociation?.issue?.propositionNAO
    expect(issue).toBeDefined()
    expect(issue!.augmentation).toBeGreaterThanOrEqual(bornes.augmentationMin)
    expect(issue!.augmentation).toBeLessThanOrEqual(bornes.augmentationMax)
    expect(issue!.prime).toBeGreaterThanOrEqual(0)
    expect(issue!.prime).toBeLessThanOrEqual(bornes.primeMax)

    fireEvent.click(within(salle).getByRole('button', { name: 'Signer au parapheur' }))
    const parapheur = screen.getByRole('list', { name: 'Décisions de direction en attente' })
    expect(within(parapheur).getByText(/Proposition NAO —/)).toBeInTheDocument()
  })

  it('levée : « Négocier avec le fonds » (modale de levée) ouvre la salle TERM_SHEET, pré-money dans la fourchette figée', async () => {
    monterCockpit(etatActe3())
    fireEvent.click(screen.getByRole('tab', { name: 'Direction' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lever des fonds' }))
    fireEvent.change(screen.getByLabelText('Montant recherché (€)'), {
      target: { value: '2000000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Négocier avec le fonds' }))
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: /term sheet/ })).toBeInTheDocument(),
    )
    const session = useGameStore.getState().negociation
    expect(session?.donnees.type).toBe('TERM_SHEET')
    const bornes = session!.donnees.type === 'TERM_SHEET' ? session!.donnees.bornes : null
    const levee = session?.issue?.leveeDeFonds
    expect(levee).toBeDefined()
    expect(levee!.montant).toBe(2_000_000)
    expect(levee!.preMoney).toBeGreaterThanOrEqual(bornes!.valoPreMin)
    expect(levee!.preMoney).toBeLessThanOrEqual(bornes!.valoPreMax)
  })

  it('interview de crise : le pli de presse porte « Accorder une interview », le delta de réputation reste borné moteur', async () => {
    const etat = etatNegociable()
    etat.evenementsEnAttente = [{ evenementId: 'enquete-journaliste', moisTirage: 1 }]
    monterCockpit(etat)
    fireEvent.click(screen.getByRole('button', { name: 'Accorder une interview (négocier)' }))
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: /Interview/ })).toBeInTheDocument(),
    )
    const salle = screen.getByRole('dialog', { name: /Interview/ })
    expect(within(salle).getAllByText('La journaliste').length).toBeGreaterThanOrEqual(1)
    const bornes = bornesInterviewDepuisEtat(etat)
    const issue = useGameStore.getState().negociation?.issue?.reponseInterview
    expect(issue).toBeDefined()
    expect(issue!.deltaReputation).toBeGreaterThanOrEqual(bornes.deltaReputationMin)
    expect(issue!.deltaReputation).toBeLessThanOrEqual(bornes.deltaReputationMax)

    fireEvent.click(within(salle).getByRole('button', { name: 'Signer au parapheur' }))
    const parapheur = screen.getByRole('list', { name: 'Décisions de direction en attente' })
    expect(within(parapheur).getByText(/Interview accordée — réputation/)).toBeInTheDocument()
  })
})

// ————————————————————————— Jauge IA —————————————————————————

describe('Jauge IA', () => {
  it('au pied du cockpit : « hors-ligne (règles) » par défaut, ton administratif', () => {
    monterCockpit(etatNegociable())
    const jauge = screen.getByTestId('jauge-ia')
    expect(jauge).toHaveTextContent('IA :')
    expect(jauge).toHaveTextContent('hors-ligne (règles)')
    expect(jauge).toHaveTextContent(/le conseiller est en congé/)
  })

  it('reflète l’état du store après une négociation servie par rules', async () => {
    monterCockpit(etatNegociable())
    await ouvrirNegoPret()
    expect(useGameStore.getState().ia).toEqual({ providerActif: 'rules', enFallback: false })
    // Deux jauges à l'écran (pied du cockpit + salle) — toutes disent la même chose.
    for (const jauge of screen.getAllByTestId('jauge-ia')) {
      expect(jauge).toHaveTextContent('hors-ligne (règles)')
    }
  })
})

// ————————————————————————— Réglages IA —————————————————————————

describe('Réglages IA', () => {
  it('saisie de clé en champ password, avertissement local, enregistrement en localStorage', () => {
    render(<ReglagesIA onFermer={vi.fn()} />)
    const modale = screen.getByRole('dialog', { name: "Réglages de l'IA" })
    expect(modale).toHaveAttribute('aria-modal', 'true')
    expect(
      within(modale).getByText(/stockées sur votre appareil uniquement/),
    ).toBeInTheDocument()

    const champCle = within(modale).getByLabelText('Clé API Groq')
    expect(champCle).toHaveAttribute('type', 'password')
    fireEvent.change(champCle, { target: { value: 'gsk_test_1234567890' } })
    fireEvent.click(within(modale).getByRole('radio', { name: /Groq/ }))
    fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer les réglages' }))

    const brut = localStorage.getItem(CLE_REGLAGES_IA)
    expect(brut).not.toBeNull()
    const reglages = JSON.parse(brut as string)
    expect(reglages.providerChoisi).toBe('groq')
    expect(reglages.cles.groq).toBe('gsk_test_1234567890')
  })

  it('la clé ne fuit JAMAIS dans l’état de partie, une sauvegarde ou un export (R4)', () => {
    localStorage.setItem(
      CLE_REGLAGES_IA,
      JSON.stringify({ providerChoisi: 'groq', cles: { groq: 'gsk_secret_fuite' } }),
    )
    useGameStore.getState().nouvellePartie({
      seed: 42,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Cabinet Étanche',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'SPRINT',
    })
    expect(JSON.stringify(useGameStore.getState().etat)).not.toContain('gsk_secret_fuite')
    expect(useGameStore.getState().exporterJSON()).not.toContain('gsk_secret_fuite')
  })

  it('test de disponibilité : « rules » répond toujours ; barre WebLLM absente tant que rien ne se télécharge', async () => {
    render(<ReglagesIA onFermer={vi.fn()} />)
    const modale = screen.getByRole('dialog', { name: "Réglages de l'IA" })
    fireEvent.click(within(modale).getByRole('radio', { name: /Hors-ligne/ }))
    fireEvent.click(within(modale).getByRole('button', { name: 'Tester la disponibilité' }))
    await waitFor(() =>
      expect(within(modale).getByRole('status')).toHaveTextContent(/Disponible/),
    )
    expect(within(modale).queryByRole('progressbar')).toBeNull()
    // WebLLM : le préchargement (2 Go) n'existe qu'en opt-in explicite — bouton dédié.
    fireEvent.click(within(modale).getByRole('radio', { name: /WebLLM/ }))
    expect(
      within(modale).getByRole('button', { name: /Précharger le modèle/ }),
    ).toBeInTheDocument()
  })
})

// ————————————————————————— « Le saviez-vous ? » —————————————————————————

describe('Carte « Le saviez-vous ? »', () => {
  it('rendue en bannette quand le rapport la pose, au surligneur, avec le texte de la carte data', () => {
    const carte = SAVIEZ_VOUS.find((c) => c.id === 'sv/premiere-tva')
    expect(carte).toBeDefined()
    monterCockpit(etatNegociable(), {
      dernierRapport: rapportTest({ saviezVous: 'sv/premiere-tva' }),
    })
    const encart = screen.getByTestId('carte-saviez-vous')
    expect(within(encart).getByText('Le saviez-vous ?')).toBeInTheDocument()
    expect(within(encart).getByText(carte!.texte)).toBeInTheDocument()
  })

  it('le renvoi codex ouvre la fiche liée, avec les VRAIS montants résolus (R1)', () => {
    monterCockpit(etatNegociable(), {
      dernierRapport: rapportTest({ saviezVous: 'sv/premiere-tva' }),
    })
    fireEvent.click(screen.getByRole('button', { name: 'Consulter la fiche du codex' }))
    const codex = screen.getByRole('dialog', { name: "Permis d'entreprendre" })
    // sv/premiere-tva → codex/ca3 : la fiche s'ouvre directement.
    expect(within(codex).getByText('CA3 : la TVA au réel normal')).toBeInTheDocument()
    // Les {ref:} sont devenus les montants des fichiers de vérité — aucun jeton résiduel.
    const tauxNormal = formaterRefCodex('LEGAL_FR_2026.tva.taux.NORMAL')
    expect(within(codex).getByText(new RegExp(`${tauxNormal} % normal`))).toBeInTheDocument()
    expect(codex.textContent).not.toContain('{ref:')
  })
})

// ————————————————————————— Codex « Permis d'entreprendre » —————————————————————————

describe('Codex « Permis d’entreprendre »', () => {
  it('liste les fiches par acte puis rend une fiche avec les montants des fichiers de vérité', () => {
    render(<Codex onFermer={vi.fn()} />)
    const modale = screen.getByRole('dialog', { name: "Permis d'entreprendre" })
    expect(modale).toHaveAttribute('aria-modal', 'true')
    expect(within(modale).getByText('Acte I — Le guichet du créateur')).toBeInTheDocument()
    expect(within(modale).getByText('Acte IV — Le groupe')).toBeInTheDocument()
    // Les 24 fiches sont proposées.
    for (const fiche of Object.values(CODEX)) {
      expect(within(modale).getByText(fiche.titre)).toBeInTheDocument()
    }

    fireEvent.click(
      within(modale).getByText(`Déclarer son CA à l'URSSAF (micro-entreprise)`),
    )
    // Le taux VENTES vient de LEGAL_FR_2026 via formaterRefCodex — jamais écrit en dur.
    const tauxVentes = formaterRefCodex('LEGAL_FR_2026.micro.cotisations.VENTES')
    expect(
      within(modale).getByText(new RegExp(`${tauxVentes} % pour les ventes`)),
    ).toBeInTheDocument()
    expect(modale.textContent).not.toContain('{ref:')
  })

  it('quiz jouable : feedback immédiat (AJOURNÉ puis REÇU) et score de session', () => {
    render(<Codex onFermer={vi.fn()} />)
    const modale = screen.getByRole('dialog', { name: "Permis d'entreprendre" })

    // Mauvaise réponse sur la fiche micro : AJOURNÉ, explication, choix verrouillés.
    const ficheMicro = CODEX['codex/urssaf-micro']
    fireEvent.click(within(modale).getByText(ficheMicro.titre))
    const quizMicro = ficheMicro.quiz!
    const mauvaise = quizMicro.choix.findIndex((_, i) => i !== quizMicro.bonneReponseIndex)
    fireEvent.click(within(modale).getByText(quizMicro.choix[mauvaise]!))
    expect(within(modale).getByText('AJOURNÉ')).toBeInTheDocument()
    expect(within(modale).getByText(new RegExp(quizMicro.explication.slice(0, 30)))).toBeInTheDocument()
    expect(within(modale).getByTestId('score-quiz')).toHaveTextContent('Quiz de la session : 0 / 1')
    // Verrouillé : on ne rejoue pas la même question.
    const boutonBonne = within(modale)
      .getByText(quizMicro.choix[quizMicro.bonneReponseIndex]!)
      .closest('button') as HTMLButtonElement
    expect(boutonBonne).toBeDisabled()

    // Bonne réponse sur la fiche CA3 : REÇU, le score de session progresse.
    fireEvent.click(within(modale).getByRole('button', { name: '← Retour à la liste des fiches' }))
    const ficheCA3 = CODEX['codex/ca3']
    fireEvent.click(within(modale).getByText(ficheCA3.titre))
    const quizCA3 = ficheCA3.quiz!
    fireEvent.click(within(modale).getByText(quizCA3.choix[quizCA3.bonneReponseIndex]!))
    expect(within(modale).getByText('REÇU')).toBeInTheDocument()
    expect(within(modale).getByTestId('score-quiz')).toHaveTextContent('Quiz de la session : 1 / 2')
  })

  it('FinDeRun : le relevé des obligations renvoie vers la fiche codex (fini « fiche à venir »)', () => {
    const etat = etatNegociable()
    if (etat.guichet === undefined) throw new Error('guichet absent de l’état de test')
    etat.guichet.releve = {
      URSSAF_MICRO: { dues: 12, aLHeure: 10, tardives: 2, taxeesOffice: 0 },
    }
    useGameStore.setState({ etat, ecran: 'FIN' })
    render(<FinDeRun />)
    fireEvent.click(
      screen.getByRole('button', { name: /Codex « Permis d'entreprendre » — consulter la fiche/ }),
    )
    const codex = screen.getByRole('dialog', { name: "Permis d'entreprendre" })
    expect(
      within(codex).getByText(`Déclarer son CA à l'URSSAF (micro-entreprise)`),
    ).toBeInTheDocument()
  })
})
