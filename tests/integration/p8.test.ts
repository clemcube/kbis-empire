// Intégration P8 — critère de sortie « MÉTA-PROGRESSION & TUTORIEL » : tout est piloté
// UNIQUEMENT via useGameStore.getState(), comme le joueur. Sur une run DECOUVERTE réelle
// (food-truck, MICRO — l'expert-comptable virtuel signe le parapheur) :
// (a) le tutoriel avance sur les VRAIS déclencheurs — PREMIER_TOUR auto à la création,
//     signaux UI (bannette, parapheur, échéance URSSAF, fin de mois), puis auto-signaux du
//     store post-clôture (rapport, événement, saviez-vous) — jusqu'à `tutorielFait` persisté
//     à la fermeture de la dernière étape ; ordre strictement AVANT, jamais de recul ;
// (b) « premier-cerfa » est débloqué au tour EXACT de la première signature à l'heure
//     (premier pli URSSAF auto-signé), posé sur rapport.achievements et persisté dans la
//     méta (IndexedDB kbis:meta) — JAMAIS dans EtatPartie ni dans l'historique ;
// (c) la méta survit entre deux runs : succès conservé, jamais re-débloqué, tutoriel non
//     rejoué — y compris après un redémarrage simulé (store remis à zéro + rechargement) ;
// (d) export/import JSON : la méta voyage dans l'enveloppe et FUSIONNE à l'import (union
//     des succès, OR du tutoriel) — un profil local n'y perd rien ;
// (e) déterminisme R6 : la détection des succès ne consomme AUCUN RNG et ne touche pas
//     l'état — deux runs même seed octet à octet, et une méta déjà pleine (aucun succès à
//     détecter) produit exactement le même état final ;
// (f) la réconciliation de trésorerie reste EXACTE et chaînée sur toute la run.
// Trajectoire validée en headless (R6) : seed 20260710, food-truck, MICRO, DECOUVERTE.

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { clear } from 'idb-keyval'
import { etapeTutorielCourante, tutorielActif, useGameStore } from '../../src/store/gameStore'
import { chargerMetaProfil, sauverMetaProfil } from '../../src/store/meta'
import { ACHIEVEMENTS } from '../../src/data/achievements'
import { SEQUENCE_TUTORIEL } from '../../src/data/tutoriel'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { EtatPartie, RapportMensuel } from '../../src/engine/sim/state'
import { expectClose } from '../helpers'

const SEED_TRAJECTOIRE = 20260710

function configPartie(seed: number, surcharges: Partial<CreerPartieInput> = {}): CreerPartieInput {
  return {
    seed,
    archetypeId: 'food-truck',
    nomEntreprise: 'La Première Signature',
    statut: 'MICRO',
    difficulte: 'DECOUVERTE',
    modeRun: 'EMPIRE',
    periodiciteUrssaf: 'MENSUELLE',
    ...surcharges,
  }
}

function etatCourant(): EtatPartie {
  const etat = useGameStore.getState().etat
  if (etat === null) throw new Error('Store sans partie : le test ne peut pas continuer.')
  return etat
}

function etapeCourante(): string | null {
  return etapeTutorielCourante(useGameStore.getState())?.id ?? null
}

interface JournalTour {
  rapport: RapportMensuel
  /** Étape de tutoriel affichée juste APRÈS la clôture (null si aucune) — refermée ensuite. */
  etapeApres: string | null
}

/** Un tour joué comme le joueur : décisions constantes (prix figé, relances), clôture, puis
 *  lecture et fermeture de l'éventuelle étape de tutoriel (déterministe, R6). */
async function jouerTour(prixVente: number): Promise<JournalTour> {
  await useGameStore.getState().finDuMois({ relancerClients: true, prixVente })
  const rapport = useGameStore.getState().dernierRapport
  if (rapport === null) throw new Error('Clôture sans rapport : le test ne peut pas continuer.')
  const etapeApres = etapeCourante()
  if (etapeApres !== null) await useGameStore.getState().fermerEtapeTutoriel()
  return { rapport, etapeApres }
}

/** Réconciliation de trésorerie EXACTE (lignes = totaux = variation) et CHAÎNÉE entre tours. */
function verifierReconciliation(rapports: readonly RapportMensuel[]): void {
  for (const [index, rapport] of rapports.entries()) {
    const encaisse = rapport.encaissements.reduce((somme, l) => somme + l.montant, 0)
    const decaisse = rapport.decaissements.reduce((somme, l) => somme + l.montant, 0)
    expectClose(rapport.totalEncaissements, encaisse, 1e-6)
    expectClose(rapport.totalDecaissements, decaisse, 1e-6)
    expectClose(rapport.tresoFin, rapport.tresoDebut + encaisse - decaisse, 1e-6)
    const precedent = rapports[index - 1]
    if (precedent !== undefined) expectClose(rapport.tresoDebut, precedent.tresoFin, 1e-6)
  }
}

