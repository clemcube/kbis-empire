// Conformité mondiale (acte V) — Pilier 2, CBAM et prix de transfert dans l'onglet Monde :
// les AGRÉGATS du moteur rendus tels quels. Assujettissement Pilier 2 et obligation
// documentaire : fonctions PURES du moteur (assujettiPilier2, documentationPrixTransfertRequise)
// sur le CA consolidé approché du moteur (caAnnuelConsolideApproche) ; seuils, TEI minimum et
// bornes de pleine concurrence lus dans INTL_2026 (R1) ; top-up constaté, cumuls CBAM et
// assiette de redressement par pays lus dans l'ÉTAT (posés par le moteur) ; redressements et
// contrôles racontés par les ALERTES du rapport, reprises telles quelles (R2).

import { COUNTRIES_2026, INTL_2026 } from '../../data/countries2026'
import type { CodePays } from '../../data/countries2026'
import { bornesPleineConcurrence, documentationPrixTransfertRequise } from '../../engine/intl/transferPricing'
import { assujettiPilier2 } from '../../engine/intl/pillar2'
import { caAnnuelConsolideApproche } from '../../engine/sim/acte'
import type { EtatPartie, RapportMensuel } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { FORMAT_EURO_COMPACT, pourcentage } from './formats'

export interface ReglementationMondialeProps {
  etat: EtatPartie
  rapport: RapportMensuel | null
}

/** Libellé PIVOT du flux CBAM du moteur (turnResolver) — dupliqué pour retrouver la ligne du
 *  rapport et l'afficher telle quelle. Documenté dans LIMITES.md. */
const PREFIXE_CBAM = 'Certificats CBAM — '

