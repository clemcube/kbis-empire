// P8 — TUTORIEL : la première run DECOUVERTE est commentée, étape par étape. Fichier de
// DONNÉES : séquence typée, ancres UI symboliques, textes courts au tutoiement — les
// explications chiffrées renvoient TOUJOURS au codex par codexId (R-P : le jeu n'invente
// rien, la fiche porte les vrais chiffres via ses {ref:}). L'état d'avancement vit dans le
// STORE (dérivé), le drapeau « tutoriel fait » dans la méta persistée (IndexedDB kbis:meta,
// hors EtatPartie) — skippable à tout moment, JAMAIS affiché en REALISTE/CAUCHEMAR.

import type { CodexId } from './codex'

// ————————————————————————————————— Types —————————————————————————————————

/**
 * Déclencheurs du tutoriel — union fermée. Chacun correspond à la PREMIÈRE occurrence d'un
 * moment de jeu : signalé par l'UI (montage d'un volet, d'un cadre du cockpit) ou par le
 * store (clôture résolue). La séquence avance en « saut avant » : un déclencheur tardif
 * saute les étapes que le joueur a naturellement dépassées.
 */
export const DECLENCHEURS_TUTORIEL = [
  /** Volet 1 de la phase 0 (assistant de création) monté à l'écran. */
  'PHASE0_VOLET_1',
  /** Premier tour au cockpit (partie créée, mois 1 affiché). */
  'PREMIER_TOUR',
  /** La bannette (courrier du mois) est visible pour la première fois. */
  'PREMIERE_BANNETTE',
  /** Le parapheur déclaratif (Guichet réel) affiche son premier pli. */
  'PREMIER_PARAPHEUR',
  /** L'échéancier affiche la première échéance URSSAF. */
  'PREMIERE_ECHEANCE_URSSAF',
  /** Le joueur s'apprête à clôturer son premier mois (bouton FIN DU MOIS). */
  'PREMIERE_FIN_DE_MOIS',
  /** Premier rapport mensuel publié (signalé par le store après la clôture). */
  'PREMIER_RAPPORT',
  /** Premier événement à choix dans la bannette (signalé par le store). */
  'PREMIER_EVENEMENT',
  /** Première carte « Le saviez-vous ? » émise (signalé par le store) — fin du tutoriel. */
  'PREMIER_SAVIEZ_VOUS',
] as const

export type DeclencheurTutoriel = (typeof DECLENCHEURS_TUTORIEL)[number]

/** Ancres UI SYMBOLIQUES — l'UI (da-ui) mappe chaque ancre vers son composant réel. */
export type CibleTutoriel =
  | 'creation/volet-1'
  | 'cockpit/bandeau-kpi'
  | 'cockpit/bannette'
  | 'cockpit/parapheur'
  | 'cockpit/echeancier'
  | 'cockpit/bouton-fin-du-mois'
  | 'cockpit/rapport'
  | 'cockpit/codex'

export interface EtapeTutoriel {
  /** Id stable, préfixé `tuto/` — sert aux tests et à l'UI, jamais persisté par étape. */
  id: string
  declencheur: DeclencheurTutoriel
  cible: CibleTutoriel
  /** Deux à trois phrases, tutoiement, pédagogue — zéro chiffre légal (R2). */
  texte: string
  /** Fiche codex qui porte les chiffres exacts (R-P) — quand l'étape en appelle. */
  codexId?: CodexId
}

// ————————————————————————————————— La séquence —————————————————————————————————

/** Ordre pédagogique de la première run DECOUVERTE — une étape par déclencheur (1:1). */
export const SEQUENCE_TUTORIEL: readonly EtapeTutoriel[] = [
  {
    id: 'tuto/bienvenue',
    declencheur: 'PHASE0_VOLET_1',
    cible: 'creation/volet-1',
    texte: `Bienvenue au guichet. Sept volets pour créer ta boîte : chaque choix — statut, régime, financement — est réel et pèsera sur toute la partie. Prends ton temps, le greffe ne ferme jamais.`,
    codexId: 'codex/choix-statut',
  },
  {
    id: 'tuto/cockpit',
    declencheur: 'PREMIER_TOUR',
    cible: 'cockpit/bandeau-kpi',
    texte: `Voici ton cockpit. En haut : trésorerie, énergie, réputation. La trésorerie est ta jauge de vie — une entreprise rentable peut mourir d'un simple trou de caisse.`,
    codexId: 'codex/bfr-delais-paiement',
  },
  {
    id: 'tuto/bannette',
    declencheur: 'PREMIERE_BANNETTE',
    cible: 'cockpit/bannette',
    texte: `La bannette, c'est ton courrier du mois : administrations, clients, événements. Tout se lit — et certains plis attendent une réponse avant la clôture.`,
  },
  {
    id: 'tuto/parapheur',
    declencheur: 'PREMIER_PARAPHEUR',
    cible: 'cockpit/parapheur',
    texte: `Le parapheur porte tes déclarations. En découverte, un expert-comptable virtuel signe pour toi — regarde ce qu'il signe, c'est ça le métier. Déclarer n'est pas payer : la signature arme l'échéance.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'tuto/echeance-urssaf',
    declencheur: 'PREMIERE_ECHEANCE_URSSAF',
    cible: 'cockpit/echeancier',
    texte: `Ta première échéance URSSAF est armée : les cotisations se prélèvent sur le chiffre d'affaires déclaré. Provisionne — l'URSSAF n'appelle jamais pour dire que tout va bien.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'tuto/fin-de-mois',
    declencheur: 'PREMIERE_FIN_DE_MOIS',
    cible: 'cockpit/bouton-fin-du-mois',
    texte: `Un tour = un mois. Prends tes décisions — prix, marketing, embauches —, réponds au courrier, puis clôture : le moteur encaisse, décaisse et fait tomber les échéances.`,
  },
  {
    id: 'tuto/rapport',
    declencheur: 'PREMIER_RAPPORT',
    cible: 'cockpit/rapport',
    texte: `Ton premier rapport : ce qui est entré, ce qui est sorti, la trésorerie de fin. Compare le facturé et l'encaissé — l'écart, c'est tes clients qui te font crédit.`,
    codexId: 'codex/bfr-delais-paiement',
  },
  {
    id: 'tuto/evenement',
    declencheur: 'PREMIER_EVENEMENT',
    cible: 'cockpit/bannette',
    texte: `Un pli à choix vient d'arriver. Réponds avant la clôture, sinon la première option s'applique d'office. Et lis bien : certains courriers « officiels »... ne le sont pas.`,
    codexId: 'codex/arnaques-createurs',
  },
  {
    id: 'tuto/codex',
    declencheur: 'PREMIER_SAVIEZ_VOUS',
    cible: 'cockpit/codex',
    texte: `Première carte « Le saviez-vous ? » : elle apparaîtra à chaque première fois, et sa fiche codex porte les vrais chiffres. Le tutoriel s'arrête ici — le codex prend le relais.`,
  },
] as const