function indexEtape(id: string): number {
  const index = SEQUENCE_TUTORIEL.findIndex((etape) => etape.id === id)
  if (index === -1) throw new Error(`Étape inconnue de la séquence : ${id}`)
  return index
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
})

describe('P8 (a+b+f) — run DECOUVERTE : tutoriel sur les vrais déclencheurs, premier-cerfa à la première signature', () => {
  it('déroule le tutoriel, débloque premier-cerfa au tour exact de la première signature, réconciliation exacte', async () => {
    useGameStore.getState().nouvellePartie(configPartie(SEED_TRAJECTOIRE))

    // PREMIER_TOUR : auto-signalé par nouvellePartie — le cockpit vient de se monter.
    expect(etapeCourante()).toBe('tuto/cockpit')
    await useGameStore.getState().fermerEtapeTutoriel()

    // Signaux UI joués comme le ferait le cockpit (montage des cadres) — chaque déclencheur
    // réel produit SON étape, dans l'ordre de la séquence.
    const signauxUI = [
      ['PREMIERE_BANNETTE', 'tuto/bannette'],
      ['PREMIER_PARAPHEUR', 'tuto/parapheur'],
      ['PREMIERE_ECHEANCE_URSSAF', 'tuto/echeance-urssaf'],
      ['PREMIERE_FIN_DE_MOIS', 'tuto/fin-de-mois'],
    ] as const
    for (const [declencheur, etapeAttendue] of signauxUI) {
      useGameStore.getState().signalerTutoriel(declencheur)
      expect(etapeCourante()).toBe(etapeAttendue)
      await useGameStore.getState().fermerEtapeTutoriel()
    }

    // 12 clôtures via le store — l'EC virtuel (DECOUVERTE) signe le parapheur tout seul.
    const prixVente = etatCourant().entreprise.prixVente
    const journal: JournalTour[] = []
    for (let tour = 1; tour <= 12; tour++) {
      journal.push(await jouerTour(prixVente))
    }
    expect(etatCourant().gameOver).toBeNull()

    // (f) Réconciliation de trésorerie EXACTE et chaînée sur les 12 tours.
    const rapports = journal.map((t) => t.rapport)
    verifierReconciliation(rapports)
    expectClose(etatCourant().treso, rapports.at(-1)!.tresoFin, 1e-6)

    // (a) PREMIER_RAPPORT : auto-signalé par le store dès la première clôture.
    expect(journal[0]!.etapeApres).toBe('tuto/rapport')

    // (a) PREMIER_EVENEMENT : l'étape apparaît au tour EXACT du premier événement tiré.
    const tourPremierEvenement = journal.findIndex((t) => t.rapport.evenements.length > 0)
    expect(tourPremierEvenement).toBeGreaterThan(0) // pré-condition de la trajectoire (pas T1)
    expect(journal[tourPremierEvenement]!.etapeApres).toBe('tuto/evenement')

    // (a) PREMIER_SAVIEZ_VOUS : la dernière étape (codex) apparaît sur UNE carte émise, une
    // fois l'étape événement refermée — puis plus AUCUNE étape (tutoriel terminé).
    const tourCodex = journal.findIndex((t) => t.etapeApres === 'tuto/codex')
    expect(tourCodex).toBeGreaterThan(tourPremierEvenement)
    expect(journal[tourCodex]!.rapport.saviezVous).toBeDefined()
    for (const tour of journal.slice(tourCodex + 1)) {
      expect(tour.etapeApres).toBeNull()
    }

    // (a) Ordre strictement AVANT : les étapes observées suivent la séquence, jamais de recul.
    const etapesObservees = journal
      .map((t) => t.etapeApres)
      .filter((id): id is string => id !== null)
    const indices = etapesObservees.map(indexEtape)
    for (let i = 1; i < indices.length; i++) {
      expect(indices[i]!).toBeGreaterThan(indices[i - 1]!)
    }

    // (a) Dernière étape refermée = tutoriel fait — persisté dans la méta (IndexedDB).
    expect(useGameStore.getState().metaProfil.tutorielFait).toBe(true)
    expect((await chargerMetaProfil()).tutorielFait).toBe(true)

    // (b) « premier-cerfa » au tour EXACT de la première signature à l'heure — pas avant.
    const tourPremiereSignature = journal.findIndex(
      (t) => (t.rapport.guichet?.signees.length ?? 0) > 0,
    )
    expect(tourPremiereSignature).toBeGreaterThan(0) // première déclaration micro : 90 jours
    for (const tour of journal.slice(0, tourPremiereSignature)) {
      expect(tour.rapport.achievements ?? []).not.toContain('premier-cerfa')
    }
    expect(journal[tourPremiereSignature]!.rapport.achievements).toContain('premier-cerfa')

    // (b) Premier encaissement dès le tour 1 : « premier-euro » sur le premier rapport.
    expect(journal[0]!.rapport.achievements).toContain('premier-euro')

    // (b) La méta porte les succès (ordre de déblocage), persistée dans IndexedDB — et tous
    // les ids existent dans le fichier de données.
    const meta = useGameStore.getState().metaProfil
    expect(meta.achievements).toContain('premier-cerfa')
    expect(meta.achievements).toContain('premier-euro')
    const idsConnus = new Set(ACHIEVEMENTS.map((a) => a.id))
    for (const id of meta.achievements) expect(idsConnus.has(id)).toBe(true)
    expect((await chargerMetaProfil()).achievements).toEqual(meta.achievements)

    // (b) La méta ne vit JAMAIS dans EtatPartie : ni champ, ni trace dans la sérialisation ;
    // rapport.achievements est posé par le STORE sur le rapport PUBLIÉ, jamais dans
    // l'historique persisté de la partie.
    const etatJSON = JSON.stringify(etatCourant())
    expect(etatJSON).not.toContain('"metaProfil"')
    expect(etatJSON).not.toContain('"tutorielFait"')
    expect(etatJSON).not.toContain('"achievements"')
    for (const rapportPersiste of etatCourant().historique) {
      expect('achievements' in rapportPersiste).toBe(false)
    }
  })
})

