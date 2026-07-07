// Volet 6/7 — Plan de financement : apport (borné par le profil), ARCE ou maintien de l'ARE
// (calcul arce() du moteur), et UN prêt à la création (le moteur n'instruit qu'un dossier
// initial) : prêt d'honneur borné par LEGAL_FR_2026.aidesCreateur.pretHonneur, ou prêt
// bancaire soumis à evaluerDemandePret AVANT la création. Mensualités : moteur (loans.ts).

import { useId } from 'react'
import { LEGAL_FR_2026 } from '../../data/legalFR2026'
import { creerPret } from '../../engine/finance/loans'
import type { ResultatStatut } from '../../engine/legal/statusSimulator'
import type { ArchetypeDef } from '../../data/archetypes'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { Curseur } from './Curseur'
import { euros, pourcent } from './formats'
import {
  bornesApport,
  bornesDureePret,
  bornesPretBancaire,
  bornesPretHonneur,
  reliquatAREEstime,
  type BrouillonCreation,
  type ChoixFinancement,
  type FluxDossier,
  type ProfilFondateurDef,
} from './brouillon'

export interface Etape6FinancementProps {
  brouillon: BrouillonCreation
  archetype: ArchetypeDef
  profil: ProfilFondateurDef
  flux: FluxDossier | null
  /** Ligne du simulateur du statut retenu — source des alertes ARCE/ARE affichées ici. */
  resultatChoisi: ResultatStatut | null
  onModifier(patch: Partial<BrouillonCreation>): void
}

function choisirFinancement(
  choix: ChoixFinancement,
  onModifier: Etape6FinancementProps['onModifier'],
): void {
  if (choix === 'AUCUN') {
    onModifier({ financement: 'AUCUN' })
    return
  }
  const montant = choix === 'HONNEUR' ? bornesPretHonneur() : bornesPretBancaire()
  const duree = bornesDureePret(choix)
  onModifier({ financement: choix, pretMontant: montant.defaut, pretDureeMois: duree.defaut })
}

