// Volet 3/7 — Étude de marché sommaire : segments et concurrents RÉELS de l'archétype
// (données de src/data/archetypes.ts), purement informatif. L'encart trésorerie traduit les
// délais de paiement B2B en français courant : le BFR, expliqué avant d'être subi.

import type { ArchetypeDef } from '../../data/archetypes'
import { Carte } from '../composants/Carte'
import { EtoilesReputation } from '../composants/EtoilesReputation'
import { LIBELLES_CONCURRENTS } from './brouillon'
import { euros, eurosPrecis, nombre, pourcent } from './formats'

export interface Etape3MarcheProps {
  archetype: ArchetypeDef
}

// Seuils de DESIGN pour qualifier la probabilité de retard de paiement en langage courant.
function qualifierRetards(proba: number): string {
  if (proba >= 0.25) return 'retards fréquents'
  if (proba >= 0.1) return 'retards courants'
  return 'retards rares'
}

export function Etape3Marche({ archetype }: Etape3MarcheProps) {
  const totalUnites = archetype.segments.reduce((somme, s) => somme + s.tailleUnitesMois, 0)
  const unitesB2B = archetype.segments
    .filter((s) => s.b2b)
    .reduce((somme, s) => somme + s.tailleUnitesMois, 0)
  const partB2B = totalUnites > 0 ? unitesB2B / totalUnites : 0
  const delaiMax = Math.max(...archetype.segments.map((s) => s.delaiPaiementJours))

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        L’administration n’exige pas d’étude de marché. Elle vous en offre une quand même —
        c’est dire si la suite l’inquiète.
      </p>

      <Carte libelle="Segments de clientèle observés">
        <ul className="divide-y divide-dashed divide-trait">
          {archetype.segments.map((segment) => (
            <li key={segment.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-bold">{segment.nom}</span>
                {segment.b2b ? (
                  <span className="bg-marianne px-1.5 py-0.5 text-xs font-bold uppercase text-white">
                    B2B
                  </span>
                ) : (
                  <span className="border border-trait px-1.5 py-0.5 text-xs font-bold uppercase">
                    B2C
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span>
                  <span className="libelle-cerfa font-semibold">Demande : </span>
                  <span className="chiffres">{nombre(segment.tailleUnitesMois)}</span> unités / mois
                  (tous acteurs confondus)
                </span>
                <span>
                  <span className="libelle-cerfa font-semibold">Paiement : </span>
                  {segment.delaiPaiementJours === 0
                    ? 'comptant, à la remise'
                    : `à ${segment.delaiPaiementJours} jours — ${qualifierRetards(segment.probaRetardPaiement)}`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Carte>

      <Carte libelle="Concurrence déjà en place">
        <ul className="divide-y divide-dashed divide-trait">
          {archetype.concurrents.map((concurrent) => (
            <li key={concurrent.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold">{concurrent.nom}</span>
                <span className="border border-trait px-1.5 py-0.5 text-xs font-bold uppercase">
                  {LIBELLES_CONCURRENTS[concurrent.type]}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span>
                  <span className="libelle-cerfa font-semibold">Prix : </span>
                  <span className="chiffres">{eurosPrecis(concurrent.prix)}</span>
                  <span className="opacity-75">
                    {' '}
                    (référence marché : {eurosPrecis(archetype.prixReference)})
                  </span>
                </span>
                <EtoilesReputation valeur={concurrent.reputation} className="text-sm" />
                <span>
                  <span className="libelle-cerfa font-semibold">Publicité : </span>
                  <span className="chiffres">{euros(concurrent.marketingMensuel)}</span> / mois
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Carte>

      <Carte libelle="Ce que ça implique pour votre trésorerie">
        {partB2B > 0 ? (
          <p className="text-sm leading-relaxed">
            Environ <strong className="chiffres">{pourcent(partB2B)}</strong> de la demande vient
            de clients professionnels, payés jusqu’à{' '}
            <strong className="chiffres">{delaiMax} jours</strong> après la facture. Vous
            livrerez en janvier, vous serez payé en mars — et entre les deux, le loyer, les
            cotisations et les fournisseurs n’attendront pas. Ce décalage porte un nom : le{' '}
            <strong>besoin en fonds de roulement</strong>. Il ne se supprime pas, il se finance
            — apport, prêt d’honneur ou prêt bancaire, rendez-vous au volet 6.
          </p>
        ) : (
          <p className="text-sm leading-relaxed">
            Clientèle au comptant : la caisse encaisse le soir même. Votre trésorerie respire —
            il vous reste à survivre à tout le reste.
          </p>
        )}
      </Carte>
    </div>
  )
}
