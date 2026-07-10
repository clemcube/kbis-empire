// P7 — Provider « rules » : le fallback déterministe. Le jeu complet doit être excellent avec
// ce seul mode (spec P7). Signature chat() respectée : il lit le persona dans le marqueur
// [[persona:…]] du message système, le contexte compact dans le premier bloc JSON du message
// utilisateur, et construit une réponse JSON valide par arbre de décision SEEDÉ (R6 : rng fork
// nommé par persona — même seed + mêmes messages ⇒ même réponse).
// Répliques : puisées dans src/data/dialogues.ts SI le fichier existe (import dynamique
// tolérant via import.meta.glob — un lot parallèle l'écrit) ; sinon répliques neutres
// intégrées ci-dessous. Zéro réseau, zéro clé, zéro Math.random.

import { createRng, type Rng } from '../../engine/rng'
import type { ChatMsg, ChatOpts, ProviderIA } from '../provider'
import { extrairePremierObjetJSON } from '../json'
import { PERSONA_IDS, type PersonaId } from '../personas/persona'

// ————————————————————————— Chargement tolérant de src/data/dialogues.ts —————————————————————————

// import.meta.glob : {} si le fichier n'existe pas encore, chargeur paresseux sinon —
// exactement la dégradation propre demandée (le lot dialogues peut atterrir après celui-ci).
const CHARGEURS_DIALOGUES: Record<string, () => Promise<unknown>> = import.meta.glob(
  '../../data/dialogues.ts',
)

/** Aplatis n'importe quelle forme raisonnable (tableau de chaînes, d'objets {texte|text|replique},
 * ou objet de catégories) en liste de répliques — tolérance maximale sur le module externe. */
function versListeRepliques(valeur: unknown, profondeur = 0): string[] {
  if (profondeur > 3) return []
  if (typeof valeur === 'string') return valeur.length > 0 ? [valeur] : []
  if (Array.isArray(valeur)) {
    return valeur.flatMap((item) => versListeRepliques(item, profondeur + 1))
  }
  if (valeur !== null && typeof valeur === 'object') {
    const objet = valeur as Record<string, unknown>
    for (const champ of ['texte', 'text', 'replique']) {
      if (typeof objet[champ] === 'string') return [objet[champ]]
    }
    return Object.values(objet).flatMap((v) => versListeRepliques(v, profondeur + 1))
  }
  return []
}

