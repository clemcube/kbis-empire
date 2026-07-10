// Aides partagées des tests de la couche IA (P7). ZÉRO réseau : tous les providers/fetch
// sont des doublures locales.

import { creerPartie } from '../../src/engine/sim/init'
import type { EtatPartie } from '../../src/engine/sim/state'
import type { ChatMsg, ChatOpts, ProviderIA, TypeProvider } from '../../src/ai/provider'
import type { PersonaId } from '../../src/ai/personas/persona'

export function etatDeTest(): EtatPartie {
  return creerPartie({
    seed: 4242,
    archetypeId: 'conseil-b2b',
    nomEntreprise: 'Cabinet Test',
    statut: 'MICRO',
    difficulte: 'REALISTE',
    modeRun: 'SPRINT',
  })
}

/** Bornes moteur factices mais plausibles pour chaque persona à extra (les tests de clamp
 * utilisent en plus les VRAIES fonctions moteur bornesNAO/bornesTermSheet). */
export const EXTRAS_TEST: Record<PersonaId, unknown> = {
  fournisseur: {
    bornes: { remiseMaxPct: 0.1, delaiPaiementMinJours: 30, delaiPaiementMaxJours: 60 },
    demande: { remiseDemandeePct: 0.05, delaiDemandeJours: 45 },
  },
  'client-grand-compte': { bornes: { remiseMaxPct: 0.08, delaiPaiementMaxJours: 60 } },
  banquier: {
    bornes: {
      montantMax: 50_000,
      tauxAnnuelMin: 0.03,
      tauxAnnuelMax: 0.09,
      dureeMoisMin: 12,
      dureeMoisMax: 84,
    },
    demande: { montant: 30_000, dureeMois: 48 },
  },
  'expert-comptable': { calculsMoteur: { tvaNetteDue: 1200, acompteIS: 800 } },
  vc: {
    bornes: {
      valoPreMin: 4_000_000,
      valoPreMax: 12_000_000,
      dilutionMin: 0.15,
      dilutionMax: 0.25,
      liquidationPreference: 1,
      boardSeat: true,
    },
    demande: { montant: 2_000_000, preMoney: 8_000_000 },
  },
  'delegue-syndical': {
    bornes: { augmentationMin: 0.012, augmentationMax: 0.035, primeMax: 900 },
  },
  'administrateur-board': { kpis: { caConsolide: 2_400_000, detteNette: 600_000 } },
  auditeur: undefined,
  journaliste: {
    bornes: { deltaReputationMin: -0.5, deltaReputationMax: 0.2 },
    sujet: 'le rappel de vos produits',
  },
  daf: { calculsMoteur: { bfr: 45_000, echeancesMois: 12_000 } },
  concurrent: undefined,
}

/** Une sortie VALIDE par persona (conforme au schéma Zod strict). */
export const SORTIES_VALIDES: Record<PersonaId, Record<string, unknown>> = {
  fournisseur: { replique: `On peut s'arranger.`, accepte: true, remisePct: 0.05, delaiPaiementJours: 45 },
  'client-grand-compte': {
    replique: `Le service achats valide.`,
    accepte: false,
    remiseExigeePct: 0.06,
    delaiPaiementJours: 60,
  },
  banquier: {
    replique: `Le comité a statué.`,
    accord: true,
    montantAccorde: 30_000,
    tauxAnnuel: 0.05,
    dureeMois: 48,
  },
  'expert-comptable': {
    replique: `Vos chiffres sont tenus.`,
    pointsDeVigilance: [`Surveillez la TVA nette due.`],
    niveauAlerte: 'RAS',
  },
  vc: {
    replique: `On est très excités.`,
    accepte: true,
    valoPreMoney: 8_000_000,
    liquidationPreference: 1,
    boardSeat: true,
  },
  'delegue-syndical': {
    replique: `Les collègues attendent.`,
    accepteProposition: false,
    augmentation: 0.03,
    prime: 500,
  },
  'administrateur-board': {
    replique: `Une question simple.`,
    questions: [`Comment expliquez-vous la dette nette ?`],
    satisfait: false,
  },
  auditeur: { replique: `Nos diligences sont achevées.`, reserves: [], certification: 'CERTIFIE' },
  journaliste: {
    replique: `Merci de me recevoir.`,
    questionSuivante: `Qu'avez-vous changé depuis ?`,
    tonaliteArticle: 'NEUTRE',
  },
  daf: {
    replique: `Le cash d'abord.`,
    recommandations: [`Relancer les factures échues.`],
    prioriteTresorerie: true,
  },
  concurrent: { replique: `Joli parcours… pour l'instant.`, intention: 'STATU_QUO' },
}

/** Provider factice entièrement contrôlable (disponibilité, réponses en file, délai infini). */
export class ProviderFactice implements ProviderIA {
  readonly type: TypeProvider
  disponible: boolean
  reponses: string[]
  appels: { msgs: ChatMsg[]; opts: ChatOpts | undefined }[] = []
  /** true : chat() ne se résout jamais (simulation de timeout). */
  bloque = false

  constructor(type: TypeProvider, options?: { disponible?: boolean; reponses?: string[] }) {
    this.type = type
    this.disponible = options?.disponible ?? true
    this.reponses = options?.reponses ?? []
  }

  async isAvailable(): Promise<boolean> {
    return this.disponible
  }

  async chat(msgs: ChatMsg[], opts?: ChatOpts): Promise<string> {
    this.appels.push({ msgs, opts })
    if (this.bloque) return new Promise<string>(() => {})
    const reponse = this.reponses.shift()
    if (reponse === undefined) throw new Error('ProviderFactice : plus de réponses en file')
    return reponse
  }
}

/** Réponse fetch factice minimaliste (zéro réseau). */
export function reponseFetch(corps: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => corps,
  } as unknown as Response
}
