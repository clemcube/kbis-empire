// Codex « Permis d'entreprendre » (P8 amorce, UI P7) — le classeur des 24 fiches
// pédagogiques VRAIES, accessible depuis l'accueil et le cockpit. Le corps des fiches est
// rendu par rendreTexteCodex : chaque {ref:} devient le VRAI montant des fichiers de vérité
// légale (R1) — l'UI n'écrit aucun chiffre. Quiz jouable : feedback immédiat, score de
// session (jamais persisté — c'est un exercice, pas un examen).

import { useState } from 'react'
import { CODEX, rendreTexteCodex, type CodexId, type FicheCodex } from '../../data/codex'
import { Bouton } from '../composants/Bouton'

export interface CodexProps {
  onFermer: () => void
  /** Fiche à ouvrir directement (lien d'une carte « Le saviez-vous ? », du relevé de fin de run…). */
  ficheInitiale?: CodexId | null
}

/** Regroupement d'affichage par acte — dérivé des tags `acte-N` des fiches (présentation). */
const ACTES: { tag: string; titre: string }[] = [
  { tag: 'acte-1', titre: 'Acte I — Le guichet du créateur' },
  { tag: 'acte-2', titre: "Acte II — L'employeur et la société" },
  { tag: 'acte-3', titre: 'Acte III — La PME structurée' },
  { tag: 'acte-4', titre: 'Acte IV — Le groupe' },
  { tag: 'acte-5', titre: 'Acte V — La multinationale' },
]

/** Rendu du markdown court des fiches : `### Titre` → sous-titre, le reste → paragraphes. */
function CorpsFiche({ corps }: { corps: string }) {
  const lignes = rendreTexteCodex(corps).split('\n')
  return (
    <div className="flex flex-col gap-2">
      {lignes.map((ligne, index) => {
        const texte = ligne.trim()
        if (texte.length === 0) return null
        if (texte.startsWith('### ')) {
          return (
            <h4 key={index} className="libelle-cerfa mt-2 text-sm font-bold">
              {texte.slice(4)}
            </h4>
          )
        }
        return (
          <p key={index} className="text-sm leading-relaxed">
            {texte}
          </p>
        )
      })}
    </div>
  )
}

function QuizFiche({
  fiche,
  reponseChoisie,
  onRepondre,
}: {
  fiche: FicheCodex
  reponseChoisie: number | undefined
  onRepondre: (index: number) => void
}) {
  const quiz = fiche.quiz
  if (quiz === undefined) return null
  const repondu = reponseChoisie !== undefined
  const correct = repondu && reponseChoisie === quiz.bonneReponseIndex
  return (
    <section
      aria-label="Quiz de la fiche"
      className="mt-4 border-2 border-dashed border-trait p-3"
    >
      <p className="libelle-cerfa mb-1 text-sm font-semibold">Contrôle des connaissances</p>
      <p className="mb-2 text-sm font-semibold">{quiz.question}</p>
      <div className="flex flex-col gap-2">
        {quiz.choix.map((choix, index) => {
          const estBonne = index === quiz.bonneReponseIndex
          const estChoisie = reponseChoisie === index
          return (
            <button
              key={index}
              type="button"
              disabled={repondu}
              aria-pressed={estChoisie}
              onClick={() => onRepondre(index)}
              className={`flex items-start gap-2 border-2 px-3 py-2 text-left text-sm disabled:cursor-default ${
                repondu && estBonne
                  ? 'border-valide bg-valide/10'
                  : repondu && estChoisie
                    ? 'border-tampon bg-tampon/10'
                    : 'border-texte bg-carte hover:bg-texte/10'
              }`}
            >
              <span aria-hidden="true" className="chiffres shrink-0">
                {estChoisie ? '[X]' : '[ ]'}
              </span>
              <span>{choix}</span>
            </button>
          )
        })}
      </div>
      {repondu && (
        <p role="status" className="mt-2 text-sm leading-relaxed">
          <span
            className={`mr-2 inline-block rotate-[-3deg] border-2 border-double px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] ${
              correct ? 'border-valide text-valide' : 'border-tampon text-tampon'
            }`}
          >
            {correct ? 'REÇU' : 'AJOURNÉ'}
          </span>
          {quiz.explication}
        </p>
      )}
    </section>
  )
}

