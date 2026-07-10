// Volet 4/7 — Option pour un régime juridique et fiscal : LE moment pédagogique du jeu.
// Les six lignes viennent de simulerStatuts (moteur) ; la meilleure est surlignée au
// Surligneur. L'UI n'applique AUCUN barème : elle met en page ce que le moteur retourne (R2).
// Mobile : cartes empilées ; à partir de md : tableau comparatif (le doublon est masqué en CSS).

import { useId } from 'react'
import type { ResultatStatut, StatutSimule } from '../../engine/legal/statusSimulator'
import type { ArchetypeDef } from '../../data/archetypes'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { Curseur } from './Curseur'
import { euros, pourcent } from './formats'
import {
  LIBELLES_ARE,
  LIBELLES_STATUTS,
  bornesCA,
  bornesCharges,
  type BrouillonCreation,
} from './brouillon'

export interface Etape4StatutProps {
  brouillon: BrouillonCreation
  archetype: ArchetypeDef
  resultats: ResultatStatut[]
  meilleur: StatutSimule
  onModifier(patch: Partial<BrouillonCreation>): void
}

const PARTS_PROPOSEES = [1, 1.5, 2, 2.5, 3, 4] as const

function BadgeRecommande() {
  return (
    <span className="border-2 border-encre bg-surligneur px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-encre">
      Recommandé
    </span>
  )
}

function BadgeIneligible() {
  return (
    <span className="border-2 border-tampon px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-tampon">
      Inéligible
    </span>
  )
}

function BoutonChoisir({
  resultat,
  choisi,
  onChoisir,
}: {
  resultat: ResultatStatut
  choisi: boolean
  onChoisir(statut: StatutSimule): void
}) {
  return (
    <button
      type="button"
      aria-label={`Choisir ${LIBELLES_STATUTS[resultat.statut]}`}
      aria-pressed={choisi}
      disabled={!resultat.eligible}
      onClick={() => onChoisir(resultat.statut)}
      className={`border-2 px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        choisi ? 'border-marianne bg-marianne text-white' : 'border-texte bg-carte text-texte hover:bg-texte/10'
      }`}
    >
      {choisi ? 'Statut retenu' : 'Choisir'}
    </button>
  )
}

function LigneMontant({ libelle, montant }: { libelle: string; montant: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <dt className="opacity-85">{libelle}</dt>
      <dd>
        <MontantEuro montant={montant} />
      </dd>
    </div>
  )
}

