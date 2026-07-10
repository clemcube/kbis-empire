// Intégration P7 — critère de sortie « COUCHE IA BRANCHÉE » : tout est piloté UNIQUEMENT via
// useGameStore.getState(), RÉSEAU COUPÉ pour tout le fichier (fetch global remplacé par un
// stub qui jette — le jeu complet doit rester excellent en fallback rules, spec P7).
// Vérifie sur une partie REALISTE : (a) NAO ouverte par le moteur (climat < 60 en acte III)
// puis négociation COMPLÈTE avec le délégué syndical en rules — issue clampée dans
// naoEnCours.bornes, signée au parapheur (fusion dans les décisions de finDuMois), appliquée
// à la clôture (accord franc à la borne haute : augmentation des pools + prime décaissée) ;
// (b) déterminisme R6 : deux runs du même scénario octet à octet ; (c) « Le saviez-vous ? » —
// la première CA3 déclenche la carte au rapport, jamais deux fois sur 12 mois ; (d) réglages
// IA : une clé API vit dans localStorage SEULEMENT — jamais dans une save sérialisée ni dans
// la session (R4) — et le provider à clé qui échoue (réseau coupé) bascule en rules sans
// casser la partie.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { clear } from 'idb-keyval'
import { useGameStore } from '../../src/store/gameStore'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import type { IssueNegociation } from '../../src/ai/negociation'
import { CLE_REGLAGES_IA, sauverReglagesIA } from '../../src/ai/reglages'

// ————— Réseau coupé + localStorage factice pour TOUT le fichier —————
// La suite doit passer intégralement sans une seule sortie réseau : le stub JETTE.
const appelReseau = vi.fn((): never => {
  throw new Error('RÉSEAU INTERDIT — QA P7 : aucun test ne doit sortir sur le réseau.')
})
// Stockage injecté au niveau global : reglages.ts le découvre comme « localStorage » (les
// tests node n'en ont pas) — il reste UNIQUEMENT le réceptacle des réglages IA (R4).
const memoireStockage = new Map<string, string>()
const stockageFactice = {
  getItem: (cle: string): string | null => memoireStockage.get(cle) ?? null,
  setItem: (cle: string, valeur: string): void => {
    memoireStockage.set(cle, valeur)
  },
  removeItem: (cle: string): void => {
    memoireStockage.delete(cle)
  },
}

beforeAll(async () => {
  await clear()
  vi.stubGlobal('fetch', appelReseau)
  vi.stubGlobal('localStorage', stockageFactice)
})

afterAll(() => {
  vi.unstubAllGlobals()
})

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

/** Matelas de trésorerie de test : on mesure la MÉCANIQUE P7 (négociation, clamp, parapheur),
 *  pas l'équilibrage économique (P9). */
const TRESO_TEST = 30_000_000

const CONFIG_NAO: CreerPartieInput = {
  seed: 20260710,
  archetypeId: 'atelier-laser',
  nomEntreprise: 'Forges de la Négociation',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'EMPIRE',
}

/** Partie REALISTE montée à l'acte III : 60 ETP en pools, climat social 55 (< 60 ⇒ le moteur
 *  désigne un délégué syndical et ouvre la NAO à la première clôture). */
function monterActe3(): void {
  useGameStore.setState(useGameStore.getInitialState(), true)
  useGameStore.getState().nouvellePartie(CONFIG_NAO)
  const patch = structuredClone(etatCourant())
  patch.treso = TRESO_TEST
  patch.salaries = []
  patch.climatSocial = 55
  patch.poolsETP = [
    { service: 'PRODUCTION', etp: 40, brutMoyenMensuel: 2_500 },
    { service: 'ADMIN', etp: 20, brutMoyenMensuel: 2_300 },
  ]
  useGameStore.setState({ etat: patch })
}

interface JournalNAO {
  bornes: { augmentationMin: number; augmentationMax: number; primeMax: number }
  /** Session close, JSON octet à octet (messages + issue + compteurs). */
  sessionJSON: string
  issue: IssueNegociation
  echangesJoues: number
  brutProductionAvantAccord: number
  rapportOuverture: RapportMensuel
  rapportCloture: RapportMensuel
  finalJSON: string
}

/** Scénario NAO complet, décisions 100 % scriptées (déterministe, R6) : ouverture moteur →
 *  négociation en rules jusqu'à terminaison → issue au parapheur → clôture. */
