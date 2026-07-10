// P7 — Fallback rules : déterminisme R6 (même seed ⇒ mêmes répliques), sorties toujours
// valides contre les schémas Zod, arbres de décision dans les bornes moteur du contexte,
// chargement tolérant de dialogues.ts (module injecté — le vrai fichier peut ne pas exister).

import { describe, expect, it } from 'vitest'
import { ProviderRules } from '../../src/ai/providers/rules'
import { construireMessages } from '../../src/ai/orchestrator'
import { PERSONAS, PERSONA_IDS } from '../../src/ai/personas'
import { EXTRAS_TEST, etatDeTest } from './aidesTests'
import type { ChatMsg } from '../../src/ai/provider'

function messagesPour(id: (typeof PERSONA_IDS)[number]): ChatMsg[] {
  const persona = PERSONAS[id]
  return construireMessages(persona, persona.contexteCompact(etatDeTest(), EXTRAS_TEST[id] as never))
}

describe('rules — déterminisme (R6)', () => {
  it('même seed + mêmes messages ⇒ même réponse, pour les 11 personas', async () => {
    const a = new ProviderRules({ seed: 20260710 })
    const b = new ProviderRules({ seed: 20260710 })
    for (const id of PERSONA_IDS) {
      const messages = messagesPour(id)
      expect(await a.chat(messages), id).toBe(await b.chat(messages))
    }
  })

  it('deux seeds différentes ⇒ au moins une réponse différente', async () => {
    const a = new ProviderRules({ seed: 1 })
    const b = new ProviderRules({ seed: 2 })
    let differences = 0
    for (const id of PERSONA_IDS) {
      const messages = messagesPour(id)
      if ((await a.chat(messages)) !== (await b.chat(messages))) differences++
    }
    expect(differences).toBeGreaterThan(0)
  })

  it('le fork rng est nommé par persona : deux personas ne partagent pas leurs tirages', async () => {
    const provider = new ProviderRules({ seed: 77 })
    const sortieVC = JSON.parse(await provider.chat(messagesPour('vc'))) as { replique: string }
    const sortieDS = JSON.parse(await provider.chat(messagesPour('delegue-syndical'))) as {
      replique: string
    }
    expect(sortieVC.replique).not.toBe(sortieDS.replique)
  })
})

describe('rules — validité des sorties', () => {
  it.each(PERSONA_IDS)('%s : la sortie rules valide le schéma Zod strict', async (id) => {
    const provider = new ProviderRules({ seed: 4242 })
    const brut = await provider.chat(messagesPour(id))
    const resultat = PERSONAS[id].schema.safeParse(JSON.parse(brut))
    expect(resultat.success, `sortie rules invalide pour ${id} : ${brut}`).toBe(true)
  })

  it('persona inconnu dans le marqueur : JSON minimal valide (dégradation propre)', async () => {
    const provider = new ProviderRules({ seed: 4242 })
    const brut = await provider.chat([
      { role: 'system', content: '[[persona:ministre]] Tu es ministre.' },
      { role: 'user', content: 'CONTEXTE : {}' },
    ])
    const sortie = JSON.parse(brut) as { replique?: unknown }
    expect(typeof sortie.replique).toBe('string')
  })

  it('contexte JSON illisible : la réponse reste valide (défauts sûrs des arbres)', async () => {
    const provider = new ProviderRules({ seed: 4242 })
    const brut = await provider.chat([
      { role: 'system', content: PERSONAS['delegue-syndical'].promptSysteme },
      { role: 'user', content: 'CONTEXTE : {pas du json' },
    ])
    expect(PERSONAS['delegue-syndical'].schema.safeParse(JSON.parse(brut)).success).toBe(true)
  })
})