export function Etape4Statut({
  brouillon,
  archetype,
  resultats,
  meilleur,
  onModifier,
}: Etape4StatutProps) {
  const idParts = useId()
  const idAcre = useId()

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        Même projet, même chiffre d’affaires, six régimes — et six montants différents dans
        votre poche. Le simulateur compare au centime près ; la case surlignée est celle qui
        vous laisse le plus. Vous restez libre de choisir une autre ligne : c’est votre droit
        le plus strict, et votre argent.
      </p>

      <Carte libelle="Hypothèses du premier exercice">
        <div className="flex flex-col gap-4">
          <Curseur
            libelle="Chiffre d’affaires prévisionnel (an 1, HT)"
            bornes={bornesCA(archetype)}
            valeur={brouillon.caPrevisionnel}
            onChange={(valeur) => onModifier({ caPrevisionnel: valeur })}
            formater={euros}
            aide="Borné à ce qu’un fondateur seul peut produire — l’optimisme aussi a un plafond."
          />
          <Curseur
            libelle="Charges prévisionnelles (an 1)"
            bornes={bornesCharges(archetype)}
            valeur={brouillon.chargesPrevisionnelles}
            onChange={(valeur) => onModifier({ chargesPrevisionnelles: valeur })}
            formater={euros}
            aide="Pré-rempli d’après les charges réelles de l’activité : loyer, coûts fixes, assurances."
          />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <label htmlFor={idParts} className="text-sm font-semibold">
                Parts du foyer fiscal
              </label>
              <select
                id={idParts}
                value={String(brouillon.partsFiscales)}
                onChange={(evenement) =>
                  onModifier({ partsFiscales: Number(evenement.target.value) })
                }
                className="chiffres border-2 border-trait bg-carte px-2 py-1 text-sm"
              >
                {PARTS_PROPOSEES.map((parts) => (
                  <option key={parts} value={parts}>
                    {parts.toLocaleString('fr-FR')}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                id={idAcre}
                type="checkbox"
                checked={brouillon.acre}
                onChange={(evenement) => onModifier({ acre: evenement.target.checked })}
                className="size-4 accent-marianne"
              />
              <label htmlFor={idAcre} className="text-sm font-semibold">
                ACRE (exonération dégressive, 1<sup>re</sup> année)
              </label>
            </div>
          </div>
        </div>
      </Carte>

      {/* Cartes empilées (mobile) */}
      <div className="flex flex-col gap-3 md:hidden">
        {resultats.map((resultat) => {
          const recommande = resultat.statut === meilleur
          const choisi = brouillon.statutSimule === resultat.statut
          return (
            <article
              key={resultat.statut}
              data-testid="carte-statut"
              className={`border-2 p-4 ${
                recommande
                  ? 'border-encre bg-surligneur text-encre'
                  : 'border-trait bg-carte text-texte'
              } ${resultat.eligible ? '' : 'opacity-70'}`}
            >
              <header className="mb-2 flex flex-wrap items-center gap-2">
                <h4 className="font-display text-base font-bold">
                  {LIBELLES_STATUTS[resultat.statut]}
                </h4>
                {recommande && <BadgeRecommande />}
                {!resultat.eligible && <BadgeIneligible />}
              </header>
              <dl className="flex flex-col gap-1">
                <LigneMontant libelle="Cotisations sociales" montant={resultat.cotisationsSociales} />
                <LigneMontant libelle="Impôt sur le revenu" montant={resultat.impotRevenu} />
                <LigneMontant libelle="Impôt sur les sociétés" montant={resultat.impotSocietes} />
                <LigneMontant
                  libelle="Prélèvements sur dividendes"
                  montant={resultat.prelevementsDividendes}
                />
                <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-dashed border-current pt-1">
                  <dt className="font-display text-sm font-bold uppercase">Net en poche</dt>
                  <dd>
                    <MontantEuro montant={resultat.netEnPoche} className="text-lg font-bold" />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <dt className="opacity-85">Taux de prélèvement global</dt>
                  <dd className="chiffres">{pourcent(resultat.tauxPrelevementGlobal)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <dt className="opacity-85">ARE</dt>
                  <dd>{LIBELLES_ARE[resultat.compatibiliteARE]}</dd>
                </div>
              </dl>
              {resultat.motifIneligibilite !== null && (
                <p className="mt-2 text-sm leading-relaxed text-tampon">
                  {resultat.motifIneligibilite}
                </p>
              )}
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-semibold">
                  {resultat.alertes.length} mention(s) au dossier
                </summary>
                <p className="mt-1 leading-relaxed opacity-90">{resultat.noteProtectionSociale}</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed">
                  {resultat.alertes.map((alerte) => (
                    <li key={alerte}>{alerte}</li>
                  ))}
                </ul>
              </details>
              <div className="mt-3">
                <BoutonChoisir
                  resultat={resultat}
                  choisi={choisi}
                  onChoisir={(statut) => onModifier({ statutSimule: statut })}
                />
              </div>
            </article>
          )
        })}
      </div>

      {/* Tableau comparatif (à partir de md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-2 border-trait bg-carte text-sm">
          <caption className="sr-only">
            Comparatif des six statuts simulés pour le premier exercice
          </caption>
          <thead>
            <tr className="border-b-2 border-trait text-left">
              <th scope="col" className="p-2 libelle-cerfa">Statut</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">Cotisations</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">IR</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">IS</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">Prélèv. dividendes</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">Net en poche</th>
              <th scope="col" className="p-2 text-right libelle-cerfa">Taux global</th>
              <th scope="col" className="p-2 libelle-cerfa">ARE</th>
              <th scope="col" className="p-2 libelle-cerfa">
                <span className="sr-only">Décision</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resultats.map((resultat) => {
              const recommande = resultat.statut === meilleur
              const choisi = brouillon.statutSimule === resultat.statut
              return (
                <tr
                  key={resultat.statut}
                  title={resultat.motifIneligibilite ?? undefined}
                  className={`border-b border-dashed border-trait last:border-b-0 ${
                    recommande ? 'bg-surligneur text-encre' : ''
                  } ${resultat.eligible ? '' : 'opacity-60'}`}
                >
                  <th scope="row" className="p-2 text-left font-semibold">
                    <span className="flex flex-wrap items-center gap-2">
                      {LIBELLES_STATUTS[resultat.statut]}
                      {recommande && <BadgeRecommande />}
                      {!resultat.eligible && <BadgeIneligible />}
                    </span>
                  </th>
                  <td className="p-2 text-right"><MontantEuro montant={resultat.cotisationsSociales} /></td>
                  <td className="p-2 text-right"><MontantEuro montant={resultat.impotRevenu} /></td>
                  <td className="p-2 text-right"><MontantEuro montant={resultat.impotSocietes} /></td>
                  <td className="p-2 text-right"><MontantEuro montant={resultat.prelevementsDividendes} /></td>
                  <td className="p-2 text-right font-bold">
                    <MontantEuro montant={resultat.netEnPoche} className="font-bold" />
                  </td>
                  <td className="chiffres p-2 text-right">{pourcent(resultat.tauxPrelevementGlobal)}</td>
                  <td className="p-2">{LIBELLES_ARE[resultat.compatibiliteARE]}</td>
                  <td className="p-2">
                    <BoutonChoisir
                      resultat={resultat}
                      choisi={choisi}
                      onChoisir={(statut) => onModifier({ statutSimule: statut })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {(() => {
          const statutDetaille = brouillon.statutSimule ?? meilleur
          const detail = resultats.find((r) => r.statut === statutDetaille)
          if (detail === undefined) return null
          return (
            <aside className="mt-3 border-2 border-dashed border-trait p-3 text-sm">
              <h4 className="libelle-cerfa mb-1 text-sm font-semibold">
                Mentions portées au dossier — {LIBELLES_STATUTS[detail.statut]}
              </h4>
              <p className="leading-relaxed opacity-90">{detail.noteProtectionSociale}</p>
              {detail.motifIneligibilite !== null && (
                <p className="mt-1 leading-relaxed text-tampon">{detail.motifIneligibilite}</p>
              )}
              <ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed">
                {detail.alertes.map((alerte) => (
                  <li key={alerte}>{alerte}</li>
                ))}
              </ul>
            </aside>
          )
        })()}
      </div>

      {(brouillon.statutSimule === 'MICRO' || brouillon.statutSimule === 'MICRO_VL') && (
        <Carte libelle="Périodicité de la déclaration de chiffre d’affaires (URSSAF)">
          <fieldset>
            <legend className="mb-2 text-sm leading-relaxed">
              En micro-entreprise, le chiffre d’affaires se déclare sur
              autoentrepreneur.urssaf.fr — même à zéro. Choisissez votre rythme :
            </legend>
            <div className="flex flex-col gap-2">
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="periodicite-urssaf"
                  checked={brouillon.periodiciteUrssaf === 'MENSUELLE'}
                  onChange={() => onModifier({ periodiciteUrssaf: 'MENSUELLE' })}
                  className="mt-0.5 size-4 shrink-0 accent-marianne"
                />
                <span>
                  <span className="font-semibold">Mensuelle</span> — douze petits prélèvements
                  qui lissent la trésorerie ; le guichet vous écrit chaque mois.
                </span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="periodicite-urssaf"
                  checked={brouillon.periodiciteUrssaf === 'TRIMESTRIELLE'}
                  onChange={() => onModifier({ periodiciteUrssaf: 'TRIMESTRIELLE' })}
                  className="mt-0.5 size-4 shrink-0 accent-marianne"
                />
                <span>
                  <span className="font-semibold">Trimestrielle</span> — quatre gros
                  prélèvements à provisionner vous-même, mais trois fois moins de paperasse.
                </span>
              </label>
            </div>
            <p className="mt-2 text-sm opacity-75">
              Modifiable une fois par an, en décembre, pour l’année suivante — comme au vrai
              guichet.
            </p>
          </fieldset>
        </Carte>
      )}

      {brouillon.statutSimule === null && (
        <p className="text-sm font-semibold">
          Retenez un statut pour passer au volet suivant — le guichet n’immatricule pas les
          indécis.
        </p>
      )}
    </div>
  )
}
