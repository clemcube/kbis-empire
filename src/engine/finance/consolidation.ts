// P5 — Consolidation des comptes du groupe (acte IV) : intégration globale des filiales
// contrôlées, élimination des flux intragroupe, intérêts minoritaires, dette nette consolidée
// pour les covenants LBO (GROWTH_2026.lbo côté appelant). Moteur pur (R5/R6) : zéro mutation,
// zéro aléa, état 100 % sérialisable. Aucun paramètre légal local — le seuil de contrôle est
// une convention comptable traitée comme constante de design (commentée).
//
// Modèle de flux intragroupe (contrat d'entrée) : chaque flux est porté par l'entité
// ÉMETTRICE, `versFilialeId` désigne la contrepartie.
// - VENTES / MANAGEMENT_FEES : produit compté dans le CA et l'EBITDA de l'émetteur ;
//   APPROX — les comptes individuels de la contrepartie ne portent PAS la charge miroir
//   (le flux n'existe qu'une fois dans les agrégats d'entrée), donc l'élimination retranche
//   le montant du CA ET de l'EBITDA consolidés (voir LIMITES.md).
// - DIVIDENDE : versé par l'émetteur (la distribution ne touche pas son résultat), compté en
//   produit financier dans le résultat net du destinataire → neutralisé au résultat consolidé
//   uniquement (jamais au CA/EBITDA, un dividende n'est pas de l'exploitation).

// design — seuil de contrôle de l'intégration globale : détention STRICTEMENT > 50 %
// (majorité). À 50 % ou moins, la mise en équivalence n'est pas modélisée (APPROX) :
// la filiale est simplement exclue du périmètre et listée dans `exclusionsMiseEnEquivalence`.
const SEUIL_CONTROLE_INTEGRATION_GLOBALE = 0.5

export type TypeFluxIntragroupe = 'MANAGEMENT_FEES' | 'DIVIDENDE' | 'VENTES'

export interface FluxIntragroupe {
  versFilialeId: string
  montant: number
  type: TypeFluxIntragroupe
}

export interface ComptesFiliale {
  filialeId: string
  nom: string
  /** Fraction de 1 détenue par la mère (convention pct du projet). Ignorée pour la mère. */
  detentionPct: number
  ca: number
  ebitda: number
  resultatNet: number
  treso: number
  detteFinanciere: number
  fluxIntragroupe: FluxIntragroupe[]
}

export interface ComptesConsolides {
  caConsolide: number
  ebitdaConsolide: number
  /** Part du groupe : Σ résultats − dividendes intragroupe − intérêts minoritaires. */
  resultatNetConsolide: number
  tresoConsolidee: number
  detteNetteConsolidee: number
  /** Σ résultat net des filiales intégrées × (1 − détention). */
  interetsMinoritaires: number
  /** Total des flux intragroupe éliminés (ventes + fees + dividendes, périmètre intégré). */
  eliminationsIntragroupe: number
  /** APPROX — filiales à détention ≤ 50 % exclues du périmètre (mise en équivalence non modélisée). */
  exclusionsMiseEnEquivalence: string[]
}

/**
 * Consolide la mère et ses filiales par intégration globale (détention > 50 %) :
 * agrégation à 100 % ligne à ligne, élimination des flux intragroupe dont les DEUX bouts
 * sont dans le périmètre (un flux vers une filiale exclue ou un tiers reste consolidé),
 * intérêts minoritaires prélevés sur le résultat des filiales intégrées. La mère appartient
 * toujours au périmètre. Pure : les comptes d'entrée ne sont pas modifiés.
 */
export function consoliderGroupe(input: {
  mere: ComptesFiliale
  filiales: ComptesFiliale[]
}): ComptesConsolides {
  const integrees = input.filiales.filter(
    (f) => f.detentionPct > SEUIL_CONTROLE_INTEGRATION_GLOBALE,
  )
  const exclues = input.filiales.filter(
    (f) => f.detentionPct <= SEUIL_CONTROLE_INTEGRATION_GLOBALE,
  )
  const perimetre = [input.mere, ...integrees]
  const idsPerimetre = new Set(perimetre.map((entite) => entite.filialeId))

  let eliminationsExploitation = 0
  let eliminationsDividendes = 0
  for (const entite of perimetre) {
    for (const flux of entite.fluxIntragroupe) {
      if (!idsPerimetre.has(flux.versFilialeId)) continue
      if (flux.type === 'DIVIDENDE') eliminationsDividendes += flux.montant
      else eliminationsExploitation += flux.montant
    }
  }

  const somme = (valeur: (entite: ComptesFiliale) => number): number =>
    perimetre.reduce((acc, entite) => acc + valeur(entite), 0)

  const interetsMinoritaires = integrees.reduce(
    (acc, filiale) => acc + filiale.resultatNet * (1 - filiale.detentionPct),
    0,
  )
  const tresoConsolidee = somme((e) => e.treso)

  return {
    caConsolide: somme((e) => e.ca) - eliminationsExploitation,
    ebitdaConsolide: somme((e) => e.ebitda) - eliminationsExploitation,
    resultatNetConsolide:
      somme((e) => e.resultatNet) - eliminationsDividendes - interetsMinoritaires,
    tresoConsolidee,
    detteNetteConsolidee: somme((e) => e.detteFinanciere) - tresoConsolidee,
    interetsMinoritaires,
    eliminationsIntragroupe: eliminationsExploitation + eliminationsDividendes,
    exclusionsMiseEnEquivalence: exclues.map((f) => f.filialeId),
  }
}

/**
 * Ratio dette nette / EBITDA consolidé — l'agrégat des covenants LBO
 * (à comparer à GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax côté appelant).
 * design — cas dégénérés : trésorerie nette (dette nette ≤ 0) → 0 (covenant trivialement
 * respecté) ; EBITDA ≤ 0 avec dette nette positive → +Infinity (covenant cassé quel que soit
 * le seuil). Valeur dérivée à consommer immédiatement, à ne PAS persister (Infinity non
 * sérialisable JSON — voir LIMITES.md).
 */
export function ratioDetteNetteEbitda(conso: {
  detteNetteConsolidee: number
  ebitdaConsolide: number
}): number {
  if (conso.detteNetteConsolidee <= 0) return 0
  if (conso.ebitdaConsolide <= 0) return Number.POSITIVE_INFINITY
  return conso.detteNetteConsolidee / conso.ebitdaConsolide
}