describe('rules — arbres de décision dans les bornes moteur', () => {
  it('délégué syndical : revendication dans [augmentationMin, augmentationMax] et prime ≤ primeMax', async () => {
    const bornes = { augmentationMin: 0.012, augmentationMax: 0.035, primeMax: 900 }
    for (const seed of [1, 7, 42, 99, 1234]) {
      const provider = new ProviderRules({ seed })
      const persona = PERSONAS['delegue-syndical']
      const messages = construireMessages(
        persona,
        persona.contexteCompact(etatDeTest(), { bornes } as never),
      )
      const sortie = JSON.parse(await provider.chat(messages)) as {
        augmentation: number
        prime: number
      }
      expect(sortie.augmentation).toBeGreaterThanOrEqual(bornes.augmentationMin)
      expect(sortie.augmentation).toBeLessThanOrEqual(bornes.augmentationMax)
      expect(sortie.prime).toBeLessThanOrEqual(bornes.primeMax)
      expect(sortie.prime).toBeGreaterThanOrEqual(0)
    }
  })

  it('délégué syndical : une proposition du joueur ≥ milieu de fourchette est acceptée', async () => {
    const provider = new ProviderRules({ seed: 4242 })
    const persona = PERSONAS['delegue-syndical']
    const extra = {
      bornes: { augmentationMin: 0.01, augmentationMax: 0.03, primeMax: 800 },
      propositionJoueur: { augmentation: 0.025, prime: 400 },
    }
    const messages = construireMessages(persona, persona.contexteCompact(etatDeTest(), extra as never))
    const sortie = JSON.parse(await provider.chat(messages)) as { accepteProposition: boolean }
    expect(sortie.accepteProposition).toBe(true)
  })

  it('VC : contre-valo dans la fourchette, liquidation preference et board seat du moteur', async () => {
    const provider = new ProviderRules({ seed: 4242 })
    const persona = PERSONAS['vc']
    const extra = EXTRAS_TEST['vc'] as {
      bornes: { valoPreMin: number; valoPreMax: number; liquidationPreference: number; boardSeat: boolean }
    }
    const messages = construireMessages(persona, persona.contexteCompact(etatDeTest(), extra as never))
    const sortie = JSON.parse(await provider.chat(messages)) as {
      valoPreMoney: number
      liquidationPreference: number
      boardSeat: boolean
    }
    expect(sortie.valoPreMoney).toBeGreaterThanOrEqual(extra.bornes.valoPreMin)
    expect(sortie.valoPreMoney).toBeLessThanOrEqual(extra.bornes.valoPreMax)
    expect(sortie.liquidationPreference).toBe(extra.bornes.liquidationPreference)
    expect(sortie.boardSeat).toBe(extra.bornes.boardSeat)
  })
})

describe('rules — dialogues.ts tolérant', () => {
  it('module bien formé : les répliques externes sont utilisées', async () => {
    const repliques = ['Réplique externe une.', 'Réplique externe deux.', 'Réplique externe trois.']
    const provider = new ProviderRules({
      seed: 4242,
      chargerModuleDialogues: async () => ({ DIALOGUES: { 'delegue-syndical': repliques } }),
    })
    const sortie = JSON.parse(await provider.chat(messagesPour('delegue-syndical'))) as {
      replique: string
    }
    expect(repliques).toContain(sortie.replique)
  })

  it('clés hétérogènes (camelCase, accents) : rapprochées du persona', async () => {
    const provider = new ProviderRules({
      seed: 4242,
      chargerModuleDialogues: async () => ({
        default: { delegueSyndical: ['Version camelCase.'] },
      }),
    })
    const sortie = JSON.parse(await provider.chat(messagesPour('delegue-syndical'))) as {
      replique: string
    }
    expect(sortie.replique).toBe('Version camelCase.')
  })

  it('objets {texte} et catégories imbriquées : aplatis en répliques', async () => {
    const provider = new ProviderRules({
      seed: 4242,
      chargerModuleDialogues: async () => ({
        DIALOGUES: { vc: { ouverture: [{ texte: 'Réplique objet.' }] } },
      }),
    })
    const sortie = JSON.parse(await provider.chat(messagesPour('vc'))) as { replique: string }
    expect(sortie.replique).toBe('Réplique objet.')
  })

  it('module malformé ou chargeur qui explose : répliques neutres intégrées', async () => {
    for (const chargeur of [
      async () => ({ DIALOGUES: 42 }),
      async () => {
        throw new Error('module absent')
      },
    ]) {
      const provider = new ProviderRules({ seed: 4242, chargerModuleDialogues: chargeur })
      const brut = await provider.chat(messagesPour('banquier'))
      const sortie = PERSONAS['banquier'].schema.safeParse(JSON.parse(brut))
      expect(sortie.success).toBe(true)
    }
  })
})
