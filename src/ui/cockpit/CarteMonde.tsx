// Carte du monde des implantations (acte V) — parti pris DA : la mappemonde du guichet est
// un CLASSEUR DE FICHES-PAYS stylées Cerfa (grille de vignettes ; en mobile, la grille EST
// la liste — pas de SVG cartographique à déchiffrer sur 360 px). Chaque vignette rend des
// DONNÉES du moteur et des fichiers de vérité : cours du mois porté par l'état (fork a5-fx),
// TEI local et retenue à la source conventionnelle lus dans COUNTRIES_2026 (exactement les
// taux que le turnResolver applique), badges embargo / choc de change via les fonctions
// PURES du moteur (embargoActif, facteurChocChange). Les flux intragroupe (fees, dividendes)
// et la dernière retenue à la source reprennent les LIGNES DU DERNIER RAPPORT telles
// quelles — l'UI ne recalcule aucun flux (R1/R2).

import { COUNTRIES_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'
import { embargoActif, facteurChocChange } from '../../engine/events/eventEngine'
import { coursDepart, depuisEuros, devisePays, versEuros } from '../../engine/intl/fx'
import { tauxRetenueSource } from '../../engine/intl/withholding'
import type { EtatPartie, FilialeEtat, RapportMensuel } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { pourcentage } from './formats'

export interface CarteMondeProps {
  etat: EtatPartie
  rapport: RapportMensuel | null
}

/** Convention du projet (state.ts) : une filiale sans champ `pays` est française. */
const PAYS_DOMESTIQUE: CodePays = 'FR'

/** Libellés PIVOTS du moteur (turnResolver) — dupliqués pour RETROUVER les lignes du rapport
 *  et les afficher telles quelles (aucun montant recalculé). Documenté dans LIMITES.md. */
const PREFIXE_FEES = 'Management fees — '
const PREFIXE_DIVIDENDE = 'Dividende remonté — '
const PREFIXE_RETENUE = 'Retenue à la source — '
const SUFFIXE_DIVIDENDE_NET = ' (net de retenue à la source)'

/**
 * Contre-valeur d'affichage d'un flux stocké en EUR de référence, au cours du mois porté par
 * l'état — MIROIR du facteur de conversion du turnResolver, composé exclusivement de
 * fonctions PURES du moteur (fx.ts : même convention de cotation que le golden T21 ;
 * eventEngine : choc de change événementiel). Duplication d'affichage documentée (LIMITES.md).
 */
function facteurConversionAffichage(etat: EtatPartie, pays: CodePays): number {
  if (pays === PAYS_DOMESTIQUE) return 1
  const devise = devisePays(pays)
  const choc = facteurChocChange(etat, pays)
  if (devise === 'EUR') return choc
  const cours = etat.coursDevises?.[devise] ?? coursDepart(devise)
  return versEuros(depuisEuros(1, coursDepart(devise)), cours) * choc
}

interface FluxIntragroupe {
  type: 'Management fees' | 'Dividende'
  nomFiliale: string
  montant: number
}

/** Flux intragroupe du dernier rapport (fees et dividendes encaissés par la mère) — lignes
 *  du moteur reprises telles quelles, identifiées par leurs libellés pivots. */
function fluxIntragroupeDuRapport(rapport: RapportMensuel | null): FluxIntragroupe[] {
  return (rapport?.encaissements ?? []).flatMap((ligne): FluxIntragroupe[] => {
    if (ligne.libelle.startsWith(PREFIXE_FEES)) {
      return [
        {
          type: 'Management fees',
          nomFiliale: ligne.libelle.slice(PREFIXE_FEES.length),
          montant: ligne.montant,
        },
      ]
    }
    if (ligne.libelle.startsWith(PREFIXE_DIVIDENDE)) {
      const nom = ligne.libelle.slice(PREFIXE_DIVIDENDE.length)
      return [
        {
          type: 'Dividende',
          nomFiliale: nom.endsWith(SUFFIXE_DIVIDENDE_NET)
            ? nom.slice(0, -SUFFIXE_DIVIDENDE_NET.length)
            : nom,
          montant: ligne.montant,
        },
      ]
    }
    return []
  })
}

function VignettePays({
  pays,
  filiales,
  etat,
  rapport,
  siege,
}: {
  pays: CodePays
  filiales: FilialeEtat[]
  etat: EtatPartie
  rapport: RapportMensuel | null
  siege: boolean
}) {
  const params = COUNTRIES_2026[pays]
  const embargo = embargoActif(etat, pays)
  const choc = facteurChocChange(etat, pays)
  const conversion = facteurConversionAffichage(etat, pays)
  const caDuMois = filiales.reduce((somme, filiale) => somme + filiale.ca, 0) * conversion
  // Taux d'IS local effectivement appliqué par le moteur à une filiale du pays (turnResolver :
  // taux réduit quand le pays en offre un — c'est le TEI que le Pilier 2 vient rattraper).
  const teiLocal = params.is.reduit ?? params.is.standard
  const retenueDividendes = tauxRetenueSource(pays, 'DIVIDENDES')
  const coursDuMois =
    params.devise === 'EUR' ? null : (etat.coursDevises?.[params.devise] ?? coursDepart(params.devise))
  const alerteRetenue = (rapport?.alertes ?? []).find((alerte) =>
    alerte.startsWith(`${PREFIXE_RETENUE}${params.nom}`),
  )

  return (
    <li
      data-testid={`vignette-pays-${pays}`}
      className="flex flex-col gap-2 border-2 border-trait bg-fond p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          aria-hidden="true"
          className="chiffres border-2 border-texte px-1.5 py-0.5 text-xs font-bold"
        >
          {pays}
        </span>
        <span className="font-display text-base font-bold">{params.nom}</span>
        {siege && (
          <span className="libelle-cerfa border border-marianne px-1 text-xs font-semibold text-marianne">
            Siège social
          </span>
        )}
        {embargo && (
          <span className="libelle-cerfa border-2 border-double border-tampon px-1.5 text-xs font-bold uppercase tracking-wider text-tampon">
            Embargo
          </span>
        )}
        {choc !== 1 && (
          <span className="libelle-cerfa border border-texte bg-surligneur px-1.5 text-xs font-semibold text-encre">
            Choc de change ×{choc.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
          </span>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">TEI local (taux appliqué)</dt>
          <dd className="chiffres font-semibold">{pourcentage(teiLocal)}</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Retenue à la source (dividendes)</dt>
          <dd className="chiffres font-semibold">{pourcentage(retenueDividendes)}</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Devise / cours du mois</dt>
          <dd className="chiffres">
            {coursDuMois === null
              ? params.devise
              : `1 € = ${coursDuMois.toLocaleString('fr-FR', { maximumFractionDigits: 4 })} ${params.devise}`}
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">CA mensuel (contre-valeur du mois)</dt>
          <dd>
            {embargo ? (
              <span className="font-semibold text-tampon">Flux suspendus</span>
            ) : (
              <MontantEuro montant={caDuMois} />
            )}
          </dd>
        </div>
      </dl>

      {siege && (
        <p className="text-sm opacity-85">
          {etat.entreprise.nom} — tête de groupe. C'est ici que tout se déclare.
        </p>
      )}

      {filiales.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-dashed border-trait pt-2 text-sm" aria-label={`Filiales — ${params.nom}`}>
          {filiales.map((filiale) => (
            <li key={filiale.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 truncate">
                {filiale.nom}{' '}
                <span className="libelle-cerfa opacity-75">
                  ({pourcentage(filiale.detentionPct, 0)})
                </span>
              </span>
              <span className="shrink-0">
                {embargo ? (
                  <span className="text-xs font-semibold text-tampon">gelé</span>
                ) : (
                  <MontantEuro montant={filiale.ca * conversion} />
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {alerteRetenue !== undefined && (
        <p className="border-l-4 border-surligneur bg-surligneur/15 px-2 py-1 text-xs">
          {alerteRetenue}
        </p>
      )}
    </li>
  )
}

export function CarteMonde({ etat, rapport }: CarteMondeProps) {
  const filiales = etat.groupe?.filiales ?? []
  const parPays = new Map<CodePays, FilialeEtat[]>()
  for (const filiale of filiales) {
    const pays = filiale.pays ?? PAYS_DOMESTIQUE
    parPays.set(pays, [...(parPays.get(pays) ?? []), filiale])
  }
  // Ordre canonique des pays (clés de COUNTRIES_2026, FR en tête) — itération déterministe.
  const paysPresents = (Object.keys(COUNTRIES_2026) as CodePays[]).filter(
    (pays) => pays === PAYS_DOMESTIQUE || parPays.has(pays),
  )
  const flux = fluxIntragroupeDuRapport(rapport)

  return (
    <Carte numero="CADRE 15" libelle="Carte du monde — implantations du groupe">
      <ul
        aria-label="Implantations par pays"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {paysPresents.map((pays) => (
          <VignettePays
            key={pays}
            pays={pays}
            filiales={parPays.get(pays) ?? []}
            etat={etat}
            rapport={rapport}
            siege={pays === PAYS_DOMESTIQUE}
          />
        ))}
      </ul>

      <div className="mt-3 border-t border-dashed border-trait pt-3">
        <p className="libelle-cerfa mb-1 text-sm font-semibold">Flux intragroupe du mois</p>
        {flux.length === 0 ? (
          <p className="text-sm opacity-75">
            Aucun flux intragroupe encaissé ce mois-ci. Les capitaux aussi ont le droit de se
            reposer — le fisc, jamais.
          </p>
        ) : (
          <ul aria-label="Flux intragroupe du mois" className="flex flex-col gap-1 text-sm">
            {flux.map((ligne) => (
              <li
                key={`${ligne.type}-${ligne.nomFiliale}`}
                className="flex flex-wrap items-baseline gap-x-2"
              >
                <span className="min-w-0">{ligne.nomFiliale}</span>
                <span aria-hidden="true" className="chiffres shrink-0">
                  ⟶
                </span>
                <span className="libelle-cerfa shrink-0 opacity-75">Holding</span>
                <span className="shrink-0">
                  <MontantEuro montant={ligne.montant} />{' '}
                  <span className="libelle-cerfa text-xs opacity-75">({ligne.type})</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Carte>
  )
}
