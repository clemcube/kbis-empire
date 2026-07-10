// Parapheur déclaratif (Guichet réel, P5bis) — le cadre où l'on SIGNE ses obligations :
// une ligne par déclaration due (vrai nom du formulaire, période, date limite, montant
// pré-rempli par le moteur), [Signer], [Corriger…] et [Tout signer (N)] en tête — le jeu
// honnête coûte un clic par mois. Leçon n° 1 : DÉCLARER n'est pas PAYER — sans signature,
// rien ne se décaisse et la dette naît plus grosse, plus tard.
// R2 : l'UI ne calcule AUCUN montant — pré-remplis, prélèvements et conséquences d'oubli
// viennent du moteur (DeclarationDue, consequencesSiManquante) ; le clamp de saisie est une
// simple PRÉSENTATION du clamp moteur [0, préRempli]. En DECOUVERTE / mandat EC / DAF en
// poste, le cadre passe en lecture seule : l'expert-comptable signe à la clôture.

import { useState } from 'react'
import { GUICHET_DESIGN } from '../../data/guichetDesign'
import {
  consequencesSiManquante,
  honorairesECDuMois,
  mandatECDebloquable,
  sourceAutoSignature,
} from '../../engine/sim/guichet'
import type { SourceAutoSignature } from '../../engine/sim/guichet'
import type { DeclarationDue, EtatPartie, StatutDeclaration } from '../../engine/sim/state'
import { Bouton } from '../composants/Bouton'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'

const STATUTS_SIGNABLES: readonly StatutDeclaration[] = [
  'A_TRAITER',
  'MANQUANTE',
  'MISE_EN_DEMEURE',
]

const LIBELLES_SIGNATAIRE: Record<SourceAutoSignature, string> = {
  EXPERT_COMPTABLE_VIRTUEL: 'votre expert-comptable',
  MANDAT_EC: 'votre cabinet d’expertise comptable (mandat)',
  DAF: 'votre directeur financier',
}

/** Plis RENDUS par le parapheur (signables ou en retard, auto-signature comprise) — sert
 *  aussi de déclencheur au tutoriel : le Cockpit signale PREMIER_PARAPHEUR dès que cette
 *  liste cesse d'être vide (présentation pure, aucun calcul). */
export function plisAffichesAuParapheur(etat: EtatPartie): DeclarationDue[] {
  return (etat.guichet?.declarations ?? []).filter((decl) =>
    STATUTS_SIGNABLES.includes(decl.statut),
  )
}

/** Plis encore signables et non couverts par le buffer de signatures — vide dès que
 *  l'auto-signature est active (le moteur signera tout à la clôture, fonction moteur R2).
 *  Sert au badge du bouton FIN DU MOIS et au garde-fou de clôture (Cockpit). */
export function declarationsEnAttenteDeSignature(
  etat: EtatPartie,
  signatures: Record<string, number>,
): DeclarationDue[] {
  if (sourceAutoSignature(etat) !== null) return []
  return plisAffichesAuParapheur(etat).filter((decl) => signatures[decl.id] === undefined)
}

/** Clamp de PRÉSENTATION [0, préRempli] : le moteur applique exactement le même à la
 *  signature (R2) — l'UI refuse seulement d'envoyer l'impossible, elle n'invente rien. */
function clampPresentation(valeur: number, max: number): number {
  return Math.min(Math.max(0, max), Math.max(0, valeur))
}

export interface ParapheurDeclaratifProps {
  etat: EtatPartie
  /** Buffer des signatures du store (declarationId → montant), fusionné à la clôture. */
  signatures: Record<string, number>
  onSigner: (declarationId: string, montant: number) => void
  /** Décision mandatExpertComptable en attente au parapheur de direction (null : aucune). */
  mandatEnAttente: boolean | null
  onDemanderMandat: (souscrire: boolean) => void
  onAnnulerMandat: () => void
}

