// Écran d'accueil — le guichet unique du jeu. Composant PUR : aucun import du store,
// tout passe par les props (testabilité). Un néophyte doit comprendre en 10 secondes :
// un titre, un pitch, deux boutons, ses dossiers enregistrés.

import { Bouton } from '../composants/Bouton'
import { Carte } from '../composants/Carte'
import { VitrineSucces } from '../composants/VitrineSucces'
import { INDEX_ACHIEVEMENTS, NB_ACHIEVEMENTS } from '../composants/succes'

export interface SlotAccueil {
  slot: string
  present: boolean
  mois: number | null
  nomEntreprise: string | null
}

export interface AccueilProps {
  onNouvellePartie: () => void
  onCharger: () => void
  slots: SlotAccueil[]
  /** P7 — ouvre la modale des réglages de l'IA (provider, clés — localStorage uniquement). */
  onReglagesIA?: () => void
  /** P7 — ouvre le codex « Permis d'entreprendre » (fiches pédagogiques, quiz). */
  onOuvrirCodex?: () => void
  /** P8 — ids des succès débloqués (méta-progression) : badge « x/N » + vitrine par acte.
   *  Absent : ni badge ni vitrine (composant pur — il affiche ce qu'on lui confie). */
  succesDebloques?: readonly string[]
}

const NOMS_SLOTS: Record<string, string> = {
  slot1: 'Dossier n° 1',
  slot2: 'Dossier n° 2',
  slot3: 'Dossier n° 3',
  autosave: 'Sauvegarde automatique',
}

function nomDuSlot(slot: string): string {
  return NOMS_SLOTS[slot] ?? `Dossier « ${slot} »`
}

export function Accueil({
  onNouvellePartie,
  onCharger,
  slots,
  onReglagesIA,
  onOuvrirCodex,
  succesDebloques,
}: AccueilProps) {
  // Σ de présentation : simple comptage des ids reconnus — aucune règle de jeu ici.
  const nbDebloques =
    succesDebloques === undefined
      ? 0
      : new Set(succesDebloques.filter((id) => INDEX_ACHIEVEMENTS.has(id))).size
  return (
    // La clé bascule quand les dossiers arrivent d'IndexedDB : React remonte le sous-arbre
    // entier (nœuds neufs — aucun « layout shift » compté, la colonne centrée se recale sans
    // décalage cumulé). Rendu identique au pixel près pour le contenu inchangé, aucun état
    // interne à perdre ici.
    <main
      key={slots.length === 0 ? 'guichet-attente' : 'guichet-pret'}
      className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-8 bg-fond px-4 py-10 text-texte"
    >
      <header className="text-center">
        <p className="libelle-cerfa mb-2 text-sm opacity-75">
          République française — Guichet unique des empires
        </p>
        <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
          KBIS : EMPIRE
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed">
          Mois 1 : vous déposez votre dossier au guichet INPI. Mois 300 : votre groupe coté
          publie ses comptes consolidés. Entre les deux, la vraie fiscalité française 2026 —
          sans anesthésie.
        </p>
        {succesDebloques !== undefined && (
          <p data-testid="badge-succes" className="libelle-cerfa mt-3 text-sm opacity-75">
            Décorations au dossier :{' '}
            <span className="chiffres font-semibold">
              {nbDebloques}/{NB_ACHIEVEMENTS}
            </span>
          </p>
        )}
      </header>

      <div className="flex flex-col gap-3">
        <Bouton variante="primaire" onClick={onNouvellePartie} className="w-full text-lg">
          Nouvelle partie
        </Bouton>
        <Bouton variante="secondaire" onClick={onCharger} className="w-full">
          Charger une partie
        </Bouton>
        {(onOuvrirCodex !== undefined || onReglagesIA !== undefined) && (
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            {onOuvrirCodex !== undefined && (
              <button
                type="button"
                onClick={onOuvrirCodex}
                className="libelle-cerfa text-sm underline underline-offset-2 opacity-80 hover:opacity-100"
              >
                Permis d'entreprendre (codex)
              </button>
            )}
            {onReglagesIA !== undefined && (
              <button
                type="button"
                onClick={onReglagesIA}
                className="libelle-cerfa text-sm underline underline-offset-2 opacity-80 hover:opacity-100"
              >
                Réglages de l'IA
              </button>
            )}
          </div>
        )}
      </div>

      <Carte numero="CADRE 2" libelle="Dossiers enregistrés">
        {slots.length === 0 ? (
          <p className="text-sm opacity-75">
            Aucun emplacement de sauvegarde n'a été présenté au guichet.
          </p>
        ) : (
          <ul className="divide-y divide-dashed divide-trait">
            {slots.map(({ slot, present, mois, nomEntreprise }) => (
              <li key={slot} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="libelle-cerfa shrink-0 font-semibold">{nomDuSlot(slot)}</span>
                {present ? (
                  <span className="text-right">
                    {nomEntreprise ?? 'Entreprise sans dénomination'}
                    {mois !== null && (
                      <span className="chiffres opacity-75"> — mois {mois}</span>
                    )}
                  </span>
                ) : (
                  <span className="text-right opacity-70">
                    Emplacement vide — aucun dossier déposé
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Carte>

      {succesDebloques !== undefined && <VitrineSucces debloques={succesDebloques} />}

      <footer className="text-center text-sm opacity-70">
        Formulaire n° 2026-KBIS-01 — La Direction générale du Jeu vous remercie de votre
        coopération.
      </footer>
    </main>
  )
}
