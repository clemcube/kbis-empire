// Garde-fou de clôture (Guichet réel §5.2) — REALISTE uniquement : au clic FIN DU MOIS,
// s'il reste des déclarations non signées, cette modale liste les manquantes et leurs
// conséquences CHIFFRÉES PAR LE MOTEUR (consequencesSiManquante — l'UI n'assemble aucun
// montant, R2). « Retourner au parapheur » est l'action par défaut ; « Clôturer quand même »
// assume l'oubli. Un tour = un mois : ce garde-fou EST la relance — il n'existe ni en
// DECOUVERTE (auto-signature) ni en CAUCHEMAR (le badge est la seule alerte, c'est le mode).

import { consequencesSiManquante } from '../../engine/sim/guichet'
import type { DeclarationDue, EtatPartie } from '../../engine/sim/state'
import { Bouton } from '../composants/Bouton'

export interface GardeFouClotureProps {
  /** Déclarations encore signables et non signées (hors plis pièges). */
  declarations: DeclarationDue[]
  etat: EtatPartie
  onRetourner: () => void
  onCloturer: () => void
}

export function GardeFouCloture({
  declarations,
  etat,
  onRetourner,
  onCloturer,
}: GardeFouClotureProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onRetourner}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-garde-fou-cloture"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onRetourner()
        }}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-tampon bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 border-b border-dashed border-trait pb-2">
          <p className="libelle-cerfa text-xs opacity-75">
            Avis avant clôture — formulaire de dernier rappel
          </p>
          <h2 id="titre-garde-fou-cloture" className="font-display text-xl font-bold">
            {declarations.length > 1
              ? `${declarations.length} déclarations ne sont pas signées`
              : 'Une déclaration n’est pas signée'}
          </h2>
          <p className="mt-1 text-sm leading-relaxed">
            Rien ne se décaissera ce mois-ci — c'est précisément le piège. À la clôture, chaque
            pli non signé passera <span className="font-semibold">MANQUANT</span>, avec les
            suites ci-dessous.
          </p>
        </header>

        <ul className="flex flex-col gap-3">
          {declarations.map((decl) => (
            <li key={decl.id} className="border-2 border-trait bg-carte p-3">
              <p className="font-display text-sm font-bold leading-snug">{decl.formulaire}</p>
              <p className="text-sm opacity-80">
                {decl.periodeLibelle} — date limite : le {decl.jourLimite} du mois
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm leading-relaxed">
                {consequencesSiManquante(decl, etat).details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Bouton variante="primaire" onClick={onRetourner} autoFocus className="text-sm">
            Retourner au parapheur
          </Bouton>
          <Bouton variante="danger" onClick={onCloturer} className="text-sm">
            Clôturer quand même
          </Bouton>
        </div>
        <p className="mt-2 text-center text-sm opacity-70">
          Toujours déclarer, même sans trésorerie : déclarer sans payer se rattrape — ne pas
          déclarer coûte toujours plus cher.
        </p>
      </div>
    </div>
  )
}
