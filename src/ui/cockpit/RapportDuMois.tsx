// Rapport du mois — le relevé de clôture rendu par le moteur (dernierRapport) : flux
// encaissés/décaissés ligne à ligne, alertes au rouge tampon, échéances impayées et
// encart pédagogique « Le saviez-vous ? » au surligneur. Zéro calcul : tout vient du rapport.

import type { RapportMensuel } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { libelleMoisJeu } from './formats'

export interface RapportDuMoisProps {
  rapport: RapportMensuel | null
}

function TableauFlux({ titre, lignes, total, signe }: {
  titre: string
  lignes: { libelle: string; montant: number }[]
  total: number
  signe: 1 | -1
}) {
  return (
    <div>
      <h4 className="libelle-cerfa mb-1 text-sm font-semibold">{titre}</h4>
      {lignes.length === 0 ? (
        <p className="text-sm opacity-70">Néant. Le registre en prend acte.</p>
      ) : (
        <ul className="divide-y divide-dashed divide-trait text-sm">
          {lignes.map((ligne, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 py-1">
              <span>{ligne.libelle}</span>
              <MontantEuro montant={signe * ligne.montant} signe />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 flex items-baseline justify-between gap-3 border-t-2 border-texte pt-1 text-sm font-semibold">
        <span className="libelle-cerfa">Total</span>
        <MontantEuro montant={signe * total} signe />
      </p>
    </div>
  )
}

export function RapportDuMois({ rapport }: RapportDuMoisProps) {
  if (rapport === null) {
    return (
      <Carte
        numero="CADRE 2"
        libelle="Rapport mensuel de gestion"
        repliable
        ancreTutoriel="cockpit/rapport"
      >
        <p className="text-sm opacity-75">
          Premier mois d'exercice en cours — le rapport tombera à la clôture, comme tout
          le reste.
        </p>
      </Carte>
    )
  }

  const nbAlertes = rapport.alertes.length + rapport.echeancesImpayees.length

  return (
    <Carte
      numero="CADRE 2"
      libelle={`Rapport mensuel de gestion — ${libelleMoisJeu(rapport.moisCalendaire, rapport.annee, rapport.mois)}`}
      repliable
      ancreTutoriel="cockpit/rapport"
      pastille={
        nbAlertes > 0
          ? { texte: `${nbAlertes} alerte${nbAlertes > 1 ? 's' : ''}`, alerte: true }
          : null
      }
    >
      {rapport.alertes.length > 0 && (
        <ul className="mb-3 flex flex-col gap-1" aria-label="Alertes du mois">
          {rapport.alertes.map((alerte, i) => (
            <li key={i} className="bg-tampon px-2 py-1 text-sm font-semibold text-white">
              ⚠ {alerte}
            </li>
          ))}
        </ul>
      )}

      {rapport.echeancesImpayees.length > 0 && (
        <div className="mb-3 border-2 border-tampon p-2">
          <h4 className="libelle-cerfa mb-1 text-sm font-semibold text-tampon">
            Échéances restées impayées
          </h4>
          <ul className="text-sm">
            {rapport.echeancesImpayees.map((libelle, i) => (
              <li key={i} className="flex items-baseline gap-2 py-0.5">
                <span className="libelle-cerfa shrink-0 bg-tampon px-1.5 font-semibold text-white">
                  Impayé
                </span>
                <span>{libelle}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TableauFlux
          titre="Encaissements"
          lignes={rapport.encaissements}
          total={rapport.totalEncaissements}
          signe={1}
        />
        <TableauFlux
          titre="Décaissements"
          lignes={rapport.decaissements}
          total={rapport.totalDecaissements}
          signe={-1}
        />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-dashed border-trait pt-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Trésorerie début</dt>
          <dd>
            <MontantEuro montant={rapport.tresoDebut} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Trésorerie fin</dt>
          <dd>
            <MontantEuro montant={rapport.tresoFin} />
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Ventes du mois</dt>
          <dd className="chiffres">{rapport.ventesUnites.toLocaleString('fr-FR')} unités</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Part de marché</dt>
          <dd className="chiffres">
            {(rapport.partMarche * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %
          </dd>
        </div>
      </dl>

      {rapport.evenements.length > 0 && (
        <p className="mt-3 text-sm opacity-90">
          <span className="libelle-cerfa font-semibold">Courriers reçus ce mois : </span>
          {rapport.evenements.map((e) => e.titre).join(' · ')}
        </p>
      )}

      {rapport.leSaviezVous !== null && (
        <aside className="mt-3 border-2 border-encre bg-surligneur p-3 text-encre">
          <h4 className="libelle-cerfa mb-1 text-sm font-bold">Le saviez-vous ?</h4>
          <p className="text-sm leading-relaxed">{rapport.leSaviezVous}</p>
        </aside>
      )}
    </Carte>
  )
}
