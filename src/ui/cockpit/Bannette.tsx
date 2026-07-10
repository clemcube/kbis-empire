// Bannette du courrier — les événements en attente de l'état, rendus en plis administratifs.
// Chaque choix coche une case du formulaire de réponse ; la réponse part au greffe à la
// clôture du mois (repondreEvenement remplit le buffer du store, le moteur instruit ensuite).
// Composant pur : lookup des définitions dans les DONNÉES (src/data/events.ts), zéro calcul.

import { EVENTS_TOUS } from '../../data/events'
import type { CodexId } from '../../data/codex'
import type { EvenementDef } from '../../engine/events/eventEngine'
import type { EvenementEnAttente } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { Courrier } from '../composants/Courrier'
import { CarteSaviezVous } from './CarteSaviezVous'

// Index complet (actes I-III) : le turnResolver tire désormais sur EVENTS_TOUS — un pli
// d'acte III doit trouver sa définition ici comme les autres.
const INDEX_EVENEMENTS: ReadonlyMap<string, EvenementDef> = new Map(
  EVENTS_TOUS.map((def) => [def.id, def]),
)

/** P7 — plis de presse ouvrant une INTERVIEW négociée (session IA, persona journaliste) :
 *  liste de DESIGN des événements où un journaliste tend son micro. La réponse au pli
 *  (cases du formulaire) reste indépendante — l'interview est un droit de réponse EN PLUS. */
const EVENEMENTS_INTERVIEW: ReadonlySet<string> = new Set([
  'enquete-journaliste',
  'article-presse-locale',
  'presse-portrait-batisseur',
  'enquete-journalistique-internationale',
])

export interface BannetteProps {
  attentes: EvenementEnAttente[]
  /** evenementId → index du choix déjà coché (buffer du store). */
  reponses: Record<string, number>
  onRepondre: (evenementId: string, indexChoix: number) => void
  /** P5bis — note mensuelle de l'expert-comptable (rapport.guichet.noteEC) : pli informatif
   *  rendu comme un courrier, SANS transiter par le pool d'événements (R6). Non bloquant :
   *  il ne compte pas dans le badge des courriers en souffrance. */
  noteEC?: string | null
  /** P7 — id de la carte « Le saviez-vous ? » posée par le moteur (rapport.saviezVous). */
  saviezVousId?: string | null
  /** P7 — ouvre le codex « Permis d'entreprendre » sur une fiche (carte saviez-vous). */
  onOuvrirCodex?: (ficheId: CodexId) => void
  /** P7 — ouvre la salle de négociation INTERVIEW sur un pli de presse (sujet = objet du pli). */
  onNegocierInterview?: (evenementId: string, sujet: string) => void
}

export function Bannette({
  attentes,
  reponses,
  onRepondre,
  noteEC = null,
  saviezVousId = null,
  onOuvrirCodex,
  onNegocierInterview,
}: BannetteProps) {
  const plis = attentes
    .map((attente) => ({ attente, def: INDEX_EVENEMENTS.get(attente.evenementId) }))
    .filter((pli): pli is { attente: EvenementEnAttente; def: EvenementDef } => pli.def !== undefined)
  const nonTraites = plis.filter(({ def }) => reponses[def.id] === undefined).length

  return (
    <Carte numero="CADRE 1" libelle="Bannette du courrier entrant" ancreTutoriel="cockpit/bannette">
      <div className="mb-3 flex items-center gap-2">
        <span
          data-testid="badge-courriers"
          className={`chiffres inline-flex h-6 min-w-6 items-center justify-center px-1.5 text-sm font-bold ${
            nonTraites > 0 ? 'bg-surligneur text-encre' : 'bg-valide text-white'
          }`}
        >
          {nonTraites}
        </span>
        <span className="text-sm">
          {nonTraites > 0
            ? `courrier${nonTraites > 1 ? 's' : ''} en souffrance — l'administration n'aime pas attendre`
            : 'courrier en souffrance — la bannette est à jour'}
        </span>
      </div>

      {saviezVousId !== null && (
        <div className="mb-4">
          <CarteSaviezVous
            id={saviezVousId}
            {...(onOuvrirCodex !== undefined ? { onOuvrirCodex } : {})}
          />
        </div>
      )}

      {noteEC !== null && (
        <div className="mb-4">
          <Courrier
            expediteur="Votre expert-comptable"
            titre="Note du mois — déclarations télétransmises"
            corps={noteEC}
            enfants={
              <p className="text-sm">
                <span className="libelle-cerfa bg-valide px-2 py-0.5 font-semibold text-white">
                  Traité
                </span>{' '}
                Pli informatif — aucune action requise, tout est déjà télétransmis.
              </p>
            }
          />
        </div>
      )}

      {plis.length === 0 ? (
        noteEC === null ? (
          <p className="text-sm opacity-75">
            Aucun pli ce mois-ci. Rassurez-vous : l'administration finit toujours par écrire.
          </p>
        ) : null
      ) : (
        <ul className="flex flex-col gap-4">
          {plis.map(({ def }) => {
            const reponse = reponses[def.id]
            const traite = reponse !== undefined
            return (
              <li key={def.id} className={traite ? 'opacity-80' : ''}>
                <Courrier
                  expediteur={def.expediteur}
                  titre={def.titre}
                  corps={def.corps}
                  enfants={
                    <div className="flex flex-col gap-2">
                      {traite && (
                        <p className="text-sm">
                          <span className="libelle-cerfa bg-valide px-2 py-0.5 font-semibold text-white">
                            Traité
                          </span>{' '}
                          Votre réponse est consignée — elle sera instruite à la clôture du mois.
                        </p>
                      )}
                      {def.choix.map((choix, index) => {
                        const coche = reponse === index
                        return (
                          <button
                            key={index}
                            type="button"
                            aria-pressed={coche}
                            onClick={() => onRepondre(def.id, index)}
                            className={`flex items-start gap-2 border-2 px-3 py-2 text-left text-sm transition-colors motion-reduce:transition-none ${
                              coche
                                ? 'border-marianne bg-marianne text-white'
                                : 'border-texte bg-carte text-texte hover:bg-texte/10'
                            }`}
                          >
                            <span aria-hidden="true" className="chiffres shrink-0">
                              {coche ? '[X]' : '[ ]'}
                            </span>
                            <span>{choix.libelle}</span>
                          </button>
                        )
                      })}
                      {onNegocierInterview !== undefined && EVENEMENTS_INTERVIEW.has(def.id) && (
                        <button
                          type="button"
                          onClick={() => onNegocierInterview(def.id, def.titre)}
                          className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10"
                        >
                          Accorder une interview (négocier)
                        </button>
                      )}
                      {!traite && (
                        <p className="text-sm opacity-70">
                          Sans réponse de votre part avant la clôture, la première option
                          s'appliquera d'office, conformément aux usages.
                        </p>
                      )}
                    </div>
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
    </Carte>
  )
}
