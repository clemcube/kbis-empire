// P7 — Expert-comptable NARRATIF : quand la note EC du rapport existe (DECOUVERTE, mandat EC
// ou DAF en poste — c'est le moteur qui la produit), le persona expert-comptable la met en
// voix. Contrat R2 inchangé : le schéma du persona n'a AUCUN champ numérique libre — les
// seuls chiffres du texte final sont des MONTANTS DU MOTEUR, injectés PAR NOUS dans les
// placeholders de la liste fermée de dialogues.ts ({montant}, {entreprise}, {taux}, {mois}),
// déjà formatés (valeur + unité). Le résultat ne rentre JAMAIS dans l'état de partie ni dans
// le rapport (R6 : un provider LLM n'est pas déterministe — la narration reste une couche de
// présentation, portée par le store).

import type { EtatPartie, RapportMensuel } from '../engine/sim/state'
import type { PlaceholderDialogue } from '../data/dialogues'
import type { OrchestrateurIA } from './orchestrator'
import { commenterParExpertComptable } from './actions'

// Noms français des mois calendaires (formatage d'affichage — pas une donnée légale).
const MOIS_FRANCAIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const

const FORMAT_ENTIER_FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** « 12 400 € » — arrondi d'AFFICHAGE uniquement (le moteur, lui, ne s'arrondit jamais). */
export function formaterMontantEUR(montant: number): string {
  return `${FORMAT_ENTIER_FR.format(Math.round(montant))} €`
}

/** « 3,2 % » — fraction de 1 formatée en pourcentage d'affichage. */
export function formaterTauxPct(fraction: number): string {
  return `${(fraction * 100).toFixed(1).replace('.', ',')} %`
}

/** « septembre 2027 ». */
export function formaterMoisAnnee(moisCalendaire: number, annee: number): string {
  return `${MOIS_FRANCAIS[moisCalendaire - 1] ?? `mois ${moisCalendaire}`} ${annee}`
}

/** Substitue les placeholders de la liste FERMÉE de dialogues.ts — tout jeton sans valeur
 * fournie reste tel quel (visible, donc attrapé par les tests plutôt que masqué). */
export function substituerPlaceholders(
  texte: string,
  valeurs: Partial<Record<PlaceholderDialogue, string>>,
): string {
  return texte.replace(
    /\{(montant|entreprise|taux|mois)\}/g,
    (jeton, cle: PlaceholderDialogue) => valeurs[cle] ?? jeton,
  )
}

/**
 * Met en voix la note EC du rapport via le persona expert-comptable. Retourne null quand le
 * rapport ne porte pas de note EC (pas de mandat, pas de DECOUVERTE, pas de DAF) — la
 * narration n'existe que là où le moteur a déjà parlé. Provider selon l'orchestrateur fourni
 * (rules par défaut : répliques dialogues.ts, seedées R6).
 */
export async function narrerNoteEC(
  orchestrateur: OrchestrateurIA,
  etat: EtatPartie,
  rapport: RapportMensuel,
): Promise<string | null> {
  const noteEC = rapport.guichet?.noteEC
  if (noteEC === null || noteEC === undefined) return null
  const sortie = await commenterParExpertComptable(orchestrateur, etat, {
    // MONTANTS DU MOTEUR (R2) — l'IA commente ces chiffres, elle n'en produit aucun.
    calculsMoteur: {
      totalDecaisseDuMois: rapport.totalDecaissements,
      totalEncaisseDuMois: rapport.totalEncaissements,
      tresorerieFinDeMois: rapport.tresoFin,
    },
  })
  const valeurs: Partial<Record<PlaceholderDialogue, string>> = {
    montant: formaterMontantEUR(rapport.totalDecaissements),
    entreprise: etat.entreprise.nom,
    taux: formaterTauxPct(rapport.partMarche),
    mois: formaterMoisAnnee(rapport.moisCalendaire, rapport.annee),
  }
  return [
    substituerPlaceholders(sortie.replique, valeurs),
    ...sortie.pointsDeVigilance.map((point) => `• ${substituerPlaceholders(point, valeurs)}`),
  ].join('\n')
}