function LigneMontantPli({ decl }: { decl: DeclarationDue }) {
  if (decl.type === 'URSSAF_MICRO') {
    return (
      <p className="text-sm">
        <span className="libelle-cerfa opacity-75">CA pré-rempli : </span>
        <MontantEuro montant={decl.montantPreRempli} />
        <span className="opacity-75"> → prélèvements : </span>
        <MontantEuro montant={decl.montantDuPreRempli} />
      </p>
    )
  }
  if (decl.montantPreRempli < 0) {
    return (
      <p className="text-sm">
        <span className="libelle-cerfa opacity-75">Excédent en votre faveur : </span>
        <MontantEuro montant={-decl.montantPreRempli} />
        <span className="opacity-75"> (remboursé à la signature)</span>
      </p>
    )
  }
  return (
    <p className="text-sm">
      <span className="libelle-cerfa opacity-75">
        {decl.type === 'AVIS_CFE' ? 'Montant à payer : ' : 'Montant pré-rempli : '}
      </span>
      <MontantEuro montant={decl.montantPreRempli} />
    </p>
  )
}

function BadgeTraite({ mention }: { mention: string }) {
  return (
    <p className="text-sm">
      <span className="libelle-cerfa bg-valide px-2 py-0.5 font-semibold text-white">Traité</span>{' '}
      {mention}
    </p>
  )
}

function BadgeEnRetard({ decl }: { decl: DeclarationDue }) {
  return (
    <p className="text-sm">
      <span className="libelle-cerfa bg-tampon px-2 py-0.5 font-semibold text-white">
        En retard
      </span>{' '}
      {decl.statut === 'MISE_EN_DEMEURE'
        ? 'Mise en demeure — 30 jours avant taxation d’office. Encore signable ce mois-ci.'
        : 'Pénalité notifiée — régularisable ce mois-ci, avec majoration.'}
    </p>
  )
}

