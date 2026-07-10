// Volet 7/7 — Demande d'immatriculation : dénomination, coûts réels du greffe
// (coutImmatriculation), formalités cochables (décoratives — cocher ne dispense pas de faire),
// difficulté, mode de partie et récapitulatif. Le bouton « Déposer le dossier » déclenche
// nouvellePartie — et le tampon qui va avec.

import { useId, useState } from 'react'
import { formalites } from '../../engine/legal/incorporation'
import type { ModeRedactionStatuts } from '../../engine/legal/incorporation'
import { DIFFICULTES } from '../../data/archetypes'
import type { ArchetypeDef } from '../../data/archetypes'
import type { Difficulte, ModeRun } from '../../engine/sim/state'
import { Bouton } from '../composants/Bouton'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { euros, eurosPrecis, nombre } from './formats'
import {
  LIBELLES_STATUTS,
  PROFILS,
  type BrouillonCreation,
  type FluxDossier,
} from './brouillon'

export interface Etape7ImmatriculationProps {
  brouillon: BrouillonCreation
  archetype: ArchetypeDef
  flux: FluxDossier
  onModifier(patch: Partial<BrouillonCreation>): void
  onDeposer(): void
}

const MODES_REDACTION: { mode: ModeRedactionStatuts; libelle: string }[] = [
  { mode: 'SOI_MEME', libelle: 'Par vos soins — gratuit, relecture des nuits comprise' },
  { mode: 'LEGALTECH', libelle: 'Plateforme juridique en ligne — le milieu de gamme du droit' },
  { mode: 'AVOCAT', libelle: 'Avocat — la ceinture, les bretelles et les honoraires' },
]

const CARTES_DIFFICULTE: { id: Difficulte; titre: string; pitch: string }[] = [
  {
    id: 'DECOUVERTE',
    titre: 'Découverte',
    pitch: 'La conjoncture vous sourit, les huissiers font la sieste.',
  },
  {
    id: 'REALISTE',
    titre: 'Réaliste',
    pitch: 'La France, telle qu’elle se déclare.',
  },
  {
    id: 'CAUCHEMAR',
    titre: 'Cauchemar',
    pitch: 'Demande en berne, clients mauvais payeurs, contrôleurs matinaux.',
  },
]

const CARTES_MODE: { id: ModeRun; titre: string; pitch: string }[] = [
  {
    id: 'SPRINT',
    titre: 'Sprint — 60 mois',
    pitch: 'Cinq exercices pour faire vos preuves. Au mois 60, le bilan tombe, appel ou pas.',
  },
  {
    id: 'EMPIRE',
    titre: 'Empire',
    pitch: 'Sans limite de durée. On s’arrête quand vous êtes coté — ou radié.',
  },
]

function LigneRecap({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
      <dt className="opacity-85">{libelle}</dt>
      <dd className="font-semibold">{valeur}</dd>
    </div>
  )
}

function LigneRecapMontant({ libelle, montant }: { libelle: string; montant: number }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
      <dt className="opacity-85">{libelle}</dt>
      <dd>
        <MontantEuro montant={montant} signe />
      </dd>
    </div>
  )
}