export function Codex({ onFermer, ficheInitiale = null }: CodexProps) {
  const [ficheOuverte, setFicheOuverte] = useState<CodexId | null>(ficheInitiale)
  /** Réponses de quiz de la session (ficheId → index choisi) — score jamais persisté. */
  const [reponsesQuiz, setReponsesQuiz] = useState<Partial<Record<CodexId, number>>>({})

  const fiches = Object.values(CODEX)
  const jouees = Object.entries(reponsesQuiz)
  const bonnes = jouees.filter(
    ([id, index]) => CODEX[id as CodexId].quiz?.bonneReponseIndex === index,
  ).length
  const fiche = ficheOuverte !== null ? CODEX[ficheOuverte] : null

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-codex"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onFermer()
        }}
        className="max-h-full w-full max-w-2xl overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <p className="libelle-cerfa text-xs opacity-75">
              Livret réglementaire — millésime 2026, chiffres officiels
            </p>
            <h2 id="titre-codex" className="font-display text-xl font-bold">
              Permis d'entreprendre
            </h2>
            {jouees.length > 0 && (
              <p className="chiffres mt-1 text-xs opacity-80" data-testid="score-quiz">
                Quiz de la session : {bonnes} / {jouees.length}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le permis d'entreprendre"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        {fiche === null ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm opacity-80">
              Tout ce que le jeu vous fait vivre existe en vrai. Ces fiches donnent les
              chiffres officiels 2026, les échéances et les pièges — à lire avant qu'un
              courrier ne vous les apprenne.
            </p>
            {ACTES.map(({ tag, titre }) => {
              const fichesDeLActe = fiches.filter((f) => f.tags.includes(tag))
              if (fichesDeLActe.length === 0) return null
              return (
                <section key={tag} aria-label={titre}>
                  <h3 className="libelle-cerfa mb-2 border-b border-dashed border-trait pb-1 text-sm font-bold">
                    {titre}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {fichesDeLActe.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => setFicheOuverte(f.id)}
                          className="w-full border border-trait bg-carte p-2 text-left hover:bg-texte/10"
                        >
                          <span className="block font-display text-sm font-bold">{f.titre}</span>
                          <span className="block text-xs leading-relaxed opacity-80">
                            {f.resume}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        ) : (
          <article aria-label={fiche.titre}>
            <button
              type="button"
              onClick={() => setFicheOuverte(null)}
              className="libelle-cerfa mb-3 border-2 border-texte px-2 py-1 text-sm font-semibold hover:bg-texte/10"
            >
              ← Retour à la liste des fiches
            </button>
            <h3 className="mb-1 font-display text-lg font-bold">
              <span className="surligne">{fiche.titre}</span>
            </h3>
            <p className="mb-3 text-sm italic opacity-80">{fiche.resume}</p>
            <CorpsFiche corps={fiche.corps} />
            <QuizFiche
              fiche={fiche}
              reponseChoisie={reponsesQuiz[fiche.id]}
              onRepondre={(index) =>
                setReponsesQuiz((r) => ({ ...r, [fiche.id]: index }))
              }
            />
            <section aria-label="Sources officielles" className="mt-4 text-xs">
              <p className="libelle-cerfa mb-1 font-semibold opacity-75">
                Sources officielles (millésime {fiche.millesime})
              </p>
              <ul className="list-disc space-y-1 pl-4">
                {fiche.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:opacity-100"
                    >
                      {source.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <div className="mt-4 border-t border-dashed border-trait pt-3">
              <Bouton variante="secondaire" onClick={() => setFicheOuverte(null)} className="text-sm">
                Retour à la liste
              </Bouton>
            </div>
          </article>
        )}
      </div>
    </div>
  )
}
