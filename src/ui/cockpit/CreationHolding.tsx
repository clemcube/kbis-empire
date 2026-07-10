// Constitution de la holding (acte III → IV) — le point d'entrée du groupe, affiché dans
// l'onglet Direction tant qu'aucun groupe n'existe. Le bouton couche la décision creerHolding
// au parapheur : la valorisation d'apport, la plus-value en report (art. 150-0 B ter) et les
// frais d'immatriculation sont calculés par le moteur à la clôture — l'UI ne chiffre rien (R1/R2).

import { Carte } from '../composants/Carte'

export interface CreationHoldingProps {
  /** La décision creerHolding est déjà couchée au parapheur (en attente de clôture). */
  enAttente: boolean
  onCreer: () => void
  onAnnuler: () => void
}

export function CreationHolding({ enAttente, onCreer, onAnnuler }: CreationHoldingProps) {
  return (
    <Carte numero="CADRE 10" libelle="Constitution d'une société holding">
      <p className="mb-3 text-sm leading-relaxed">
        Apporter les titres de votre société à une holding que vous contrôlez place la
        plus-value d'apport en report d'imposition (art. 150-0 B ter du CGI) et ouvre l'accès
        aux régimes de groupe : management fees, remontées de dividendes, intégration fiscale,
        acquisitions. En clair : une entreprise qui possède votre entreprise. L'administration
        adore, à condition que tout soit déclaré.
      </p>

      {enAttente ? (
        <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
          <p>
            <span className="libelle-cerfa font-semibold">Au parapheur :</span> constitution de
            la holding par apport-cession — immatriculation et valorisation d'apport actées à
            la clôture du mois.
          </p>
          <button
            type="button"
            onClick={onAnnuler}
            className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
          >
            Annuler la constitution
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onCreer}
          className="self-start border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
        >
          Créer la holding
        </button>
      )}
      <p className="mt-3 text-xs opacity-70">
        La valorisation des titres apportés et les frais d'immatriculation seront établis par
        le greffe à la clôture du mois. Le groupe naît en acte IV — prévoyez un organigramme
        plus grand.
      </p>
    </Carte>
  )
}
