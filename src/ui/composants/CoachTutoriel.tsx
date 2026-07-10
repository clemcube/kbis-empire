// P8 — Coach contextuel du tutoriel : la bulle « papier » du guichet, ancrée sur la cible
// de l'étape courante (ancre symbolique CibleTutoriel → attribut [data-tutoriel] posé par
// les composants concernés). Non-intrusif : aucun overlay, aucune capture de clic — la
// partie reste jouable bulle ouverte, la bulle suit le focal (recalage au défilement).
// « Compris » referme l'étape ; « Passer le tutoriel » est DÉFINITIF (confirmation en deux
// temps, persisté dans la méta par le store). Le lien codex ouvre la fiche qui porte les
// vrais chiffres (R-P). Accessible : role="status", focusable, défilement doux coupé sous
// prefers-reduced-motion. L'étape affichée est une DÉRIVATION pure du store (R2 : rien
// n'est calculé ici, pas même l'avancement).

import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { SEQUENCE_TUTORIEL } from '../../data/tutoriel'
import type { EtapeTutoriel } from '../../data/tutoriel'
import { etapeTutorielCourante, useGameStore } from '../../store/gameStore'
import { Codex } from '../ecrans/Codex'

/** Marge de sécurité entre la bulle et les bords de l'écran (px — design). */
const MARGE_PX = 16
/** Largeur maximale de la bulle (px — design, ~22 rem). */
const LARGEUR_MAX_PX = 352
/** Hauteur estimée de la bulle pour choisir dessus/dessous sans la mesurer (px — design). */
const HAUTEUR_ESTIMEE_PX = 240

function mouvementReduit(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Position FIXE de la bulle : sous la cible si la place le permet, au-dessus sinon.
 *  Cible introuvable ou sans géométrie (jsdom, composant démonté) : repli en bas d'écran. */
function positionBulle(cible: Element | null): CSSProperties {
  const base: CSSProperties = {
    maxWidth: `${LARGEUR_MAX_PX}px`,
    width: `calc(100vw - ${2 * MARGE_PX}px)`,
  }
  const rect = cible?.getBoundingClientRect() ?? null
  if (rect === null || (rect.width === 0 && rect.height === 0)) {
    return { ...base, left: MARGE_PX, bottom: MARGE_PX }
  }
  const left = Math.max(MARGE_PX, Math.min(rect.left, window.innerWidth - LARGEUR_MAX_PX - MARGE_PX))
  if (rect.bottom + HAUTEUR_ESTIMEE_PX <= window.innerHeight) {
    return { ...base, left, top: rect.bottom + 8 }
  }
  return { ...base, left, bottom: Math.max(MARGE_PX, window.innerHeight - rect.top + 8) }
}

function ActionsEtape({
  etape,
  onOuvrirCodex,
}: {
  etape: EtapeTutoriel
  onOuvrirCodex: () => void
}) {
  const fermerEtapeTutoriel = useGameStore((s) => s.fermerEtapeTutoriel)
  const passerTutoriel = useGameStore((s) => s.passerTutoriel)
  const [confirmerSkip, setConfirmerSkip] = useState(false)

  if (confirmerSkip) {
    return (
      <div className="mt-3 border-t border-dashed border-trait pt-2">
        <p className="text-sm font-semibold leading-relaxed">
          Passer le tutoriel est définitif : le guichet ne t'accompagnera plus, même pour tes
          prochaines entreprises.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void passerTutoriel()}
            className="libelle-cerfa border-2 border-tampon bg-tampon px-3 py-1.5 text-sm font-semibold text-white hover:brightness-95"
          >
            Passer définitivement
          </button>
          <button
            type="button"
            onClick={() => setConfirmerSkip(false)}
            className="libelle-cerfa border-2 border-texte bg-carte px-3 py-1.5 text-sm font-semibold text-texte hover:bg-texte/10"
          >
            Continuer le tutoriel
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <button
        type="button"
        onClick={() => void fermerEtapeTutoriel()}
        className="libelle-cerfa border-2 border-marianne bg-marianne px-4 py-1.5 text-sm font-semibold text-white hover:brightness-95"
      >
        Compris
      </button>
      {etape.codexId !== undefined && (
        <button
          type="button"
          onClick={onOuvrirCodex}
          className="libelle-cerfa border-2 border-texte bg-carte px-2.5 py-1 text-sm font-semibold text-texte hover:bg-texte/10"
        >
          Consulter la fiche du codex
        </button>
      )}
      <button
        type="button"
        onClick={() => setConfirmerSkip(true)}
        className="libelle-cerfa text-sm underline underline-offset-2 opacity-80 hover:opacity-100"
      >
        Passer le tutoriel
      </button>
    </div>
  )
}

export function CoachTutoriel() {
  const etape = useGameStore(etapeTutorielCourante)
  const [style, setStyle] = useState<CSSProperties>(() => positionBulle(null))
  const [codexOuvert, setCodexOuvert] = useState(false)

  useEffect(() => {
    setCodexOuvert(false)
    if (etape === null) return
    const cible = document.querySelector(`[data-tutoriel="${etape.cible}"]`)
    // Le focal d'abord : la cible revient à l'écran (doux, coupé sous reduced-motion).
    if (cible !== null && typeof cible.scrollIntoView === 'function') {
      cible.scrollIntoView({ behavior: mouvementReduit() ? 'auto' : 'smooth', block: 'center' })
    }
    const recaler = (): void => setStyle(positionBulle(cible))
    recaler()
    window.addEventListener('scroll', recaler, true)
    window.addEventListener('resize', recaler)
    return () => {
      window.removeEventListener('scroll', recaler, true)
      window.removeEventListener('resize', recaler)
    }
  }, [etape])

  if (etape === null) return null
  const numero = SEQUENCE_TUTORIEL.indexOf(etape) + 1

  return (
    <>
      <aside
        role="status"
        data-testid="bulle-tutoriel"
        tabIndex={-1}
        style={{ ...style, boxShadow: 'var(--ombre-levee)' }}
        className="bulle-tutoriel fixed z-40 border border-l-8 border-trait border-l-surligneur bg-carte p-4 text-texte"
      >
        <p className="libelle-cerfa mb-1 flex items-baseline justify-between gap-3 text-sm font-bold">
          <span className="bg-surligneur px-1.5 py-0.5 text-encre">Le guichet t'accompagne</span>
          <span className="chiffres text-xs font-semibold opacity-70">
            {numero}/{SEQUENCE_TUTORIEL.length}
          </span>
        </p>
        <p className="text-sm leading-relaxed">{etape.texte}</p>
        {/* key={etape.id} : la confirmation de skip retombe quand l'étape change. */}
        <ActionsEtape key={etape.id} etape={etape} onOuvrirCodex={() => setCodexOuvert(true)} />
      </aside>
      {codexOuvert && etape.codexId !== undefined && (
        <Codex onFermer={() => setCodexOuvert(false)} ficheInitiale={etape.codexId} />
      )}
    </>
  )
}