describe('P8 (c) — la méta survit entre deux runs', () => {
  it('succès conservé, jamais re-débloqué, tutoriel non rejoué — y compris après redémarrage', async () => {
    // Run 1 : jusqu'à la première signature (premier-cerfa), puis skip définitif du tutoriel.
    useGameStore.getState().nouvellePartie(configPartie(SEED_TRAJECTOIRE))
    const prixRun1 = etatCourant().entreprise.prixVente
    let cerfaDebloqueAuTour = 0
    for (let tour = 1; tour <= 6 && cerfaDebloqueAuTour === 0; tour++) {
      const { rapport } = await jouerTour(prixRun1)
      if ((rapport.achievements ?? []).includes('premier-cerfa')) cerfaDebloqueAuTour = tour
    }
    expect(cerfaDebloqueAuTour).toBeGreaterThan(0)
    await useGameStore.getState().passerTutoriel()

    // Run 2 (autre seed) : la méta est conservée, le tutoriel ne se rejoue pas.
    useGameStore.getState().nouvellePartie(configPartie(777))
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-cerfa')
    expect(tutorielActif(useGameStore.getState())).toBe(false)
    expect(etapeCourante()).toBeNull()

    // Rejouer jusqu'à la première signature de la run 2 : le relevé compte bien une
    // déclaration à l'heure, mais « premier-cerfa » n'est JAMAIS re-débloqué.
    const prixRun2 = etatCourant().entreprise.prixVente
    let signatureRun2 = false
    for (let tour = 1; tour <= 6; tour++) {
      const { rapport, etapeApres } = await jouerTour(prixRun2)
      expect(etapeApres).toBeNull() // tutoriel éteint pour de bon
      if ((rapport.guichet?.signees.length ?? 0) > 0) signatureRun2 = true
      expect(rapport.achievements ?? []).not.toContain('premier-cerfa')
    }
    expect(signatureRun2).toBe(true)
    const releves = Object.values(etatCourant().guichet?.releve ?? {})
    expect(releves.some((r) => r.aLHeure >= 1)).toBe(true)

    // Redémarrage simulé : store remis à zéro, la méta revient d'IndexedDB intacte.
    useGameStore.setState(useGameStore.getInitialState(), true)
    expect(useGameStore.getState().metaProfil.achievements).toEqual([])
    await useGameStore.getState().initialiserMetaProfil()
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-cerfa')
    expect(useGameStore.getState().metaProfil.tutorielFait).toBe(true)
  })
})