/** Clé normalisée pour rapprocher 'delegue-syndical' de 'delegueSyndical', 'délégué_syndical'… */
function normaliserCle(cle: string): string {
  return cle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function extraireRepliquesDuModule(module: unknown, personaId: PersonaId): string[] | null {
  if (module === null || typeof module !== 'object') return null
  const exports = module as Record<string, unknown>
  const candidats = [exports['DIALOGUES'], exports['DIALOGUES_PERSONAS'], exports['default']]
  const cible = normaliserCle(personaId)
  for (const candidat of candidats) {
    if (candidat === null || candidat === undefined || typeof candidat !== 'object') continue
    for (const [cle, valeur] of Object.entries(candidat as Record<string, unknown>)) {
      if (normaliserCle(cle) !== cible) continue
      const repliques = versListeRepliques(valeur)
      if (repliques.length > 0) return repliques
    }
  }
  return null
}

// ————————————————————————— Répliques neutres intégrées (dégradation propre) —————————————————————————

const REPLIQUES_NEUTRES: Record<PersonaId, readonly string[]> = {
  fournisseur: [
    `On se connaît, on va trouver un terrain d'entente — mais je ne travaille pas à perte.`,
    `Vos volumes, je les vois. Vos délais de paiement aussi. Parlons des deux.`,
    `Je peux faire un geste, à condition que ça reste raisonnable pour mon atelier.`,
  ],
  'client-grand-compte': [
    `Votre dossier est à l'étude au service achats ; restent les conditions à cadrer.`,
    `Nous massifions nos achats cette année : alignez-vous, et le contrat est à vous.`,
    `Le cahier des charges est clair. La question, c'est votre effort commercial.`,
  ],
  banquier: [
    `Votre dossier présente un point d'attention, mais rien d'insurmontable en comité.`,
    `Nous accompagnons les projets solides ; le vôtre mérite qu'on en parle chiffres en main.`,
    `La banque vous suit — dans la limite de ce que vos ratios autorisent.`,
  ],
  'expert-comptable': [
    `J'ai repris vos chiffres un à un : voici ce qu'il faut retenir pour ce mois-ci.`,
    `Rien d'alarmant à ce stade, mais deux points méritent votre attention.`,
    `Les échéances n'attendent pas : regardons ensemble ce que le moteur a calculé.`,
  ],
  vc: [
    `On est très excités par la traction, mais la valo doit rester dans le marché.`,
    `Le deal nous intéresse — reste à s'entendre sur la term sheet, comme toujours.`,
    `Beau parcours. Maintenant parlons dilution, board et liquidation preference.`,
  ],
  'delegue-syndical': [
    `Les collègues font le boulot, les chiffres le prouvent : à toi de faire le tien.`,
    `On ne demande pas la lune, on demande ce qui est juste — regarde les bornes.`,
    `Signe quelque chose de correct et tout le monde retourne bosser tranquille.`,
  ],
  'administrateur-board': [
    `Vos indicateurs appellent une question simple, et j'aimerais une réponse simple.`,
    `Le conseil vous suit, mais il vous regarde aussi. Expliquez-nous ce chiffre.`,
    `Je ne doute pas de l'ambition ; je m'interroge sur l'exécution.`,
  ],
  auditeur: [
    `Nos diligences sont achevées. Voici notre opinion, fondée sur les seuls constats.`,
    `Les comptes parlent d'eux-mêmes ; notre rôle est d'en tirer l'opinion qui s'impose.`,
    `Nous avons relevé ce que nous avons relevé. L'opinion suit les faits.`,
  ],
  journaliste: [
    `Merci de me recevoir — mes lecteurs se posent une question, et moi aussi.`,
    `Votre communiqué dit une chose, les faits en montrent une autre. Éclairez-nous.`,
    `Je note. Une dernière question, et je vous laisse à vos affaires.`,
  ],
  daf: [
    `Le CA c'est de la vanité, la tréso c'est la réalité : voilà où on en est.`,
    `J'ai passé les chiffres du moteur au crible — deux décisions s'imposent.`,
    `On tient la ligne, mais je veux un point cash chaque semaine.`,
  ],
  concurrent: [
    `Joli parcours… pour l'instant. Le marché a de la mémoire, tu sais.`,
    `On se recroisera au prochain salon — d'ici là, profite bien de ta part de marché.`,
    `Ton positionnement est intéressant. Le mien est rentable.`,
  ],
}

// ————————————————————————— Lecture du contexte compact —————————————————————————

type Ctx = Record<string, unknown>

function extrairePersonaId(systeme: string): PersonaId | null {
  const correspondance = /\[\[persona:([a-z-]+)\]\]/.exec(systeme)
  const id = correspondance?.[1]
  return id !== undefined && (PERSONA_IDS as readonly string[]).includes(id)
    ? (id as PersonaId)
    : null
}

function extraireContexte(utilisateur: string): Ctx {
  try {
    // Premier objet JSON ÉQUILIBRÉ : le message utilisateur contient aussi le squelette de
    // format en fin de message — un slice premier-{ / dernier-} serait illisible.
    const valeur = extrairePremierObjetJSON(utilisateur)
    return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur)
      ? (valeur as Ctx)
      : {}
  } catch {
    return {}
  }
}

/** Lecture sûre d'un nombre à un chemin pointé (ex. « bornes.primeMax »). */
function nb(ctx: Ctx, chemin: string, defaut: number): number {
  let courant: unknown = ctx
  for (const segment of chemin.split('.')) {
    if (courant === null || typeof courant !== 'object') return defaut
    courant = (courant as Record<string, unknown>)[segment]
  }
  return typeof courant === 'number' && Number.isFinite(courant) ? courant : defaut
}