export function ParapheurDeclaratif({
  etat,
  signatures,
  onSigner,
  mandatEnAttente,
  onDemanderMandat,
  onAnnulerMandat,
}: ParapheurDeclaratifProps) {
  const [detailId, setDetailId] = useState<string | null>(null)
  const [montantTexte, setMontantTexte] = useState('')

  const sourceAuto = sourceAutoSignature(etat)
  const lectureSeule = sourceAuto !== null
  const plis = plisAffichesAuParapheur(etat)
  const enAttente = lectureSeule
    ? []
    : plis.filter((decl) => signatures[decl.id] === undefined)

  function ouvrirDetail(decl: DeclarationDue): void {
    setDetailId(decl.id)
    setMontantTexte(String(decl.montantPreRempli))
  }

  function signerCorrige(decl: DeclarationDue): void {
    const brut = Number(montantTexte)
    const valeur = Number.isFinite(brut) ? brut : decl.montantPreRempli
    onSigner(decl.id, clampPresentation(valeur, decl.montantPreRempli))
    setDetailId(null)
  }

  function toutSigner(): void {
    // Le cœur anti-corvée : tous les pré-remplis en un clic. En CAUCHEMAR, ce clic signe
    // AUSSI les plis pièges présents — lire avant de signer est LA compétence du mode (§1.3).
    for (const decl of enAttente) onSigner(decl.id, decl.montantPreRempli)
  }

  const mandatActif = etat.guichet?.mandatEC?.actif === true

  return (
    <Carte
      numero="CADRE 1 BIS"
      libelle="Parapheur déclaratif — obligations à signer"
      className="pile-dossiers"
      ancreTutoriel="cockpit/parapheur"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          data-testid="badge-declarations"
          className={`chiffres inline-flex h-6 min-w-6 items-center justify-center px-1.5 text-sm font-bold ${
            enAttente.length > 0 ? 'bg-surligneur text-encre' : 'bg-valide text-white'
          }`}
        >
          {enAttente.length}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          {lectureSeule
            ? `déclaration à signer — ${LIBELLES_SIGNATAIRE[sourceAuto]} tient le parapheur`
            : enAttente.length > 0
              ? `déclaration${enAttente.length > 1 ? 's' : ''} en attente de signature — sans elle, rien ne part (et la dette naît plus grosse, plus tard)`
              : 'déclaration en attente de signature — le parapheur est à jour'}
        </span>
        {!lectureSeule && enAttente.length > 0 && (
          <Bouton
            variante="primaire"
            onClick={toutSigner}
            className="px-4 py-2 text-sm"
            aria-label={`Tout signer (${enAttente.length})`}
          >
            Tout signer ({enAttente.length})
          </Bouton>
        )}
      </div>

      {plis.length === 0 ? (
        <p className="text-sm opacity-75">
          Aucune déclaration due ce mois-ci. L'administration vous en redonnera, c'est sa nature.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {plis.map((decl) => {
            const signee = !lectureSeule && signatures[decl.id] !== undefined
            const enRetard = decl.statut === 'MANQUANTE' || decl.statut === 'MISE_EN_DEMEURE'
            const detailOuvert = detailId === decl.id
            const consequences =
              decl.type !== 'PIEGE' ? consequencesSiManquante(decl, etat) : null
            return (
              <li key={decl.id} className="pli border border-trait bg-carte p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold leading-snug">
                      {decl.formulaire}
                    </p>
                    <p className="text-sm opacity-80">
                      {decl.periodeLibelle} — date limite : le {decl.jourLimite} du mois
                    </p>
                    <LigneMontantPli decl={decl} />
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {!lectureSeule && !signee && (
                      <button
                        type="button"
                        onClick={() => onSigner(decl.id, decl.montantPreRempli)}
                        aria-label={`Signer — ${decl.formulaire} (${decl.periodeLibelle})`}
                        className="libelle-cerfa border-2 border-marianne bg-marianne px-3 py-1.5 text-sm font-semibold text-white hover:brightness-95"
                      >
                        Signer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => (detailOuvert ? setDetailId(null) : ouvrirDetail(decl))}
                      aria-expanded={detailOuvert}
                      aria-label={`${decl.sousDeclarable && !lectureSeule ? 'Corriger' : 'Examiner'} — ${decl.formulaire} (${decl.periodeLibelle})`}
                      className="libelle-cerfa border-2 border-texte bg-carte px-3 py-1.5 text-sm font-semibold text-texte hover:bg-texte/10"
                    >
                      {decl.sousDeclarable && !lectureSeule ? 'Corriger…' : 'Examiner…'}
                    </button>
                  </div>
                </div>

                {lectureSeule && (
                  <BadgeTraite
                    mention={`Sera télétransmise par ${LIBELLES_SIGNATAIRE[sourceAuto]} au montant exact, à la date limite.`}
                  />
                )}
                {signee && (
                  <BadgeTraite mention="Signature au parapheur — elle partira avec la clôture du mois." />
                )}
                {enRetard && <BadgeEnRetard decl={decl} />}

                {detailOuvert && (
                  <div className="mt-3 border-2 border-dashed border-trait p-3">
                    {decl.piege !== undefined && (
                      <div className="mb-3">
                        <p className="libelle-cerfa text-xs opacity-75">Expéditeur</p>
                        <p className="font-display text-sm font-bold">{decl.piege.expediteur}</p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">
                          {decl.piege.corps}
                        </p>
                        <details className="mt-2 text-sm">
                          <summary className="cursor-pointer font-semibold">
                            Vérifications d'usage avant tout règlement
                          </summary>
                          <ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed">
                            {decl.piege.indices.map((indice) => (
                              <li key={indice}>{indice}</li>
                            ))}
                          </ul>
                        </details>
                      </div>
                    )}

                    {/* Décomposition du pré-rempli, en lecture seule (montants du moteur). */}
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                      <div>
                        <dt className="libelle-cerfa text-xs opacity-75">Période</dt>
                        <dd>{decl.periodeLibelle}</dd>
                      </div>
                      <div>
                        <dt className="libelle-cerfa text-xs opacity-75">Date limite</dt>
                        <dd className="chiffres">le {decl.jourLimite} du mois</dd>
                      </div>
                      <div>
                        <dt className="libelle-cerfa text-xs opacity-75">
                          {decl.type === 'URSSAF_MICRO' ? 'CA pré-rempli' : 'Montant pré-rempli'}
                        </dt>
                        <dd>
                          <MontantEuro montant={decl.montantPreRempli} />
                        </dd>
                      </div>
                      <div>
                        <dt className="libelle-cerfa text-xs opacity-75">
                          Décaissement résultant
                        </dt>
                        <dd>
                          <MontantEuro montant={decl.montantDuPreRempli} />
                        </dd>
                      </div>
                    </dl>

                    {consequences !== null && (
                      <div className="mt-2 border-t border-dashed border-trait pt-2">
                        <p className="libelle-cerfa text-xs font-semibold opacity-75">
                          En cas d'oubli à la clôture
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-sm leading-relaxed">
                          {consequences.details.map((detail) => (
                            <li key={detail}>{detail}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {!lectureSeule && decl.sousDeclarable && decl.montantPreRempli > 0 && (
                      <div className="mt-3 flex flex-col gap-2 border-t border-dashed border-trait pt-2">
                        <label
                          htmlFor={`correction-${decl.id}`}
                          className="text-sm font-semibold"
                        >
                          Montant à déclarer (€) — corrigé sous votre seule responsabilité
                        </label>
                        <input
                          id={`correction-${decl.id}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={decl.montantPreRempli}
                          step="any"
                          value={montantTexte}
                          onChange={(e) => setMontantTexte(e.target.value)}
                          className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte"
                        />
                        <p className="text-sm opacity-85">
                          Toute minoration expose aux majorations de l'article 1729 du CGI.
                        </p>
                        <Bouton
                          variante="secondaire"
                          onClick={() => signerCorrige(decl)}
                          className="self-start px-4 py-2 text-sm"
                        >
                          Signer ce montant
                        </Bouton>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Mandat expert-comptable (§5.3) — l'arbitrage réel du dirigeant : payer pour déléguer
          ou tenir le guichet soi-même. Sans objet en DECOUVERTE (l'EC virtuel est gratuit). */}
      {etat.meta.difficulte !== 'DECOUVERTE' && (
        <div className="mt-4 border-t border-dashed border-trait pt-3">
          <h4 className="libelle-cerfa mb-1 text-sm font-semibold">Mandat expert-comptable</h4>
          {mandatEnAttente !== null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {mandatEnAttente
                  ? 'Souscription au parapheur — le mandat sera signé avec la clôture du mois.'
                  : 'Résiliation au parapheur — le parapheur déclaratif vous reviendra à la clôture.'}
              </span>
              <button
                type="button"
                onClick={onAnnulerMandat}
                aria-label="Annuler la décision sur le mandat expert-comptable"
                className="libelle-cerfa shrink-0 border border-texte px-2 py-0.5 font-semibold text-texte hover:bg-texte/10"
              >
                Annuler
              </button>
            </div>
          ) : mandatActif ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                Mandat en cours — honoraires :{' '}
                <MontantEuro montant={honorairesECDuMois(etat)} /> / mois, prélevés le 1er. Le
                cabinet télétransmet au montant exact : pour sous-déclarer, il faudrait d'abord
                résilier.
              </span>
              <Bouton
                variante="danger"
                onClick={() => onDemanderMandat(false)}
                className="px-4 py-2 text-sm"
              >
                Résilier le mandat
              </Bouton>
            </div>
          ) : mandatECDebloquable(etat) ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                Dossier accepté par le cabinet. Honoraires :{' '}
                <MontantEuro montant={honorairesECDuMois(etat)} /> / mois — toutes vos
                déclarations signées au montant exact, à la date limite.
              </span>
              <Bouton
                variante="secondaire"
                onClick={() => onDemanderMandat(true)}
                className="px-4 py-2 text-sm"
              >
                Confier mes déclarations
              </Bouton>
            </div>
          ) : (
            <p className="text-sm opacity-85">
              Le cabinet exige {GUICHET_DESIGN.moisSansManquementPourMandat} mois consécutifs
              sans déclaration manquante avant de reprendre un dossier — votre compteur :{' '}
              <span className="chiffres">
                {etat.guichet?.moisConsecutifsSansManquement ?? 0}
              </span>
              . Il se débloque aussi d'office à l'acte III.
            </p>
          )}
        </div>
      )}
    </Carte>
  )
}
