// P8 — Toasts de déblocage des succès : quand le store publie un rapport portant des
// achievements (posés à la clôture, jamais par le moteur), chaque succès reçoit son accusé
// de réception — tampon « SUCCÈS » + titre, sobre, empilable, auto-escamoté. Non-intrusif :
// aucun montant, aucune règle (R2) — l'UI relaie ce que la détection PURE du moteur a
// retourné. role="status" (annonce polie), bouton de fermeture pour ne pas attendre.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { AchievementDef } from '../../data/achievements'
import type { RapportMensuel } from '../../engine/sim/state'
import { useGameStore } from '../../store/gameStore'
import { resoudreSucces } from './succes'

/** Durée d'affichage d'un toast avant escamotage (ms — design, le temps de lire un titre). */
export const TOAST_SUCCES_DUREE_MS = 6000

interface ToastEnCours {
  cle: number
  succes: AchievementDef
}

function Toast({
  cle,
  succes,
  onFermer,
}: {
  cle: number
  succes: AchievementDef
  onFermer: (cle: number) => void
}) {
  useEffect(() => {
    const minuterie = setTimeout(() => onFermer(cle), TOAST_SUCCES_DUREE_MS)
    return () => clearTimeout(minuterie)
  }, [cle, onFermer])

  return (
    <div
      role="status"
      data-testid={`toast-succes-${succes.id}`}
      className="toast-succes flex items-center gap-3 border border-trait bg-carte p-3 text-texte"
      style={{ boxShadow: 'var(--ombre-levee)' }}
    >
      <span
        aria-hidden="true"
        className="shrink-0 rotate-[-6deg] border-2 border-double border-valide px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] text-valide"
      >
        SUCCÈS
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold leading-snug">{succes.titre}</p>
        <p className="libelle-cerfa text-xs opacity-75">
          Décoration versée au dossier — vitrine à l'accueil.
        </p>
      </div>
      <button
        type="button"
        onClick={() => onFermer(cle)}
        aria-label={`Fermer la notification : ${succes.titre}`}
        className="libelle-cerfa shrink-0 border border-texte px-1.5 font-semibold text-texte hover:bg-texte/10"
      >
        ×
      </button>
    </div>
  )
}

export function ToastsSucces() {
  const dernierRapport = useGameStore((s) => s.dernierRapport)
  const [toasts, setToasts] = useState<ToastEnCours[]>([])
  const dejaTraite = useRef<RapportMensuel | null>(null)
  const prochaineCle = useRef(0)

  useEffect(() => {
    // Un rapport n'est notifié qu'une fois (référence) ; seuls les rapports posés par la
    // clôture portent des achievements — un rapport rechargé d'une sauvegarde n'en a pas.
    if (dernierRapport === null || dernierRapport === dejaTraite.current) return
    dejaTraite.current = dernierRapport
    const nouveaux = resoudreSucces(dernierRapport.achievements ?? [])
    if (nouveaux.length === 0) return
    setToasts((courants) => [
      ...courants,
      ...nouveaux.map((succes) => ({ cle: prochaineCle.current++, succes })),
    ])
  }, [dernierRapport])

  const fermer = useCallback((cle: number) => {
    setToasts((courants) => courants.filter((toast) => toast.cle !== cle))
  }, [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-label="Succès débloqués"
      className="fixed bottom-4 right-4 z-40 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {toasts.map(({ cle, succes }) => (
        <Toast key={cle} cle={cle} succes={succes} onFermer={fermer} />
      ))}
    </div>
  )
}