export function Etape6Financement({
  brouillon,
  archetype,
  profil,
  flux,
  resultatChoisi,
  onModifier,
}: Etape6FinancementProps) {
  const idRadioBase = useId()
  const { pretHonneur, pretBancaire, arce: arceLegale } = LEGAL_FR_2026.aidesCreateur
  const alerteArceMoteur = resultatChoisi?.alertes.find((alerte) => alerte.includes('ARCE'))

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed">
        L’argent du départ vient de trois guichets : le vôtre, celui des réseaux d’accompagnement
        et celui de la banque. Aucun des trois n’aime les surprises.
      </p>

      <Carte libelle="Apport personnel">
        <Curseur
          libelle="Apport versé au capital de départ"
          bornes={bornesApport(archetype, profil)}
          valeur={brouillon.apport}
          onChange={(valeur) => onModifier({ apport: valeur })}
          formater={euros}
          aide={`Bornes fixées par votre situation de départ (${profil.titre}).`}
        />
      </Carte>

      {profil.are && (
        <Carte libelle="ARCE ou maintien de l’ARE — il faut choisir">
          {alerteArceMoteur !== undefined && (
            <p className="mb-3 border-l-4 border-surligneur pl-3 text-sm leading-relaxed">
              {alerteArceMoteur}
            </p>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Stratégie d’utilisation de vos droits ARE</legend>
            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input
                type="radio"
                name={`${idRadioBase}-are`}
                checked={!brouillon.arceChoisie}
                onChange={() => onModifier({ arceChoisie: false })}
                className="mt-1 size-4 accent-marianne"
              />
              <span>
                <strong>Maintien mensuel de l’ARE</strong> — l’allocation continue de tomber
                chaque mois tant que la rémunération déclarée le permet. Le filet de sécurité,
                version administration.
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input
                type="radio"
                name={`${idRadioBase}-are`}
                checked={brouillon.arceChoisie}
                onChange={() => onModifier({ arceChoisie: true })}
                className="mt-1 size-4 accent-marianne"
              />
              <span>
                <strong>ARCE</strong> — {pourcent(arceLegale.tauxDuReliquat)} du reliquat de vos
                droits, capitalisé en {arceLegale.nombreVersements} versements. Le capital tout
                de suite, le filet jamais.
              </span>
            </label>
          </fieldset>
          <dl className="mt-3 flex flex-col gap-1 border-t border-dashed border-trait pt-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="opacity-85">
                Reliquat estimé (allocation × {brouillon.areMoisDroits} mois × 30 jours)
              </dt>
              <dd>
                <MontantEuro montant={reliquatAREEstime(brouillon)} />
              </dd>
            </div>
            {flux?.capitalArce != null ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="opacity-85">Capital ARCE (calcul du moteur)</dt>
                  <dd>
                    <MontantEuro montant={flux.capitalArce.total} className="font-bold" />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="opacity-85">Dont 1er versement, crédité au dépôt du dossier</dt>
                  <dd>
                    <MontantEuro montant={flux.capitalArce.versements[0]} />
                  </dd>
                </div>
                <p className="text-xs leading-relaxed opacity-75">
                  Le 2<sup>e</sup> versement ({euros(flux.capitalArce.versements[1])}) intervient
                  à mi-parcours dans la vraie vie — cette version du jeu ne le verse pas encore.
                  Le Trésor vous prie d’accepter ses excuses les plus budgétaires.
                </p>
              </>
            ) : (
              <p className="text-xs leading-relaxed opacity-75">
                En maintien, ce reliquat vous sera versé mois par mois par le moteur, tant que
                les conditions de cumul sont réunies.
              </p>
            )}
          </dl>
        </Carte>
      )}

      <Carte libelle="Emprunt à la création — un seul dossier instruit">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Choix de l’emprunt initial</legend>
          <label className="flex items-start gap-2 text-sm leading-relaxed">
            <input
              type="radio"
              name={`${idRadioBase}-pret`}
              checked={brouillon.financement === 'AUCUN'}
              onChange={() => choisirFinancement('AUCUN', onModifier)}
              className="mt-1 size-4 accent-marianne"
            />
            <span>
              <strong>Aucun prêt</strong> — l’autofinancement, ou l’art de trembler avec ses
              propres deniers.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm leading-relaxed">
            <input
              type="radio"
              name={`${idRadioBase}-pret`}
              checked={brouillon.financement === 'HONNEUR'}
              onChange={() => choisirFinancement('HONNEUR', onModifier)}
              className="mt-1 size-4 accent-marianne"
            />
            <span>
              <strong>Prêt d’honneur</strong> — taux {pourcent(pretHonneur.taux)}, sans garantie,
              de {euros(pretHonneur.min)} à {euros(pretHonneur.max)} : la confiance a des bornes,
              elles sont publiées au journal officiel des réseaux d’accompagnement.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm leading-relaxed">
            <input
              type="radio"
              name={`${idRadioBase}-pret`}
              checked={brouillon.financement === 'BANCAIRE'}
              onChange={() => choisirFinancement('BANCAIRE', onModifier)}
              className="mt-1 size-4 accent-marianne"
            />
            <span>
              <strong>Prêt bancaire</strong> — taux en fourchette{' '}
              {pourcent(pretBancaire.tauxMin)} à {pourcent(pretBancaire.tauxMax)} (le jeu retient
              le milieu), apport minimal exigé : {pourcent(pretBancaire.apportMinPct)} du montant
              emprunté. La banque lira votre dossier avant vous.
            </span>
          </label>
        </fieldset>

        {brouillon.financement !== 'AUCUN' && (
          <div className="mt-4 flex flex-col gap-4 border-t border-dashed border-trait pt-3">
            <Curseur
              libelle="Montant demandé"
              bornes={brouillon.financement === 'HONNEUR' ? bornesPretHonneur() : bornesPretBancaire()}
              valeur={brouillon.pretMontant}
              onChange={(valeur) => onModifier({ pretMontant: valeur })}
              formater={euros}
              aide={
                brouillon.financement === 'HONNEUR'
                  ? `Montant moyen constaté par les réseaux : ${euros(pretHonneur.montantMoyen)}.`
                  : undefined
              }
            />
            <Curseur
              libelle="Durée de remboursement"
              bornes={bornesDureePret(brouillon.financement)}
              valeur={brouillon.pretDureeMois}
              onChange={(valeur) => onModifier({ pretDureeMois: valeur })}
              formater={(valeur) => `${valeur} mois`}
            />
            <p className="text-sm">
              <span className="libelle-cerfa font-semibold">Mensualité estimée : </span>
              <MontantEuro
                montant={
                  // Aperçu calculé par le moteur lui-même (creerPret) : taux légal du prêt
                  // d'honneur ou milieu de la fourchette bancaire — rien n'est recalculé ici.
                  creerPret({
                    id: 'apercu-volet-6',
                    type: brouillon.financement,
                    montant: brouillon.pretMontant,
                    dureeMois: brouillon.pretDureeMois,
                  }).mensualite
                }
              />{' '}
              <span className="opacity-75">— prélevée chaque mois, canicule comprise.</span>
            </p>

            {brouillon.financement === 'BANCAIRE' &&
              (flux?.refusBancaire != null ? (
                <div className="border-2 border-tampon p-3">
                  <p className="font-display text-sm font-bold uppercase tracking-wide text-tampon">
                    Refusé
                  </p>
                  <p className="mt-1 text-sm leading-relaxed">
                    {flux.refusBancaire}. Le dossier partira sans ce financement — la banque,
                    elle, vous souhaite « une excellente continuation ».
                  </p>
                </div>
              ) : (
                <div className="border-2 border-valide p-3">
                  <p className="font-display text-sm font-bold uppercase tracking-wide text-valide">
                    Accord de principe
                  </p>
                  <p className="mt-1 text-sm leading-relaxed">
                    La banque accepte de vous prêter de l’argent dont vous n’avez presque plus
                    besoin. Les fonds seront débloqués au dépôt du dossier.
                  </p>
                </div>
              ))}
          </div>
        )}
      </Carte>
    </div>
  )
}
