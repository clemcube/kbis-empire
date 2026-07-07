// Volet 5/7 — Plan d'affaires simplifié : trois curseurs (prix de départ ± 20 %, budget
// marketing initial, rémunération du fondateur). Les incidences ARE affichées ici sont les
// alertes du SIMULATEUR (moteur) — l'UI les reprend, elle ne les recalcule pas (R2).

import type { ResultatStatut } from '../../engine/legal/statusSimulator'
import type { ArchetypeDef } from '../../data/archetypes'
import type { ProfilFondateurDef } from './brouillon'
import { Carte } from '../composants/Carte'
import { Curseur } from './Curseur'
import { euros, eurosPrecis } from './formats'
import {
  LIBELLES_STATUTS,
  bornesMarketing,
  bornesPrix,
  bornesRemuneration,
  type BrouillonCreation,
} from './brouillon'

export interface Etape5BusinessPlanProps {
  brouillon: BrouillonCreation
  archetype: ArchetypeDef
  profil: ProfilFondateurDef
  /** Ligne du simulateur correspondant au statut retenu au volet 4. */
  resultatChoisi: ResultatStatut | null
  onModifier(patch: Partial<BrouillonCreation>): void
}

function EncartARE({
  brouillon,
  resultatChoisi,
}: {
  brouillon: BrouillonCreation
  resultatChoisi: ResultatStatut | null
}) {
  if (resultatChoisi === null) return null
  const remuNulle = brouillon.remunerationFondateur === 0
  const alerteMaintien = resultatChoisi.alertes.find((alerte) =>
    alerte.includes('maintien intégral'),
  )
  return (
    <Carte libelle="Allocation de retour à l’emploi — incidence de la rémunération">
      {remuNulle ? (
        resultatChoisi.compatibiliteARE === 'MAINTIEN_INTEGRAL' ? (
          <p className="text-sm leading-relaxed">
            {alerteMaintien ??
              'Zéro rémunération : maintien intégral de l’allocation, d’après le simulateur.'}
          </p>
        ) : (
          <p className="text-sm leading-relaxed">
            Statut {LIBELLES_STATUTS[resultatChoisi.statut]} : le cumul avec l’ARE est{' '}
            <strong>partiel</strong> — même sans rémunération déclarée, France Travail estime
            votre revenu et rabote l’allocation en conséquence. Le moteur applique la règle
            mois par mois, sans état d’âme.
          </p>
        )
      ) : (
        <p className="text-sm leading-relaxed">
          Rémunération déclarée : <strong className="chiffres">{euros(brouillon.remunerationFondateur)}</strong>{' '}
          par mois. France Travail appliquera l’abattement de cumul — chaque euro versé rabote
          l’allocation. La stratégie classique de la première année consiste à rester à 0 € et à
          laisser l’ARE faire le salaire. C’est légal, c’est prévu, c’est même recommandé par le
          simulateur.
        </p>
      )}
    </Carte>
  )
}

export function Etape5BusinessPlan({
  brouillon,
  archetype,
  profil,
  resultatChoisi,
  onModifier,
}: Etape5BusinessPlanProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        Trois décisions, trois curseurs. Tout le reste du plan d’affaires — les tableurs de
        quarante onglets, les projections à cinq ans — attendra que vous ayez survécu au
        premier trimestre.
      </p>

      <Carte libelle="Politique tarifaire">
        <Curseur
          libelle="Prix de vente de départ (HT)"
          bornes={bornesPrix(archetype)}
          valeur={brouillon.prixDepart}
          onChange={(valeur) => onModifier({ prixDepart: valeur })}
          formater={eurosPrecis}
          aide={`Prix de référence du marché : ${eurosPrecis(archetype.prixReference)}. En dessous, du volume ; au-dessus, de la marge — l’élasticité de la clientèle tranchera.`}
        />
      </Carte>

      <Carte libelle="Budget de réclame">
        <Curseur
          libelle="Budget marketing mensuel initial"
          bornes={bornesMarketing(brouillon.caPrevisionnel)}
          valeur={brouillon.budgetMarketing}
          onChange={(valeur) => onModifier({ budgetMarketing: valeur })}
          formater={euros}
          aide="Chaque euro de visibilité se dispute avec la trésorerie. Modifiable tous les mois en cours de partie."
        />
      </Carte>

      <Carte libelle="Rémunération du déclarant">
        <Curseur
          libelle="Rémunération mensuelle initiale (nette)"
          bornes={bornesRemuneration(brouillon.caPrevisionnel)}
          valeur={brouillon.remunerationFondateur}
          onChange={(valeur) => onModifier({ remunerationFondateur: valeur })}
          formater={euros}
          aide="Ce que l’entreprise vous verse chaque mois — le moteur y appliquera les cotisations et impôts du statut retenu."
        />
      </Carte>

      {profil.are && <EncartARE brouillon={brouillon} resultatChoisi={resultatChoisi} />}
    </div>
  )
}