function clamp(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

// ————————————————————————— Arbres de décision par persona (design pur, R2 : les —————————————
// nombres produits ici sont des positions DANS les bornes moteur du contexte, et actions.ts
// les re-clampe de toute façon avant tout retour).

type Arbre = (ctx: Ctx, rng: Rng, replique: string) => Record<string, unknown>

const ARBRES: Record<PersonaId, Arbre> = {
  fournisseur: (ctx, rng, replique) => {
    const remiseMax = nb(ctx, 'bornes.remiseMaxPct', 0)
    const delaiMin = nb(ctx, 'bornes.delaiPaiementMinJours', 0)
    const delaiMax = nb(ctx, 'bornes.delaiPaiementMaxJours', 60)
    const remiseDemandee = nb(ctx, 'demande.remiseDemandeePct', 0)
    const delaiDemande = nb(ctx, 'demande.delaiDemandeJours', delaiMin)
    const reputation = nb(ctx, 'reputation', 3)
    // Bon client (réputation ≥ 3) : il lâche jusqu'à 80 % de la remise max ; sinon 50 %.
    const accepte = remiseDemandee <= remiseMax * (reputation >= 3 ? 0.8 : 0.5)
    return {
      replique,
      accepte,
      remisePct: clamp(
        accepte ? remiseDemandee : remiseMax * rng.range(0.2, 0.5),
        0,
        remiseMax,
      ),
      delaiPaiementJours: Math.round(clamp(delaiDemande, delaiMin, delaiMax)),
    }
  },
  'client-grand-compte': (ctx, rng, replique) => {
    const remiseMax = nb(ctx, 'bornes.remiseMaxPct', 0)
    const delaiMax = nb(ctx, 'bornes.delaiPaiementMaxJours', 60)
    const prixVente = nb(ctx, 'prixVente', 0)
    const prixReference = nb(ctx, 'prixReference', prixVente)
    return {
      replique,
      // Il signe si le prix est déjà au niveau du marché ; sinon il exige l'effort d'abord.
      accepte: prixVente <= prixReference,
      remiseExigeePct: clamp(remiseMax * rng.range(0.5, 0.9), 0, 1),
      delaiPaiementJours: Math.round(clamp(delaiMax, 0, 365)),
    }
  },
  banquier: (ctx, rng, replique) => {
    const montantMax = nb(ctx, 'bornes.montantMax', 0)
    const tauxMin = nb(ctx, 'bornes.tauxAnnuelMin', 0)
    const tauxMax = nb(ctx, 'bornes.tauxAnnuelMax', tauxMin)
    const dureeMin = nb(ctx, 'bornes.dureeMoisMin', 1)
    const dureeMax = nb(ctx, 'bornes.dureeMoisMax', Math.max(1, dureeMin))
    const montant = nb(ctx, 'demande.montant', 0)
    const duree = nb(ctx, 'demande.dureeMois', dureeMin)
    const ca = nb(ctx, 'caFactureAnnee', 0)
    const dettes = nb(ctx, 'dettesEnCours', 0)
    // Ratio d'endettement simple : plus il monte, plus le taux grimpe dans la fourchette.
    const risque = ca > 0 ? clamp(dettes / ca, 0, 1) : 1
    const accord = montant > 0 && montant <= montantMax && risque < 0.6
    return {
      replique,
      accord,
      montantAccorde: accord ? montant : 0,
      tauxAnnuel: clamp(
        tauxMin + (tauxMax - tauxMin) * clamp(0.25 + 0.5 * risque + rng.range(0, 0.25), 0, 1),
        0,
        1,
      ),
      dureeMois: Math.round(clamp(duree, dureeMin, dureeMax)),
    }
  },
  'expert-comptable': (ctx, rng, replique) => {
    const impayes = nb(ctx, 'echeancesImpayeesRecentes', 0)
    const score = nb(ctx, 'scoreLegalite', 100)
    const cles = Object.keys(
      (typeof ctx['calculsMoteur'] === 'object' && ctx['calculsMoteur'] !== null
        ? ctx['calculsMoteur']
        : {}) as Record<string, unknown>,
    )
    const points =
      cles.length > 0
        ? cles.slice(0, 3).map((cle) => `Surveillez la ligne « ${cle} » au prochain arrêté.`)
        : [rng.pick([
            `Tenez votre échéancier à jour : les pénalités coûtent plus cher que la rigueur.`,
            `Classez vos justificatifs au fil de l'eau, pas la veille de la déclaration.`,
            `Un point mensuel sur la trésorerie évite bien des courriers recommandés.`,
          ])]
    return {
      replique,
      pointsDeVigilance: points,
      niveauAlerte: impayes > 0 ? 'URGENT' : score < 50 ? 'VIGILANCE' : 'RAS',
    }
  },
  vc: (ctx, rng, replique) => {
    const valoMin = nb(ctx, 'bornes.valoPreMin', 0)
    const valoMax = nb(ctx, 'bornes.valoPreMax', valoMin)
    const preference = nb(ctx, 'bornes.liquidationPreference', 1)
    const boardSeat = ctx['bornes'] !== null &&
      typeof ctx['bornes'] === 'object' &&
      (ctx['bornes'] as Record<string, unknown>)['boardSeat'] === true
    const preMoneyDemandee = nb(ctx, 'demande.preMoney', valoMax)
    // Le VC tire vers le bas de la fourchette ; il signe si le fondateur reste sous 60 %.
    return {
      replique,
      accepte: preMoneyDemandee <= valoMin + 0.6 * (valoMax - valoMin),
      valoPreMoney: valoMin + rng.range(0.15, 0.45) * (valoMax - valoMin),
      liquidationPreference: preference,
      boardSeat,
    }
  },
  'delegue-syndical': (ctx, rng, replique) => {
    const min = nb(ctx, 'bornes.augmentationMin', 0)
    const max = nb(ctx, 'bornes.augmentationMax', min)
    const primeMax = nb(ctx, 'bornes.primeMax', 0)
    const climat = nb(ctx, 'climatSocial', 70)
    const propositionJoueur = nb(ctx, 'propositionJoueur.augmentation', Number.NaN)
    // Climat tendu (< 40) : la revendication d'ouverture vise le haut de la fourchette.
    const position = climat < 40 ? rng.range(0.75, 0.95) : rng.range(0.55, 0.8)
    const milieu = (min + max) / 2
    return {
      replique,
      accepteProposition: Number.isFinite(propositionJoueur)
        ? propositionJoueur >= milieu
        : false,
      augmentation: clamp(min + position * (max - min), 0, 1),
      prime: Math.round(primeMax * rng.range(0.5, 0.9)),
    }
  },
  'administrateur-board': (ctx, rng, replique) => {
    const kpis = (typeof ctx['kpis'] === 'object' && ctx['kpis'] !== null
      ? ctx['kpis']
      : {}) as Record<string, unknown>
    const cles = Object.keys(kpis)
    const questions =
      cles.length > 0
        ? cles.slice(0, 2).map((cle) => `Comment expliquez-vous l'évolution de « ${cle} » ?`)
        : [rng.pick([
            `Quel est votre plan si le marché se retourne au prochain trimestre ?`,
            `Où en est la succession des postes clés de la direction ?`,
            `Quelle ligne du budget sacrifiez-vous en premier si le cash se tend ?`,
          ])]
    const valeurs = Object.values(kpis).filter((v): v is number => typeof v === 'number')
    return {
      replique,
      questions,
      satisfait: valeurs.length > 0 && valeurs.every((v) => v >= 0),
    }
  },
  auditeur: (ctx, _rng, replique) => {
    const score = nb(ctx, 'scoreLegalite', 100)
    const irregularites =
      nb(ctx, 'irregularites.cotisationsEludees', 0) +
      nb(ctx, 'irregularites.tvaEludee', 0) +
      nb(ctx, 'irregularites.caDissimule', 0)
    if (irregularites > 0) {
      return {
        replique,
        reserves: [
          `Des irrégularités sociales ou fiscales non régularisées affectent la sincérité des comptes.`,
        ],
        certification: score < 40 ? 'REFUS' : 'RESERVES',
      }
    }
    if (score >= 60) return { replique, reserves: [], certification: 'CERTIFIE' }
    return {
      replique,
      reserves: [`Le contrôle interne présente des faiblesses incompatibles avec une opinion sans réserve.`],
      certification: 'RESERVES',
    }
  },
  journaliste: (ctx, rng, replique) => {
    const reputation = nb(ctx, 'reputation', 3)
    const score = nb(ctx, 'scoreLegalite', 100)
    const sujet = typeof ctx['sujet'] === 'string' && ctx['sujet'].length > 0
      ? ctx['sujet']
      : 'la situation de votre entreprise'
    return {
      replique,
      questionSuivante: rng.pick([
        `Concrètement, qu'avez-vous changé depuis ${sujet} ?`,
        `Vos salariés ont-ils été informés avant la presse au sujet de ${sujet} ?`,
        `Qui porte la responsabilité de ${sujet}, si ce n'est la direction ?`,
      ]),
      tonaliteArticle: score < 50 ? 'HOSTILE' : reputation >= 3.5 ? 'FAVORABLE' : 'NEUTRE',
    }
  },
  daf: (ctx, rng, replique) => {
    const treso = nb(ctx, 'treso', 0)
    const impayes = nb(ctx, 'echeancesImpayeesRecentes', 0)
    return {
      replique,
      recommandations: [
        rng.pick([
          `Relancer systématiquement les factures à J+5 de l'échéance.`,
          `Geler les dépenses non engagées jusqu'au prochain point cash.`,
          `Renégocier les délais fournisseurs avant de toucher au découvert.`,
        ]),
      ],
      prioriteTresorerie: treso < 0 || impayes > 0,
    }
  },
  concurrent: (ctx, rng, replique) => {
    const prixJoueur = nb(ctx, 'prixJoueur', 0)
    const partMarche = nb(ctx, 'partMarcheJoueur', 0)
    const concurrents = Array.isArray(ctx['concurrents']) ? ctx['concurrents'] : []
    const prixConcurrents = concurrents
      .map((c) =>
        c !== null && typeof c === 'object' ? (c as Record<string, unknown>)['prix'] : null,
      )
      .filter((p): p is number => typeof p === 'number')
    const prixMin = prixConcurrents.length > 0 ? Math.min(...prixConcurrents) : Number.NaN
    const intention =
      Number.isFinite(prixMin) && prixJoueur < prixMin
        ? 'BAISSE_PRIX'
        : partMarche > 0.25
          ? 'CAMPAGNE_MARKETING'
          : rng.pick(['STATU_QUO', 'DEBAUCHAGE'] as const)
    return { replique, intention }
  },
}

// ————————————————————————— Le provider —————————————————————————

export interface ConfigRules {
  /** Graine de la partie (R6) — les réponses en dérivent entièrement. */
  seed: number
  /** Injectable pour les tests : remplace le chargement de src/data/dialogues.ts. */
  chargerModuleDialogues?: () => Promise<unknown>
}

export class ProviderRules implements ProviderIA {
  readonly type = 'rules' as const
  private readonly seed: number
  private readonly chargerModuleDialogues: (() => Promise<unknown>) | undefined
  private moduleDialogues: Promise<unknown | null> | null = null

  constructor(config: ConfigRules) {
    this.seed = config.seed
    this.chargerModuleDialogues = config.chargerModuleDialogues
  }

  /** Le fallback est toujours disponible — c'est sa raison d'être. */
  async isAvailable(): Promise<boolean> {
    return true
  }

  private chargerDialogues(): Promise<unknown | null> {
    if (this.moduleDialogues === null) {
      const chargeur =
        this.chargerModuleDialogues ?? CHARGEURS_DIALOGUES['../../data/dialogues.ts']
      this.moduleDialogues =
        chargeur === undefined
          ? Promise.resolve(null)
          : chargeur().catch(() => null)
    }
    return this.moduleDialogues
  }

  private async repliquesPour(personaId: PersonaId): Promise<readonly string[]> {
    const module = await this.chargerDialogues()
    const externes = module === null ? null : extraireRepliquesDuModule(module, personaId)
    return externes ?? REPLIQUES_NEUTRES[personaId]
  }

  async chat(msgs: ChatMsg[], _opts?: ChatOpts): Promise<string> {
    const systeme = msgs.find((m) => m.role === 'system')?.content ?? ''
    const utilisateur = [...msgs].reverse().find((m) => m.role === 'user')?.content ?? ''
    const personaId = extrairePersonaId(systeme)
    if (personaId === null) {
      // Persona inconnu : réponse minimale mais JSON valide (dégradation propre).
      return JSON.stringify({ replique: `Reprenons ce point au prochain rendez-vous.` })
    }
    // R6 : fork nommé par persona, puis par message — même seed + mêmes messages ⇒ même réponse.
    const rng = createRng(this.seed).fork(`rules:${personaId}`).fork(`msg:${utilisateur}`)
    const repliques = await this.repliquesPour(personaId)
    const replique = rng.pick(repliques)
    return JSON.stringify(ARBRES[personaId](extraireContexte(utilisateur), rng, replique))
  }
}