export function Etape7Immatriculation({
  brouillon,
  archetype,
  flux,
  onModifier,
  onDeposer,
}: Etape7ImmatriculationProps) {
  const idNom = useId()
  const idRadioBase = useId()
  const [cochees, setCochees] = useState<ReadonlySet<number>>(new Set())
  const estSociete = flux.statutJuridique === 'EURL' || flux.statutJuridique === 'SASU'
  const listeFormalites = formalites(flux.statutJuridique)
  const profil = brouillon.profilId !== null ? PROFILS[brouillon.profilId] : null
  const difficulte = DIFFICULTES[brouillon.difficulte]
  const nomValide = brouillon.nomEntreprise.trim().length > 0
  const dossierFinance = flux.tresoDepart >= 0
  const [delaiMin, delaiMax] = flux.cout.delaiSemaines

  return (
    <div className="flex flex-col gap-4">
      <Carte libelle="Dénomination de l’entreprise">
        <label htmlFor={idNom} className="mb-1 block text-sm font-semibold">
          Nom de l’entreprise
        </label>
        <input
          id={idNom}
          type="text"
          value={brouillon.nomEntreprise}
          maxLength={48}
          onChange={(evenement) => onModifier({ nomEntreprise: evenement.target.value })}
          placeholder="Ex. : Le Fournil des Braves, Découpe & Fils…"
          className="w-full border-2 border-trait bg-carte px-3 py-2 font-display text-base font-bold placeholder:font-corps placeholder:font-normal placeholder:opacity-50"
        />
        <p className="mt-1 text-sm opacity-75">
          Choisissez bien : ce nom figurera sur vos factures, vos mises en demeure et, avec un
          peu de réussite, votre introduction en bourse.
        </p>
      </Carte>

      <Carte libelle="Frais d’immatriculation — tarif en vigueur">
        {estSociete && (
          <fieldset className="mb-3 flex flex-col gap-2">
            <legend className="libelle-cerfa mb-1 text-sm font-semibold">
              Rédaction des statuts
            </legend>
            {MODES_REDACTION.map(({ mode, libelle }) => (
              <label key={mode} className="flex items-start gap-2 text-sm leading-relaxed">
                <input
                  type="radio"
                  name={`${idRadioBase}-redaction`}
                  checked={brouillon.redactionStatuts === mode}
                  onChange={() => onModifier({ redactionStatuts: mode })}
                  className="mt-1 size-4 accent-marianne"
                />
                <span>{libelle}</span>
              </label>
            ))}
          </fieldset>
        )}
        <dl className="flex flex-col gap-1">
          {flux.cout.detail.map((ligne) => (
            <div key={ligne.libelle} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="opacity-85">{ligne.libelle}</dt>
              <dd>
                <MontantEuro montant={ligne.montant} />
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-trait pt-1 text-sm">
            <dt className="font-display font-bold uppercase">Total des frais</dt>
            <dd>
              <MontantEuro montant={flux.cout.coutTotal} className="font-bold" />
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-sm opacity-75">
          Délai d’instruction constaté : {delaiMin} à {delaiMax} semaines. Le jeu, lui,
          instruit en une frappe de tampon.
        </p>
      </Carte>

      <Carte libelle="Formalités à accomplir">
        <ul className="flex flex-col gap-2">
          {listeFormalites.map((formalite, index) => (
            <li key={formalite} className="flex items-start gap-2 text-sm leading-relaxed">
              <input
                id={`${idRadioBase}-formalite-${index}`}
                type="checkbox"
                checked={cochees.has(index)}
                onChange={() =>
                  setCochees((avant) => {
                    const apres = new Set(avant)
                    if (apres.has(index)) apres.delete(index)
                    else apres.add(index)
                    return apres
                  })
                }
                className="mt-1 size-4 shrink-0 accent-marianne"
              />
              <label htmlFor={`${idRadioBase}-formalite-${index}`}>{formalite}</label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm opacity-75">
          Cocher ne dispense pas de faire — mais l’administration apprécie le geste.
        </p>
      </Carte>

      <Carte libelle="Niveau d’adversité">
        <div className="grid gap-3 sm:grid-cols-3">
          {CARTES_DIFFICULTE.map(({ id, titre, pitch }) => {
            const parametres = DIFFICULTES[id]
            const choisi = brouillon.difficulte === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={choisi}
                onClick={() => onModifier({ difficulte: id })}
                className={`flex flex-col gap-1 border-2 p-3 text-left transition-colors ${
                  choisi
                    ? 'border-marianne shadow-[0.25rem_0.25rem_0_var(--color-ombre)]'
                    : 'border-trait hover:border-texte'
                }`}
              >
                <span className="font-display text-base font-bold">{titre}</span>
                <span className="text-sm leading-relaxed opacity-90">{pitch}</span>
                <span className="chiffres mt-1 text-xs opacity-75">
                  Demande ×{nombre(parametres.multDemande)} · retards ×
                  {nombre(parametres.multProbaRetard)} · aléas ×
                  {nombre(parametres.multPoidsEvenementsNegatifs)}
                  {parametres.tresoDepartBonus > 0 &&
                    ` · trésorerie +${euros(parametres.tresoDepartBonus)}`}
                </span>
              </button>
            )
          })}
        </div>
      </Carte>

      <Carte libelle="Mode de partie">
        <div className="grid gap-3 sm:grid-cols-2">
          {CARTES_MODE.map(({ id, titre, pitch }) => {
            const choisi = brouillon.modeRun === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={choisi}
                onClick={() => onModifier({ modeRun: id })}
                className={`flex flex-col gap-1 border-2 p-3 text-left transition-colors ${
                  choisi
                    ? 'border-marianne shadow-[0.25rem_0.25rem_0_var(--color-ombre)]'
                    : 'border-trait hover:border-texte'
                }`}
              >
                <span className="font-display text-base font-bold">{titre}</span>
                <span className="text-sm leading-relaxed opacity-90">{pitch}</span>
              </button>
            )
          })}
        </div>
      </Carte>

      <Carte numero="RÉCAP" libelle="Récapitulatif du dossier">
        <dl className="flex flex-col gap-1">
          <LigneRecap libelle="Déclarant" valeur={profil?.titre ?? '—'} />
          <LigneRecap libelle="Activité" valeur={`${archetype.emoji} ${archetype.nom}`} />
          <LigneRecap
            libelle="Statut retenu"
            valeur={brouillon.statutSimule !== null ? LIBELLES_STATUTS[brouillon.statutSimule] : '—'}
          />
          {(brouillon.statutSimule === 'MICRO_VL' || brouillon.statutSimule === 'EURL_IR') && (
            <div className="text-sm leading-relaxed opacity-75">
              Option fiscale affichée au comparatif à titre pédagogique : dans cette version du
              jeu, la partie démarre au régime par défaut du statut ({LIBELLES_STATUTS[
                brouillon.statutSimule === 'MICRO_VL' ? 'MICRO' : 'EURL_IS'
              ]}).
            </div>
          )}
          <LigneRecap libelle="Prix de départ (HT)" valeur={eurosPrecis(brouillon.prixDepart)} />
          <LigneRecap
            libelle="Budget marketing mensuel"
            valeur={euros(brouillon.budgetMarketing)}
          />
          <LigneRecap
            libelle="Rémunération mensuelle du fondateur"
            valeur={euros(brouillon.remunerationFondateur)}
          />
          <div className="mt-2 border-t border-dashed border-trait pt-2">
            <LigneRecapMontant libelle="Apport personnel" montant={brouillon.apport} />
            {flux.capitalArce !== null && (
              <LigneRecapMontant
                libelle="ARCE — 1er versement"
                montant={flux.capitalArce.versements[0]}
              />
            )}
            {flux.pretInitial !== null && (
              <LigneRecapMontant
                libelle={
                  flux.pretInitial.type === 'HONNEUR'
                    ? `Prêt d’honneur (${flux.pretInitial.dureeMois} mois)`
                    : `Prêt bancaire (${flux.pretInitial.dureeMois} mois)`
                }
                montant={flux.pretInitial.montant}
              />
            )}
            {flux.refusBancaire !== null && (
              <div className="text-sm leading-relaxed text-tampon">
                Prêt bancaire refusé — {flux.refusBancaire}. Le dossier part sans.
              </div>
            )}
            <LigneRecapMontant libelle="Frais d’immatriculation" montant={-flux.cout.coutTotal} />
            {difficulte.tresoDepartBonus > 0 && (
              <LigneRecapMontant
                libelle="Bonus de bienvenue (niveau Découverte)"
                montant={difficulte.tresoDepartBonus}
              />
            )}
            <div className="mt-1 flex items-baseline justify-between gap-3 border-t-2 border-texte pt-1">
              <dt className="font-display text-sm font-bold uppercase">Trésorerie de départ</dt>
              <dd>
                <MontantEuro
                  montant={flux.tresoDepart + difficulte.tresoDepartBonus}
                  className="text-lg font-bold"
                />
              </dd>
            </div>
          </div>
        </dl>
      </Carte>

      {!dossierFinance && (
        <p className="border-2 border-tampon p-3 text-sm font-semibold text-tampon">
          Le greffe ne fait pas crédit : votre plan de financement ne couvre pas les frais
          d’immatriculation. Retournez au volet 6 — ou renoncez à l’avocat.
        </p>
      )}

      <Bouton
        variante="primaire"
        disabled={!nomValide || !dossierFinance}
        onClick={onDeposer}
        className="w-full text-lg"
      >
        Déposer le dossier
      </Bouton>
      <p className="text-center text-sm opacity-70">
        Un tampon « DÉPOSÉ » sera apposé sans préavis. Ce geste est définitif — ou presque.
      </p>
    </div>
  )
}