async function scenarioNAO(): Promise<JournalNAO> {
  // P8 — méta-progression remise à zéro : deux runs « identiques » doivent partir du même
  // profil (même seed + même méta ⇒ même run, achievements du rapport compris — R6).
  await clear()
  monterActe3()

  // Tour 1 : la clôture désigne le délégué syndical (climat 55 < 60) et ouvre la NAO.
  await useGameStore.getState().finDuMois({ signerToutParapheur: true })
  const rapportOuverture = useGameStore.getState().dernierRapport
  if (rapportOuverture === null) throw new Error('Tour 1 : aucun rapport produit.')
  const nao = etatCourant().naoEnCours
  if (nao === undefined) throw new Error('Tour 1 : la NAO ne s’est pas ouverte.')
  const bornes = structuredClone(nao.bornes)

  // Négociation COMPLÈTE avec le délégué syndical — demande d'ouverture volontairement
  // extravagante (50 % d'augmentation, 50 000 € de prime) : le clamp moteur doit mordre.
  await useGameStore.getState().ouvrirNegociation({
    type: 'NAO',
    proposition: { augmentation: 0.5, prime: 50_000 },
  })
  let session = useGameStore.getState().negociation
  let echangesJoues = 1
  let gardeFou = 0
  while (session !== null && !session.terminee && gardeFou < 8) {
    await useGameStore
      .getState()
      .repondreNegociation({ texte: 'Le comité de direction maintient sa proposition.' })
    session = useGameStore.getState().negociation
    echangesJoues += 1
    gardeFou += 1
  }
  if (session === null || !session.terminee) {
    throw new Error('La session de négociation NAO ne s’est jamais terminée.')
  }
  const issue = session.issue
  if (issue === null) throw new Error('Session NAO terminée sans issue signable.')
  const sessionJSON = JSON.stringify(session)
  const brutProductionAvantAccord = etatCourant().poolsETP![0]!.brutMoyenMensuel

  // Parapheur : l'issue (décision mensuelle standard, déjà clampée) part fusionnée dans les
  // décisions de la clôture — même patron que le parapheur de direction de l'UI.
  await useGameStore.getState().finDuMois({ signerToutParapheur: true, ...issue })
  const rapportCloture = useGameStore.getState().dernierRapport
  if (rapportCloture === null) throw new Error('Tour 2 : aucun rapport produit.')

  return {
    bornes,
    sessionJSON,
    issue,
    echangesJoues,
    brutProductionAvantAccord,
    rapportOuverture,
    rapportCloture,
    finalJSON: JSON.stringify(etatCourant()),
  }
}

let journal: JournalNAO

describe('NAO négociée de bout en bout — partie REALISTE, rules sans réseau (R2/R6)', () => {
  beforeAll(async () => {
    journal = await scenarioNAO()
  }, 60_000)

  it('la NAO est ouverte par le MOTEUR à la première clôture (climat 55 < 60, acte III)', () => {
    expect(journal.rapportOuverture.alertes.some((a) => a.includes('NAO ouvertes'))).toBe(true)
    expect(journal.bornes.augmentationMax).toBeGreaterThanOrEqual(journal.bornes.augmentationMin)
    expect(journal.bornes.primeMax).toBeGreaterThan(0)
  })

  it('la négociation aboutit en fallback rules : zéro appel réseau, jauge « rules » sans fallback', () => {
    expect(appelReseau).not.toHaveBeenCalled()
    expect(useGameStore.getState().ia.providerActif).toBe('rules')
    expect(useGameStore.getState().ia.enFallback).toBe(false)
    expect(journal.echangesJoues).toBeGreaterThanOrEqual(1)
    expect(journal.echangesJoues).toBeLessThanOrEqual(6)
  })

  it("l'issue est CLAMPÉE dans naoEnCours.bornes : la demande extravagante retombe exactement aux bornes", () => {
    const proposition = journal.issue.propositionNAO
    expect(proposition).toBeDefined()
    // 50 % > augmentationMax et 50 000 € > primeMax : le clamp mord aux deux bornes hautes.
    expect(proposition!.augmentation).toBe(journal.bornes.augmentationMax)
    expect(proposition!.prime).toBe(journal.bornes.primeMax)
  })

  it('la clôture APPLIQUE la décision signée : accord franc, pools augmentés, prime décaissée', () => {
    const final: EtatPartie = JSON.parse(journal.finalJSON)
    expect(final.naoEnCours).toBeUndefined()
    expect(final.naoAnneeFaite).toBe(final.meta.annee)
    expect(journal.rapportCloture.alertes.some((a) => a.includes('NAO : accord signé'))).toBe(true)
    // Proposition à la borne haute ≥ milieu de fourchette ⇒ accord franc, jamais de grève.
    expect(final.effetsActifs.some((e) => e.evenementId === 'nao-greve')).toBe(false)
    // Augmentation générale appliquée aux pools (brut × (1 + augmentation), à l'epsilon flottant).
    expect(final.poolsETP![0]!.brutMoyenMensuel).toBeCloseTo(
      journal.brutProductionAvantAccord * (1 + journal.bornes.augmentationMax),
      6,
    )
    // Prime décaissée : primeMax × 60 ETP, ligne dédiée du rapport.
    const prime = journal.rapportCloture.decaissements.find((l) =>
      l.libelle.startsWith('Prime NAO'),
    )
    expect(prime).toBeDefined()
    expect(prime!.montant).toBeCloseTo(journal.bornes.primeMax * 60, 6)
  })

  it('réconciliation de trésorerie EXACTE et chaînée sur les deux tours', () => {
    let tresoAttendue = TRESO_TEST
    for (const rapport of [journal.rapportOuverture, journal.rapportCloture]) {
      expect(rapport.tresoDebut).toBe(tresoAttendue)
      expect(
        Math.abs(
          rapport.tresoFin -
            (rapport.tresoDebut + rapport.totalEncaissements - rapport.totalDecaissements),
        ),
      ).toBeLessThanOrEqual(1e-6)
      tresoAttendue = rapport.tresoFin
    }
    const final: EtatPartie = JSON.parse(journal.finalJSON)
    expect(final.treso).toBe(tresoAttendue)
  })

  it('déterminisme R6 : un second run du même scénario est identique OCTET À OCTET', async () => {
    const second = await scenarioNAO()
    expect(second.sessionJSON).toBe(journal.sessionJSON)
    expect(JSON.stringify(second.issue)).toBe(JSON.stringify(journal.issue))
    expect(second.echangesJoues).toBe(journal.echangesJoues)
    expect(second.finalJSON).toBe(journal.finalJSON)
    expect(JSON.stringify(second.rapportCloture)).toBe(JSON.stringify(journal.rapportCloture))
  }, 60_000)
})

