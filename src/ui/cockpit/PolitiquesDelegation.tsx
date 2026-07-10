// Politiques de délégation (acte III) — à 50+ ETP, on ne micro-gère plus : on fixe des
// POLITIQUES (pricing, cible d'effectif, marketing, dividendes) que les directeurs exécutent.
// L'UI compose l'objet Politiques et le couche au parapheur du cockpit ; toute l'exécution
// (convergence de prix, cadence d'embauche, plafonds) vient du moteur (règles R1/R2).
// Bornes de curseur : DESIGN d'affichage, alignées sur les clamps du moteur (policies.ts).

import type { Politiques } from '../../engine/org/policies'
import { Carte } from '../composants/Carte'
import { Curseur } from '../creation/Curseur'
import { pourcentage } from './formats'

export interface PolitiquesDelegationProps {
  politiques: Politiques
  delegationActive: boolean
  onChanger: (politiques: Politiques, delegationActive: boolean) => void
}

/** Bornes d'affichage du curseur marketing (DESIGN UI) — le plafond suit le clamp moteur
 *  de policies.ts (20 % du CA, garde-fou anti-ruine) : au-delà, la politique serait rognée. */
const BORNES_MARKETING = { min: 0, max: 0.2, pas: 0.005, defaut: 0.05 }
/** Bornes d'affichage de la cible d'effectif (DESIGN UI) — simple garde de saisie. */
const CIBLE_ETP_MAX = 999

const LIBELLES_PRICING: Record<Politiques['pricing'], { titre: string; detail: string }> = {
  AGRESSIF: { titre: 'Agressif', detail: 'sous le prix de référence — on prend la place' },
  MARCHE: { titre: 'Marché', detail: 'au prix de référence — on ne fait pas de vagues' },
  PREMIUM: { titre: 'Premium', detail: 'au-dessus de la référence — la marge avant le volume' },
}

const LIBELLES_DIVIDENDES: Record<Politiques['distributionDividendes'], { titre: string; detail: string }> = {
  AUCUNE: { titre: 'Aucune distribution', detail: 'tout reste au bilan — les actionnaires patienteront' },
  MODEREE: { titre: 'Distribution modérée', detail: 'une part du résultat sort — les actionnaires sourient' },
}

export function PolitiquesDelegation({
  politiques,
  delegationActive,
  onChanger,
}: PolitiquesDelegationProps) {
  const changer = (surcharge: Partial<Politiques>): void => {
    onChanger({ ...politiques, ...surcharge }, delegationActive)
  }

  const ajusterCible = (sens: 1 | -1): void => {
    const cible = Math.min(CIBLE_ETP_MAX, Math.max(0, Math.round(politiques.recrutementCibleETP) + sens))
    changer({ recrutementCibleETP: cible })
  }

  return (
    <Carte
      numero="CADRE 7"
      libelle="Politiques de délégation"
      repliable
      pastille={delegationActive ? { texte: 'Déléguée' } : null}
    >
      <p className="mb-3 border-l-4 border-surligneur bg-surligneur/20 px-3 py-2 text-sm font-semibold">
        Chaque décision manuelle par-dessus une politique fatigue le dirigeant.
      </p>

      <label className="mb-4 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={delegationActive}
          onChange={(e) => onChanger(politiques, e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#000091]"
        />
        <span>
          <span className="font-semibold">Déléguer l'exécution aux directeurs</span> — les
          politiques ci-dessous s'appliquent chaque mois, à la hauteur des compétences en poste.
          Un poste vacant exécute lentement, et salement.
        </span>
      </label>

      <fieldset className="mb-4 border-t border-dashed border-trait pt-3">
        <legend className="libelle-cerfa float-left mb-1 text-sm font-semibold">
          Politique de prix
        </legend>
        <div className="clear-left flex flex-col gap-2">
          {(Object.keys(LIBELLES_PRICING) as Politiques['pricing'][]).map((option) => (
            <label key={option} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="politique-pricing"
                value={option}
                checked={politiques.pricing === option}
                onChange={() => changer({ pricing: option })}
                className="mt-0.5 h-4 w-4 accent-[#000091]"
              />
              <span>
                <span className="font-semibold">{LIBELLES_PRICING[option].titre}</span> —{' '}
                {LIBELLES_PRICING[option].detail}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mb-4 border-t border-dashed border-trait pt-3">
        <legend className="libelle-cerfa float-left mb-1 text-sm font-semibold">
          Cible d'effectif (ETP)
        </legend>
        <div className="clear-left flex items-stretch gap-2">
          <button
            type="button"
            onClick={() => ajusterCible(-1)}
            aria-label="Réduire la cible d'effectif"
            className="chiffres shrink-0 border-2 border-texte bg-carte px-3 py-1.5 text-sm font-bold hover:bg-texte/10"
          >
            −
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={CIBLE_ETP_MAX}
            step={1}
            value={String(Math.round(politiques.recrutementCibleETP))}
            onChange={(e) => {
              const valeur = Number(e.target.value)
              if (Number.isFinite(valeur)) {
                changer({ recrutementCibleETP: Math.min(CIBLE_ETP_MAX, Math.max(0, Math.round(valeur))) })
              }
            }}
            aria-label="Cible d'effectif en équivalents temps plein"
            className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() => ajusterCible(1)}
            aria-label="Augmenter la cible d'effectif"
            className="chiffres shrink-0 border-2 border-texte bg-carte px-3 py-1.5 text-sm font-bold hover:bg-texte/10"
          >
            +
          </button>
        </div>
        <p className="mt-1 text-sm opacity-75">
          Les recrutements ne partent que si la trésorerie tient la route — vos directeurs sont
          ambitieux, pas suicidaires.
        </p>
      </fieldset>

      <div className="mb-4 border-t border-dashed border-trait pt-3">
        <Curseur
          libelle="Budget marketing (part du CA mensuel)"
          bornes={BORNES_MARKETING}
          valeur={Math.min(BORNES_MARKETING.max, Math.max(BORNES_MARKETING.min, politiques.marketingPctCA))}
          onChange={(valeur) => changer({ marketingPctCA: valeur })}
          formater={(valeur) => pourcentage(valeur)}
          aide="Le budget suit le chiffre d'affaires ; l'efficacité suit la compétence du directeur commercial."
        />
      </div>

      <fieldset className="border-t border-dashed border-trait pt-3">
        <legend className="libelle-cerfa float-left mb-1 text-sm font-semibold">
          Politique de dividendes
        </legend>
        <div className="clear-left flex flex-col gap-2">
          {(Object.keys(LIBELLES_DIVIDENDES) as Politiques['distributionDividendes'][]).map(
            (option) => (
              <label key={option} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="politique-dividendes"
                  value={option}
                  checked={politiques.distributionDividendes === option}
                  onChange={() => changer({ distributionDividendes: option })}
                  className="mt-0.5 h-4 w-4 accent-[#000091]"
                />
                <span>
                  <span className="font-semibold">{LIBELLES_DIVIDENDES[option].titre}</span> —{' '}
                  {LIBELLES_DIVIDENDES[option].detail}
                </span>
              </label>
            ),
          )}
        </div>
      </fieldset>

      <p className="mt-3 text-sm opacity-70">
        Les politiques sont consignées à la clôture du mois et restent en vigueur jusqu'à
        nouvel ordre — comme toute circulaire interne qui se respecte.
      </p>
    </Carte>
  )
}
