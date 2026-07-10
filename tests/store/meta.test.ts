// Tests de la MÉTA-PROGRESSION (src/store/meta.ts + branchement gameStore) : persistance
// IndexedDB entre les runs, jamais re-débloqué, export/import JSON avec fusion.

import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { clear, get as idbGet } from 'idb-keyval'
import {
  CLE_META_PROFIL,
  META_PROFIL_DEFAUT,
  chargerMetaProfil,
  fusionnerMetaProfil,
  normaliserMetaProfil,
  sauverMetaProfil,
} from '../../src/store/meta'
import type { MetaProfil } from '../../src/store/meta'
import { deserialiserEnveloppe } from '../../src/store/saves'
import type { EnveloppeSauvegarde } from '../../src/store/saves'
import { useGameStore } from '../../src/store/gameStore'
import { creerPartie } from '../../src/engine/sim/init'
import type { CreerPartieInput } from '../../src/engine/sim/init'
import type { EtatPartie } from '../../src/engine/sim/state'

function configPartie(seed: number, surcharge: Partial<CreerPartieInput> = {}): CreerPartieInput {
  return {
    seed,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Méta & Fils',
    statut: 'SASU',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
    ...surcharge,
  }
}

/** Force un déblocage certain au prochain tour : du CA encaissé au compteur annuel
 *  (« premier-euro » — condition pure, dérivée de l'état). */
function forcerPremierEuro(): void {
  const etat = structuredClone(useGameStore.getState().etat) as EtatPartie
  etat.compteurs.caEncaisseAnnee = 10_000
  useGameStore.setState({ etat })
}

beforeEach(async () => {
  await clear()
  useGameStore.setState(useGameStore.getInitialState(), true)
})

describe('meta.ts — primitives', () => {
  it('chargerMetaProfil sans rien en base : défauts (copie fraîche, jamais la référence)', async () => {
    const meta = await chargerMetaProfil()
    expect(meta).toEqual(META_PROFIL_DEFAUT)
    expect(meta).not.toBe(META_PROFIL_DEFAUT)
  })

  it('roundtrip sauverMetaProfil → chargerMetaProfil (clé kbis:meta)', async () => {
    const meta: MetaProfil = { version: 1, achievements: ['premier-euro'], tutorielFait: true }
    await sauverMetaProfil(meta)
    expect(await idbGet(CLE_META_PROFIL)).toEqual(meta)
    expect(await chargerMetaProfil()).toEqual(meta)
  })

  it('normaliserMetaProfil : tolérant — contenu corrompu → null, doublons dédupliqués', () => {
    expect(normaliserMetaProfil(null)).toBeNull()
    expect(normaliserMetaProfil('pas un objet')).toBeNull()
    expect(normaliserMetaProfil({ version: 2, achievements: [], tutorielFait: false })).toBeNull()
    expect(normaliserMetaProfil({ version: 1, achievements: 'oups', tutorielFait: false })).toBeNull()
    expect(
      normaliserMetaProfil({
        version: 1,
        achievements: ['a', 'a', 42, '', 'b'],
        tutorielFait: 'oui',
      }),
    ).toEqual({ version: 1, achievements: ['a', 'b'], tutorielFait: false })
  })

  it('fusionnerMetaProfil : union des succès sans doublon, OR du tutoriel', () => {
    const a: MetaProfil = { version: 1, achievements: ['x', 'y'], tutorielFait: false }
    const b: MetaProfil = { version: 1, achievements: ['y', 'z'], tutorielFait: true }
    expect(fusionnerMetaProfil(a, b)).toEqual({
      version: 1,
      achievements: ['x', 'y', 'z'],
      tutorielFait: true,
    })
  })
})