describe('« Le saviez-vous ? » à travers le store — première TVA, jamais deux fois', () => {
  it('la première CA3 pose la carte au rapport du tour 1, plus jamais ensuite sur 12 mois', async () => {
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie({
      seed: 4242,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Cabinet des Premières Fois',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
    })
    // SASU au réel normal dès la création (patch de test) : le premier pli CA3 tombe au tour 1.
    const patch = structuredClone(etatCourant())
    patch.entreprise.regimeTVA = 'REEL_NORMAL'
    patch.treso = 50_000
    useGameStore.setState({ etat: patch })

    const vues: string[] = []
    for (let tour = 1; tour <= 12; tour++) {
      await useGameStore.getState().finDuMois({ signerToutParapheur: true })
      const rapport = useGameStore.getState().dernierRapport
      if (rapport?.saviezVous !== undefined) vues.push(rapport.saviezVous)
      if (tour === 1) expect(rapport?.saviezVous).toBe('sv/premiere-tva')
    }
    // Jamais deux fois : la carte TVA une seule fois, et aucune carte répétée sur le run.
    expect(vues.filter((id) => id === 'sv/premiere-tva')).toHaveLength(1)
    expect(new Set(vues).size).toBe(vues.length)
    // La mémoire persistée de l'état est exactement la séquence montrée.
    expect(etatCourant().saviezVousVus).toEqual(vues)
  }, 60_000)
})

describe('réglages IA — la clé API vit dans localStorage SEULEMENT (R4), réseau coupé toléré', () => {
  const CLE_SECRETE = 'gsk_test_SECRETE_NE_DOIT_JAMAIS_FUIR_1234567890'

  afterAll(() => {
    // On rend le stockage vierge : les autres fichiers de tests ne partagent pas ce module,
    // mais l'hygiène vaut aussi pour les tests.
    memoireStockage.delete(CLE_REGLAGES_IA)
  })

  it('provider à clé + fetch qui jette : la négociation aboutit quand même (bascule rules)', async () => {
    sauverReglagesIA({ providerChoisi: 'groq', cles: { groq: CLE_SECRETE } })
    expect(memoireStockage.get(CLE_REGLAGES_IA)).toContain(CLE_SECRETE)

    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie({
      seed: 20260707,
      archetypeId: 'conseil-b2b',
      nomEntreprise: 'Bureau des Clés',
      statut: 'SASU',
      difficulte: 'REALISTE',
      modeRun: 'EMPIRE',
    })
    const patch = structuredClone(etatCourant())
    patch.treso = 100_000
    patch.compteurs.caEncaisseMoisPrecedent = 20_000
    patch.compteurs.caFactureAnnee = 240_000
    useGameStore.setState({ etat: patch })

    await useGameStore
      .getState()
      .ouvrirNegociation({ type: 'PRET', demande: { montant: 50_000, dureeMois: 48 } })

    // Groq a bien été tenté (clé présente) — le réseau a jeté, rules a pris le relais.
    expect(appelReseau).toHaveBeenCalled()
    const session = useGameStore.getState().negociation
    expect(session).not.toBeNull()
    expect(session!.messages.length).toBeGreaterThanOrEqual(1)
    expect(useGameStore.getState().ia.enFallback).toBe(true)
  }, 60_000)

  it('AUCUNE clé API dans une save sérialisée, ni dans la session, ni dans le store', () => {
    const exportJSON = useGameStore.getState().exporterJSON()
    expect(exportJSON).not.toContain(CLE_SECRETE)
    expect(exportJSON).not.toContain('gsk_')
    // La session de négociation (sérialisable, potentiellement persistée un jour) : rien.
    expect(JSON.stringify(useGameStore.getState().negociation)).not.toContain(CLE_SECRETE)
    // L'état COMPLET du store (JSON.stringify ignore les fonctions) : rien non plus.
    expect(JSON.stringify(useGameStore.getState())).not.toContain(CLE_SECRETE)
    // Et la clé est toujours là où elle doit être : le stockage local, nulle part ailleurs.
    expect(memoireStockage.get(CLE_REGLAGES_IA)).toContain(CLE_SECRETE)
  })
})