export function ReglementationMondiale({ etat, rapport }: ReglementationMondialeProps) {
  const caConsolide = caAnnuelConsolideApproche(etat)
  const dansLeChampPilier2 = assujettiPilier2(caConsolide)
  const alertesPilier2 = (rapport?.alertes ?? []).filter((a) => a.includes('ilier 2'))

  const ligneCBAMDuMois = (rapport?.decaissements ?? []).find((l) =>
    l.libelle.startsWith(PREFIXE_CBAM),
  )
  const cbamActif =
    etat.cbamTonnesAnnee !== undefined ||
    etat.cbamCoutRegleAnnee !== undefined ||
    ligneCBAMDuMois !== undefined

  const bornesServices = bornesPleineConcurrence('services')
  const documentationRequise = documentationPrixTransfertRequise(caConsolide)
  const assiettesPT = Object.entries(etat.assiettePrixTransfert ?? {}).filter(
    (entree): entree is [CodePays, number] => (entree[1] ?? 0) > 0,
  )
  const alertesPT = (rapport?.alertes ?? []).filter((a) =>
    a.toLowerCase().includes('prix de transfert'),
  )

  return (
    <Carte numero="CADRE 17" libelle="Conformité mondiale — Pilier 2, CBAM, prix de transfert">
      <div className="flex flex-col gap-4">
        {/* ————— Pilier 2 ————— */}
        <section aria-label="Pilier 2 — imposition minimale mondiale">
          <p className="libelle-cerfa mb-1 text-sm font-semibold">
            Pilier 2 — imposition minimale mondiale
          </p>
          <p className="text-sm">
            {dansLeChampPilier2 ? (
              <>
                <span className="libelle-cerfa border border-tampon px-1 text-xs font-semibold text-tampon">
                  Dans le champ
                </span>{' '}
                — CA consolidé au-delà de{' '}
                <span className="chiffres font-semibold">
                  {FORMAT_EURO_COMPACT.format(INTL_2026.pilier2.seuilCAConsolide)}
                </span>{' '}
                : chaque juridiction sous{' '}
                <span className="chiffres font-semibold">
                  {pourcentage(INTL_2026.pilier2.teiMinimum, 0)}
                </span>{' '}
                de TEI sera rattrapée à la bascule d'année.
              </>
            ) : (
              <>
                <span className="libelle-cerfa border border-valide px-1 text-xs font-semibold text-valide">
                  Hors champ
                </span>{' '}
                — le seuil de CA consolidé (
                <span className="chiffres font-semibold">
                  {FORMAT_EURO_COMPACT.format(INTL_2026.pilier2.seuilCAConsolide)}
                </span>
                ) n'est pas atteint. L'OCDE vous attend au tournant, pas encore au guichet.
              </>
            )}
          </p>
          {etat.topUpPilier2Du !== undefined && (
            <p className="mt-1 border-l-4 border-tampon bg-tampon/10 px-2 py-1 text-sm" data-testid="pilier2-topup">
              Impôt complémentaire constaté :{' '}
              <MontantEuro montant={etat.topUpPilier2Du} className="font-semibold" /> — exigible
              au prochain tour (échéance fiscale).
            </p>
          )}
          {alertesPilier2.map((alerte) => (
            <p key={alerte} className="mt-1 border-l-4 border-surligneur bg-surligneur/15 px-2 py-1 text-xs">
              {alerte}
            </p>
          ))}
        </section>

        {/* ————— CBAM ————— */}
        <section aria-label="CBAM — ajustement carbone aux frontières" className="border-t border-dashed border-trait pt-3">
          <p className="libelle-cerfa mb-1 text-sm font-semibold">
            CBAM — ajustement carbone aux frontières
          </p>
          {cbamActif ? (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-3">
              <div>
                <dt className="libelle-cerfa text-xs opacity-75">Tonnes importées (année)</dt>
                <dd className="chiffres font-semibold" data-testid="cbam-tonnes">
                  {(etat.cbamTonnesAnnee ?? 0).toLocaleString('fr-FR', {
                    maximumFractionDigits: 1,
                  })}{' '}
                  t
                </dd>
              </div>
              <div>
                <dt className="libelle-cerfa text-xs opacity-75">Certificats réglés (année)</dt>
                <dd data-testid="cbam-cout">
                  <MontantEuro montant={etat.cbamCoutRegleAnnee ?? 0} />
                </dd>
              </div>
              <div>
                <dt className="libelle-cerfa text-xs opacity-75">Réglé ce mois-ci</dt>
                <dd>
                  {ligneCBAMDuMois === undefined ? (
                    <span className="opacity-75">—</span>
                  ) : (
                    <MontantEuro montant={ligneCBAMDuMois.montant} />
                  )}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm opacity-75">
              Hors du champ à ce jour : vos imports ne portent pas sur des produits couverts,
              ou le mécanisme n'est pas encore en vigueur. Le carbone attendra son Cerfa.
            </p>
          )}
        </section>

        {/* ————— Prix de transfert ————— */}
        <section aria-label="Prix de transfert — pleine concurrence" className="border-t border-dashed border-trait pt-3">
          <p className="libelle-cerfa mb-1 text-sm font-semibold">
            Prix de transfert — pleine concurrence
          </p>
          <p className="text-sm">
            Fourchette admise pour les prestations de services intragroupe :{' '}
            <span className="chiffres font-semibold">{pourcentage(bornesServices.min, 0)}</span>{' '}
            à <span className="chiffres font-semibold">{pourcentage(bornesServices.max, 0)}</span>{' '}
            du CA de la filiale.{' '}
            {documentationRequise
              ? 'Documentation (fichier principal + fichier local) EXIGIBLE — le vérificateur ne prévient pas.'
              : 'Documentation non exigible à votre taille — la discipline, elle, reste conseillée.'}
          </p>
          {assiettesPT.length === 0 ? (
            <p className="mt-1 text-sm opacity-75">
              Aucun écart accumulé aux bornes de pleine concurrence. Les conventions tiennent —
              pour l'instant.
            </p>
          ) : (
            <ul aria-label="Assiette de redressement par pays" className="mt-1 flex flex-col gap-1 text-sm">
              {assiettesPT.map(([pays, montant]) => (
                <li
                  key={pays}
                  data-testid={`pt-assiette-${pays}`}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 border-l-4 border-surligneur bg-surligneur/15 px-2 py-1"
                >
                  <span>{COUNTRIES_2026[pays].nom} — assiette de redressement cumulée</span>
                  <MontantEuro montant={montant} className="font-semibold" />
                </li>
              ))}
            </ul>
          )}
          {alertesPT.map((alerte) => (
            <p key={alerte} className="mt-1 border-l-4 border-tampon bg-tampon/10 px-2 py-1 text-xs">
              {alerte}
            </p>
          ))}
        </section>
      </div>
    </Carte>
  )
}
