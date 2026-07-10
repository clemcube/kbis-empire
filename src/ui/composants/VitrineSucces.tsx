// P8 — Vitrine des succès (accueil) : le « tableau des décorations » de la méta-progression,
// rayonné par acte. Débloqué : feuille pleine + tampon OBTENU ; verrouillé : grisé, titre et
// description visibles (les descriptions ne spoilent pas, R2) ; secret verrouillé : « ??? »,
// le greffe n'en dira pas plus. Composant PUR : il affiche la liste d'ids reçue en props
// (méta du store), sans rien recalculer.

import { Carte } from './Carte'
import { GROUPES_SUCCES, INDEX_ACHIEVEMENTS, NB_ACHIEVEMENTS, succesDuGroupe } from './succes'
import type { AchievementDef } from '../../data/achievements'

function LigneSucces({ succes, debloque }: { succes: AchievementDef; debloque: boolean }) {
  const cache = succes.secret === true && !debloque
  return (
    <li
      data-testid={`succes-${succes.id}`}
      className={
        debloque
          ? 'feuille flex flex-col gap-1 border border-trait bg-carte p-3'
          : 'flex flex-col gap-1 border border-dashed border-trait p-3 opacity-50'
      }
    >
      <p className="flex items-baseline justify-between gap-2 font-display text-sm font-bold leading-snug">
        <span>{cache ? '???' : succes.titre}</span>
        {debloque && (
          <span className="shrink-0 rotate-[-3deg] border-2 border-double border-valide px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] text-valide">
            OBTENU
          </span>
        )}
      </p>
      <p className="text-sm leading-relaxed">
        {cache ? "Succès secret — le greffe n'en dira pas plus." : succes.description}
      </p>
    </li>
  )
}

export interface VitrineSuccesProps {
  /** Ids des succès débloqués (méta-progression) — les ids inconnus sont ignorés. */
  debloques: readonly string[]
}

export function VitrineSucces({ debloques }: VitrineSuccesProps) {
  const acquis = new Set(debloques.filter((id) => INDEX_ACHIEVEMENTS.has(id)))
  return (
    <Carte
      numero="CADRE 3"
      libelle="Tableau des décorations"
      repliable
      pastille={{ texte: `${acquis.size}/${NB_ACHIEVEMENTS}` }}
    >
      <p className="mb-3 text-sm leading-relaxed opacity-75">
        Les décorations sont acquises à vie, toutes entreprises confondues — c'est bien la
        seule chose que l'administration ne reprend jamais.
      </p>
      <div className="flex flex-col gap-4">
        {GROUPES_SUCCES.map((groupe) => (
          <section key={groupe.id} aria-label={groupe.titre}>
            <h4 className="libelle-cerfa mb-2 border-b border-dashed border-trait pb-1 text-sm font-semibold">
              {groupe.titre}
            </h4>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {succesDuGroupe(groupe.id).map((succes) => (
                <LigneSucces key={succes.id} succes={succes} debloque={acquis.has(succes.id)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Carte>
  )
}
