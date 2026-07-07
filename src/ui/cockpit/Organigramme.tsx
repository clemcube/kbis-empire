// Organigramme (acte III) — le trombinoscope administratif de la direction : le fondateur
// en tête, puis les quatre postes de directeurs. Vacant : cadre pointillé « Poste à pourvoir »
// avec accès aux candidatures du mois ; occupé : nom, compétence en étoiles, salaire.
// Le recrutement choisi part au parapheur (buffer du cockpit) et sera signé à la clôture du
// mois via la décision embaucheDirecteur — l'UI ne recrute rien elle-même (règles R1/R2).

import { useState } from 'react'
import type { Directeur, PosteDirecteur } from '../../engine/org/orgchart'
import { POSTES_DIRECTEURS } from '../../engine/org/orgchart'
import { Carte } from '../composants/Carte'
import { EtoilesReputation } from '../composants/EtoilesReputation'
import { MontantEuro } from '../composants/MontantEuro'

export interface OrganigrammeProps {
  nomEntreprise: string
  /** Directeurs en poste (etat.directeurs) — jamais recalculés côté UI. */
  directeurs: Directeur[]
  /** Vivier du mois (etat.candidatsDirecteursDuMois), régénéré par le moteur chaque tour. */
  candidats: Directeur[]
  /** Recrutement déjà couché au parapheur (décision embaucheDirecteur en attente de clôture). */
  recrutementEnAttente: { poste: PosteDirecteur; candidatId: string } | null
  onRecruter: (poste: PosteDirecteur, candidatId: string) => void
  onAnnulerRecrutement: () => void
}

export const LIBELLES_POSTES: Record<PosteDirecteur, string> = {
  COMMERCIAL: 'Directeur commercial',
  PRODUCTION: 'Directeur de production',
  RH: 'Directeur des ressources humaines',
  FINANCE: 'Directeur administratif et financier',
}

/** Compétence moteur 0-1 rendue sur 5 étoiles — conversion d'affichage pure (× 5). */
function CompetenceEtoiles({ competence }: { competence: number }) {
  return <EtoilesReputation valeur={competence * 5} libelle="Compétence" />
}

function FicheDirecteur({ directeur }: { directeur: Directeur }) {
  return (
    <div className="flex flex-col gap-1 border-2 border-texte bg-carte p-3">
      <p className="libelle-cerfa text-xs font-semibold opacity-75">
        {LIBELLES_POSTES[directeur.poste]}
      </p>
      <p className="font-display text-base font-bold">{directeur.nom}</p>
      <CompetenceEtoiles competence={directeur.competence} />
      <p className="text-sm">
        <MontantEuro montant={directeur.brutMensuel} /> brut / mois
      </p>
    </div>
  )
}

function PosteVacant({
  poste,
  nbCandidats,
  recrutementNom,
  onOuvrirCandidatures,
  onAnnulerRecrutement,
}: {
  poste: PosteDirecteur
  nbCandidats: number
  /** Nom du candidat déjà au parapheur pour ce poste (null sinon). */
  recrutementNom: string | null
  onOuvrirCandidatures: () => void
  onAnnulerRecrutement: () => void
}) {
  return (
    <div className="flex flex-col gap-2 border-2 border-dashed border-trait p-3">
      <p className="libelle-cerfa text-xs font-semibold opacity-75">{LIBELLES_POSTES[poste]}</p>
      <p className="text-sm font-semibold opacity-85">Poste à pourvoir</p>
      <p className="text-xs opacity-70">En attendant, l'intérim de la fonction est assuré par vous.</p>
      {recrutementNom !== null ? (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> {recrutementNom} —
            contrat signé à la clôture du mois.
          </p>
          <button
            type="button"
            onClick={onAnnulerRecrutement}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler ce recrutement
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOuvrirCandidatures}
          disabled={nbCandidats === 0}
          aria-label={`Consulter les candidatures — ${LIBELLES_POSTES[poste]}`}
          className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1 text-xs font-semibold hover:bg-texte/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Consulter les candidatures ({nbCandidats})
        </button>
      )}
    </div>
  )
}

