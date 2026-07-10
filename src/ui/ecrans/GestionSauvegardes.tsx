// Registre des sauvegardes — modale accessible depuis l'accueil et le cockpit :
// trois dossiers manuels + la sauvegarde automatique, export JSON (téléchargement Blob)
// et import (fichier → importerJSON du store). Tout est local (IndexedDB) — règle R4.

import { useEffect, useState } from 'react'
import { SLOTS } from '../../store/saves'
import type { SlotId } from '../../store/saves'
import { useGameStore } from '../../store/gameStore'
import { Bouton } from '../composants/Bouton'

export interface GestionSauvegardesProps {
  onFermer: () => void
}

const NOMS_SLOTS: Record<SlotId, string> = {
  slot1: 'Dossier n° 1',
  slot2: 'Dossier n° 2',
  slot3: 'Dossier n° 3',
  autosave: 'Sauvegarde automatique',
}

function messageErreur(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : 'Incident non répertorié au greffe.'
}

function nomDeFichierExport(nomEntreprise: string, mois: number): string {
  const nomPropre = nomEntreprise.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'partie'
  return `kbis-empire-${nomPropre}-mois-${mois}.json`
}

export function GestionSauvegardes({ onFermer }: GestionSauvegardesProps) {
  const etat = useGameStore((s) => s.etat)
  const slots = useGameStore((s) => s.chargementSlots)
  const sauvegarder = useGameStore((s) => s.sauvegarder)
  const charger = useGameStore((s) => s.charger)
  const rafraichirSlots = useGameStore((s) => s.rafraichirSlots)
  const exporterJSON = useGameStore((s) => s.exporterJSON)
  const importerJSON = useGameStore((s) => s.importerJSON)
  const [message, setMessage] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    void rafraichirSlots()
  }, [rafraichirSlots])

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent): void {
      if (evenement.key === 'Escape') onFermer()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [onFermer])

  async function consigner(slot: SlotId): Promise<void> {
    setErreur(null)
    try {
      await sauvegarder(slot)
      await rafraichirSlots()
      setMessage(`Partie consignée au ${NOMS_SLOTS[slot]}. Le greffe en accuse réception.`)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  async function reprendre(slot: SlotId): Promise<void> {
    setErreur(null)
    try {
      await charger(slot)
      onFermer()
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  function telechargerExport(): void {
    setErreur(null)
    try {
      const json = exporterJSON()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const lien = document.createElement('a')
      lien.href = url
      lien.download = nomDeFichierExport(etat?.entreprise.nom ?? 'partie', etat?.meta.mois ?? 0)
      lien.click()
      URL.revokeObjectURL(url)
      setMessage('Copie intégrale du dossier délivrée au format JSON, tampon compris.')
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  async function importerFichier(fichier: File): Promise<void> {
    setErreur(null)
    try {
      const json = await fichier.text()
      importerJSON(json)
      onFermer()
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-registre-sauvegardes"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <h2 id="titre-registre-sauvegardes" className="font-display text-xl font-bold">
              Registre des sauvegardes
            </h2>
            <p className="libelle-cerfa text-xs opacity-75">
              Conservation locale — aucun exemplaire ne quitte votre machine
            </p>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le registre"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        {erreur !== null && (
          <p role="alert" className="mb-3 bg-tampon px-2 py-1 text-sm font-semibold text-white">
            ⚠ {erreur}
          </p>
        )}
        {message !== null && erreur === null && (
          <p role="status" className="mb-3 border-2 border-valide px-2 py-1 text-sm">
            {message}
          </p>
        )}

        <ul className="mb-4 divide-y divide-dashed divide-trait">
          {SLOTS.map((slot) => {
            const info = slots.find((s) => s.slot === slot)
            const present = info?.present ?? false
            return (
              <li key={slot} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="libelle-cerfa font-semibold">{NOMS_SLOTS[slot]}</p>
                  {present ? (
                    <p>
                      {info?.nomEntreprise ?? 'Entreprise sans dénomination'}
                      {info?.mois !== null && info?.mois !== undefined && (
                        <span className="chiffres opacity-75"> — mois {info.mois}</span>
                      )}
                    </p>
                  ) : (
                    <p className="opacity-70">Emplacement vide — aucun dossier déposé</p>
                  )}
                </div>
                {slot !== 'autosave' && (
                  <button
                    type="button"
                    onClick={() => void consigner(slot)}
                    disabled={etat === null}
                    className="libelle-cerfa border-2 border-marianne px-2 py-1 font-semibold text-marianne hover:bg-marianne hover:text-white disabled:cursor-not-allowed disabled:opacity-40 dark:border-surligneur dark:text-surligneur dark:hover:bg-surligneur dark:hover:text-encre"
                  >
                    Consigner
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void reprendre(slot)}
                  disabled={!present}
                  className="libelle-cerfa border-2 border-texte px-2 py-1 font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Reprendre
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-2 border-t border-dashed border-trait pt-3">
          <Bouton
            variante="secondaire"
            onClick={telechargerExport}
            disabled={etat === null}
            className="w-full text-sm"
          >
            Exporter la partie (fichier JSON)
          </Bouton>
          <label className="flex w-full cursor-pointer flex-col gap-1">
            <span className="libelle-cerfa text-sm font-semibold">
              Importer une partie (pièce à joindre au format JSON)
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const fichier = e.target.files?.[0]
                if (fichier !== undefined) void importerFichier(fichier)
                e.target.value = ''
              }}
              className="border-2 border-dashed border-trait p-2 text-sm file:mr-3 file:border-2 file:border-texte file:bg-carte file:px-2 file:py-1 file:font-semibold file:text-texte"
            />
          </label>
          <p className="text-sm opacity-70">
            L'import remplace la partie en cours sans sommation préalable. Exportez d'abord si
            vous tenez à elle.
          </p>
        </div>
      </div>
    </div>
  )
}