describe('P8 (d) — export/import JSON : la méta voyage et fusionne', () => {
  it("l'enveloppe exportée porte la méta ; l'import la fusionne avec le profil local et la persiste", async () => {
    // Run source : premier-cerfa débloqué, puis export JSON.
    useGameStore.getState().nouvellePartie(configPartie(SEED_TRAJECTOIRE))
    const prixVente = etatCourant().entreprise.prixVente
    for (let tour = 1; tour <= 4; tour++) await jouerTour(prixVente)
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-cerfa')
    const exportJSON = useGameStore.getState().exporterJSON()

    // L'enveloppe porte la méta — et l'ÉTAT embarqué, lui, n'en porte aucune trace.
    const enveloppe = JSON.parse(exportJSON) as {
      etat: unknown
      metaProfil?: { achievements: string[]; tutorielFait: boolean }
    }
    expect(enveloppe.metaProfil?.achievements).toContain('premier-cerfa')
    expect(JSON.stringify(enveloppe.etat)).not.toContain('"metaProfil"')

    // « Autre appareil » : profil local VIERGE puis enrichi d'un succès que l'export n'a pas
    // (et d'un tutoriel fait) — l'import doit FUSIONNER, pas écraser.
    await clear()
    useGameStore.setState(useGameStore.getInitialState(), true)
    await sauverMetaProfil({ version: 1, achievements: ['forteresse'], tutorielFait: true })
    await useGameStore.getState().initialiserMetaProfil()
    expect(useGameStore.getState().metaProfil.achievements).toEqual(['forteresse'])

    useGameStore.getState().importerJSON(exportJSON)
    const metaFusionnee = useGameStore.getState().metaProfil
    expect(metaFusionnee.achievements).toContain('forteresse') // le local ne perd rien
    expect(metaFusionnee.achievements).toContain('premier-cerfa') // l'importé arrive
    expect(metaFusionnee.tutorielFait).toBe(true) // OR : jamais perdu
    expect(useGameStore.getState().ecran).toBe('COCKPIT')

    // Fusion persistée (IndexedDB) — et la partie importée CONTINUE sans re-débloquer.
    expect((await chargerMetaProfil()).achievements).toEqual(metaFusionnee.achievements)
    const tresoAvant = etatCourant().treso
    const { rapport } = await jouerTour(etatCourant().entreprise.prixVente)
    expectClose(rapport.tresoDebut, tresoAvant, 1e-6)
    expectClose(rapport.tresoFin, etatCourant().treso, 1e-6)
    expect(rapport.achievements ?? []).not.toContain('premier-cerfa')
  })
})

describe('P8 (e) — déterminisme R6 : la détection des succès ne consomme aucun RNG', () => {
  interface TraceRun {
    rapportsJSON: string[]
    achievementsParTour: (string[] | undefined)[]
    finalJSON: string
  }

  /** Run scriptée de 8 tours — méta initiale injectable (profil vierge ou déjà plein). */
  async function scenarioDeterministe(metaInitiale: readonly string[] | null): Promise<TraceRun> {
    await clear()
    if (metaInitiale !== null) {
      await sauverMetaProfil({ version: 1, achievements: [...metaInitiale], tutorielFait: true })
    }
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().nouvellePartie(configPartie(SEED_TRAJECTOIRE))
    const prixVente = etatCourant().entreprise.prixVente
    const trace: TraceRun = { rapportsJSON: [], achievementsParTour: [], finalJSON: '' }
    for (let tour = 1; tour <= 8; tour++) {
      const { rapport } = await jouerTour(prixVente)
      trace.rapportsJSON.push(JSON.stringify(rapport))
      trace.achievementsParTour.push(rapport.achievements)
    }
    trace.finalJSON = JSON.stringify(etatCourant())
    return trace
  }

  it('même seed + même méta ⇒ même run OCTET À OCTET, rapport.achievements compris', async () => {
    const premiere = await scenarioDeterministe(null)
    const seconde = await scenarioDeterministe(null)
    expect(seconde.finalJSON).toBe(premiere.finalJSON)
    expect(seconde.rapportsJSON).toEqual(premiere.rapportsJSON)
    expect(premiere.achievementsParTour.some((ids) => ids !== undefined)).toBe(true)
  })

  it("méta déjà PLEINE (rien à détecter) ⇒ état final IDENTIQUE : la détection ne touche ni l'état ni le RNG", async () => {
    const profilVierge = await scenarioDeterministe(null)
    const profilPlein = await scenarioDeterministe(ACHIEVEMENTS.map((a) => a.id))
    // Aucun succès re-débloqué…
    expect(profilPlein.achievementsParTour.every((ids) => ids === undefined)).toBe(true)
    // …et la run est STRICTEMENT la même : la détection est en lecture seule (zéro RNG, R6).
    expect(profilPlein.finalJSON).toBe(profilVierge.finalJSON)
  })
})