describe('gameStore — succès à la clôture (méta entre les runs)', () => {
  it('un succès débloqué apparaît dans rapport.achievements, la méta et IndexedDB', async () => {
    useGameStore.getState().nouvellePartie(configPartie(7))
    forcerPremierEuro()
    await useGameStore.getState().finDuMois({})
    const { dernierRapport, metaProfil } = useGameStore.getState()
    expect(dernierRapport?.achievements).toContain('premier-euro')
    expect(metaProfil.achievements).toContain('premier-euro')
    expect((await chargerMetaProfil()).achievements).toContain('premier-euro')
    // L'historique persisté ne porte PAS les succès (méta hors sauvegardes de partie).
    expect(useGameStore.getState().etat?.historique.at(-1)?.achievements).toBeUndefined()
  })

  it('JAMAIS re-débloqué : la méta persiste entre deux nouvellePartie', async () => {
    useGameStore.getState().nouvellePartie(configPartie(7))
    forcerPremierEuro()
    await useGameStore.getState().finDuMois({})
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-euro')

    // Deuxième run : mêmes conditions, aucun re-déblocage — et la méta est intacte.
    useGameStore.getState().nouvellePartie(configPartie(8))
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-euro')
    forcerPremierEuro()
    await useGameStore.getState().finDuMois({})
    expect(useGameStore.getState().dernierRapport?.achievements ?? []).not.toContain('premier-euro')
    const occurrences = useGameStore
      .getState()
      .metaProfil.achievements.filter((id) => id === 'premier-euro')
    expect(occurrences).toHaveLength(1)
  })

  it('la méta survit à un « redémarrage » (store réinitialisé puis initialiserMetaProfil)', async () => {
    useGameStore.getState().nouvellePartie(configPartie(7))
    forcerPremierEuro()
    await useGameStore.getState().finDuMois({})
    // Redémarrage simulé : store vierge, IndexedDB intacte.
    useGameStore.setState(useGameStore.getInitialState(), true)
    expect(useGameStore.getState().metaProfil.achievements).toHaveLength(0)
    await useGameStore.getState().initialiserMetaProfil()
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-euro')
  })

  it("export JSON : l'enveloppe embarque la méta ; import : fusion sans perte ni re-déblocage", async () => {
    useGameStore.getState().nouvellePartie(configPartie(7))
    forcerPremierEuro()
    await useGameStore.getState().finDuMois({})
    const json = useGameStore.getState().exporterJSON()
    const enveloppe = JSON.parse(json) as EnveloppeSauvegarde
    expect(enveloppe.metaProfil?.achievements).toContain('premier-euro')

    // Profil vierge (nouvelle machine) : l'import restitue partie ET méta, persistées.
    await clear()
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.getState().importerJSON(json)
    expect(useGameStore.getState().metaProfil.achievements).toContain('premier-euro')
    expect((await chargerMetaProfil()).achievements).toContain('premier-euro')

    // Fusion : la méta locale n'est jamais écrasée par l'import.
    useGameStore.setState(useGameStore.getInitialState(), true)
    useGameStore.setState({
      metaProfil: { version: 1, achievements: ['casier-vierge'], tutorielFait: false },
      metaChargee: true,
    })
    useGameStore.getState().importerJSON(json)
    const fusionnee = useGameStore.getState().metaProfil.achievements
    expect(fusionnee).toContain('casier-vierge')
    expect(fusionnee).toContain('premier-euro')
  })

  it('un export ANTÉRIEUR (sans metaProfil) reste importable tel quel', () => {
    const etat = creerPartie(configPartie(11))
    const enveloppe: EnveloppeSauvegarde = { formatVersion: 1, dateExport: null, etat }
    const { etat: relu, metaProfil } = deserialiserEnveloppe(JSON.stringify(enveloppe))
    expect(relu.entreprise.nom).toBe('Méta & Fils')
    expect(metaProfil).toBeNull()
    useGameStore.getState().importerJSON(JSON.stringify(enveloppe))
    expect(useGameStore.getState().etat?.meta.seed).toBe(11)
  })
})