function ModaleCandidatures({
  poste,
  candidats,
  onRecruter,
  onFermer,
}: {
  poste: PosteDirecteur
  candidats: Directeur[]
  onRecruter: (candidatId: string) => void
  onFermer: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-candidatures"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <h2 id="titre-candidatures" className="font-display text-xl font-bold">
              Candidatures du mois
            </h2>
            <p className="libelle-cerfa text-xs opacity-75">{LIBELLES_POSTES[poste]}</p>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le dossier de candidatures"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        {candidats.length === 0 ? (
          <p className="text-sm opacity-75">
            Aucun dossier recevable ce mois-ci. Le marché des cadres a ses humeurs.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {candidats.map((candidat) => (
              <li
                key={candidat.id}
                className="flex flex-wrap items-center justify-between gap-3 border-2 border-trait bg-carte p-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-display text-base font-bold">{candidat.nom}</p>
                  <CompetenceEtoiles competence={candidat.competence} />
                  <p className="text-sm">
                    Prétentions : <MontantEuro montant={candidat.brutMensuel} /> brut / mois
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRecruter(candidat.id)}
                  aria-label={`Recruter ${candidat.nom}`}
                  className="border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
                >
                  Recruter
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs opacity-70">
          La promesse d'embauche part au parapheur : le contrat sera signé à la clôture du mois.
          Les candidats non retenus ne reviennent pas — ils ont leur fierté.
        </p>
      </div>
    </div>
  )
}

export function Organigramme({
  nomEntreprise,
  directeurs,
  candidats,
  recrutementEnAttente,
  onRecruter,
  onAnnulerRecrutement,
}: OrganigrammeProps) {
  const [posteOuvert, setPosteOuvert] = useState<PosteDirecteur | null>(null)

  const parPoste = new Map<PosteDirecteur, Directeur>()
  for (const directeur of directeurs) {
    // Doublon improbable (transition) : on affiche le plus compétent, comme le moteur l'exécute.
    const enPlace = parPoste.get(directeur.poste)
    if (enPlace === undefined || directeur.competence > enPlace.competence) {
      parPoste.set(directeur.poste, directeur)
    }
  }

  const nomCandidatEnAttente = (poste: PosteDirecteur): string | null => {
    if (recrutementEnAttente === null || recrutementEnAttente.poste !== poste) return null
    const candidat = candidats.find((c) => c.id === recrutementEnAttente.candidatId)
    return candidat?.nom ?? null
  }

  return (
    <Carte numero="CADRE 6" libelle="Organigramme de direction">
      <div className="mb-3 border-2 border-texte bg-carte p-3">
        <p className="libelle-cerfa text-xs font-semibold opacity-75">Direction générale</p>
        <p className="font-display text-base font-bold">Vous — fondateur et dirigeant</p>
        <p className="text-xs opacity-70">{nomEntreprise} — responsable de tout, y compris du reste.</p>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {POSTES_DIRECTEURS.map((poste) => {
          const directeur = parPoste.get(poste)
          return (
            <li key={poste}>
              {directeur !== undefined ? (
                <FicheDirecteur directeur={directeur} />
              ) : (
                <PosteVacant
                  poste={poste}
                  nbCandidats={candidats.filter((c) => c.poste === poste).length}
                  recrutementNom={nomCandidatEnAttente(poste)}
                  onOuvrirCandidatures={() => setPosteOuvert(poste)}
                  onAnnulerRecrutement={onAnnulerRecrutement}
                />
              )}
            </li>
          )
        })}
      </ul>

      {posteOuvert !== null && (
        <ModaleCandidatures
          poste={posteOuvert}
          candidats={candidats.filter((c) => c.poste === posteOuvert)}
          onRecruter={(candidatId) => {
            onRecruter(posteOuvert, candidatId)
            setPosteOuvert(null)
          }}
          onFermer={() => setPosteOuvert(null)}
        />
      )}
    </Carte>
  )
}
