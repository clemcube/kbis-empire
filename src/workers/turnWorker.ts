// P6 — Web Worker de la clôture mensuelle (R9) : le turnResolver sort du thread UI dès que
// le navigateur expose `Worker`. Ce fichier n'a AUCUNE logique propre : il expose via Comlink
// la MÊME fonction pure `resoudreTour` que le fallback synchrone du store — chemin de calcul
// UNIQUE (R5/R6). État, décisions et rapport sont des objets 100 % JSON-sérialisables
// (contrainte déjà tenue par les sauvegardes IndexedDB/export JSON) : ils traversent
// postMessage par clonage structuré sans perte.

import { expose } from 'comlink'
import { resoudreTour } from '../engine/sim/turnResolver'
import type { DecisionsMensuelles, EtatPartie, ResultatTour } from '../engine/sim/state'

const api = {
  resoudreTour(etat: EtatPartie, decisions: DecisionsMensuelles): ResultatTour {
    return resoudreTour(etat, decisions)
  },
}

/** Surface Comlink du worker — consommée par le store via `wrap<TurnWorkerApi>` (import type
 * uniquement : ce module ne s'exécute JAMAIS dans le thread principal). */
export type TurnWorkerApi = typeof api

expose(api)
