// Carte « Bourse » (acte V) — deux visages :
// 1. non cotée : conditions d'éligibilité AFFICHÉES DEPUIS LE MOTEUR (eligibleIPO — ticket
//    minimal et historique de comptes certifiés, GROWTH_2026), modale « Entrer en bourse »
//    avec PRÉVISUALISATION structurerIPO sur COPIE structuredClone (pattern CapTableVue) —
//    la décision entrerEnBourse part au parapheur, le moteur seul structure l'opération ;
// 2. cotée : flottant, frais annuels de cotation (fourchette de la donnée), valorisation
//    indicative (fonctions pures du moteur sur les comptes consolidés du rapport), et la
//    décision de PROFIT WARNING (communiquer / taire) quand le conseil l'exige.
// L'UI n'applique aucune opération : elle formate ce que le moteur retourne (R1/R2).

import { useState } from 'react'
import { GROWTH_2026 } from '../../data/growth2026'
import type { EtatEvenements } from '../../engine/events/eventEngine'
import { capTableInitiale, valorisationSimple } from '../../engine/finance/equity'
import { eligibleIPO, structurerIPO } from '../../engine/finance/ipo'
import { multiplesSectoriels } from '../../engine/finance/valuation'
import type { EtatPartie, RapportMensuel } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { FORMAT_EURO, MOIS_FRANCAIS, pourcentage } from './formats'

export interface CarteBourseProps {
  etat: EtatPartie
  rapport: RapportMensuel | null
  /** Introduction déjà couchée au parapheur (décision entrerEnBourse) — null sinon. */
  ipoEnAttente: { montantLeve: number } | null
  /** Réponse au profit warning déjà couchée au parapheur — null sinon. */
  reponsePWEnAttente: 'COMMUNIQUER' | 'TAIRE' | null
  onEntrer: (demande: { montantLeve: number }) => void
  onAnnulerEntree: () => void
  onRepondrePW: (reponse: 'COMMUNIQUER' | 'TAIRE') => void
  onAnnulerPW: () => void
}

/** Libellé PIVOT du moteur (turnResolver) — dupliqué pour DÉNOMBRER les exercices de comptes
 *  certifiés présentables à l'AMF (même convention que le moteur : un exercice compte dès que
 *  les honoraires du CAC figurent aux décaissements d'un rapport). Documenté dans LIMITES.md. */
const LIBELLE_HONORAIRES_CAC_AFFICHAGE = 'Honoraires du commissaire aux comptes'
/** Annualisation d'affichage de l'EBITDA consolidé mensuel du rapport (design d'affichage —
 *  la valorisation DÉFINITIVE est arrêtée par le moteur à la clôture, sur ses conventions). */
const MOIS_PAR_AN_AFFICHAGE = 12
/** Délai de silence toléré avant que le silence vaille « taire » (PW_MOIS_INACTION_MAX du
 *  moteur, dupliqué pour l'affichage — design, pas une valeur légale). */
const PW_DELAI_SILENCE_AFFICHAGE = 2

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

/** Exercices de comptes certifiés — même dérivation d'historique que le moteur (aucun champ
 *  d'état) : nombre de rapports où les honoraires du CAC ont été effectivement décaissés. */
function exercicesCertifies(etat: EtatPartie): number {
  return etat.historique.filter((rapport) =>
    rapport.decaissements.some((ligne) => ligne.libelle === LIBELLE_HONORAIRES_CAC_AFFICHAGE),
  ).length
}

/** Valorisation indicative : fonctions PURES du moteur (valorisationSimple, multiplesSectoriels)
 *  appliquées à l'EBITDA consolidé du dernier rapport, annualisé pour l'affichage. */
function valorisationIndicative(etat: EtatPartie, rapport: RapportMensuel | null): number | null {
  const conso = rapport?.consolidation
  if (conso === undefined) return null
  return valorisationSimple({
    ebitdaAnnuel: conso.ebitdaConsolide * MOIS_PAR_AN_AFFICHAGE,
    multiple: multiplesSectoriels(etat.entreprise.archetypeId),
  })
}

function ModaleEntreeEnBourse({
  etat,
  rapport,
  onEntrer,
  onFermer,
}: {
  etat: EtatPartie
  rapport: RapportMensuel | null
  onEntrer: (demande: { montantLeve: number }) => void
  onFermer: () => void
}) {
  const [montantTexte, setMontantTexte] = useState('0')
  const montant = nombreOuZero(montantTexte)
  const certifies = exercicesCertifies(etat)

  // Éligibilité : la MÊME fonction moteur que le turnResolver appellera à la clôture.
  const eligibilite =
    montant > 0 ? eligibleIPO({ montantVise: montant, anneesComptesCertifies: certifies }) : null

  // PRÉVISUALISATION sur COPIE : structurerIPO est pure, la copie ceinture-et-bretelles
  // garantit que la cap table de l'état n'est jamais touchée avant la clôture (pattern
  // CapTableVue). La juste valeur pré-IPO est INDICATIVE (EBITDA consolidé annualisé ×
  // multiple sectoriel — fonctions moteur) : le moteur arrête la sienne à la clôture.
  const valoIndicative = valorisationIndicative(etat, rapport)
  const previsualisation =
    montant > 0 && eligibilite?.eligible === true && valoIndicative !== null
      ? structurerIPO({
          capTable: structuredClone(etat.capTable ?? capTableInitiale(etat.entreprise.nom)),
          valorisationPreIPO: valoIndicative,
          montantLeve: montant,
        })
      : null

  const ipoDonnees = GROWTH_2026.financement.ipo

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-entree-bourse"
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <h2 id="titre-entree-bourse" className="font-display text-xl font-bold">
              Entrer en bourse
            </h2>
            <p className="libelle-cerfa text-xs opacity-75">
              Prospectus d'admission — Euronext Paris, visa AMF
            </p>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le prospectus d'admission"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="ipo-montant" className="libelle-cerfa mb-1 block text-sm font-semibold">
              Augmentation de capital visée (€)
            </label>
            <input
              id="ipo-montant"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={montantTexte}
              onChange={(e) => setMontantTexte(e.target.value)}
              className="chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte"
            />
            <p className="mt-1 text-xs opacity-75">
              Ticket minimal : <MontantEuro montant={ipoDonnees.montantMin} /> — en dessous, le
              syndicat bancaire ne décroche même pas.
            </p>
          </div>

          {eligibilite !== null && !eligibilite.eligible && (
            <ul
              aria-label="Motifs d'inéligibilité"
              className="flex flex-col gap-1 border-l-4 border-tampon bg-tampon/10 px-3 py-2 text-sm"
            >
              {eligibilite.motifs.map((motif) => (
                <li key={motif}>
                  {motif === 'MONTANT_INSUFFISANT'
                    ? `Augmentation de capital sous le ticket minimal (${FORMAT_EURO.format(ipoDonnees.montantMin)}).`
                    : `Moins de ${ipoDonnees.anneesComptesCertifiesMin} exercices de comptes certifiés — vous en présentez ${certifies}. L'AMF ne lit pas les brouillons.`}
                </li>
              ))}
            </ul>
          )}

          {eligibilite?.eligible === true && valoIndicative === null && (
            <p className="border-l-4 border-surligneur bg-surligneur/15 px-3 py-2 text-sm">
              Prévisualisation indisponible : aucune consolidation au dernier rapport. La
              décision reste signable — le moteur arrêtera la valorisation à la clôture.
            </p>
          )}

          {previsualisation !== null && (
            <div
              className="border-2 border-dashed border-trait p-3 text-sm"
              data-testid="previsualisation-ipo"
            >
              <p className="libelle-cerfa mb-1 font-semibold">
                Prévisualisation indicative — rien n'est signé
              </p>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                <div>
                  <dt className="libelle-cerfa text-xs opacity-75">Décote d'introduction</dt>
                  <dd className="chiffres font-semibold">
                    {pourcentage(previsualisation.decoteAppliquee)}
                  </dd>
                </div>
                <div>
                  <dt className="libelle-cerfa text-xs opacity-75">Pré-money d'introduction</dt>
                  <dd>
                    <MontantEuro montant={previsualisation.valorisationIntroduction} />
                  </dd>
                </div>
                <div>
                  <dt className="libelle-cerfa text-xs opacity-75">Flottant offert</dt>
                  <dd className="chiffres font-semibold">
                    {pourcentage(previsualisation.flottantPct)}
                  </dd>
                </div>
                <div>
                  <dt className="libelle-cerfa text-xs opacity-75">Frais d'introduction</dt>
                  <dd>
                    <MontantEuro montant={previsualisation.couts} />
                  </dd>
                </div>
                <div>
                  <dt className="libelle-cerfa text-xs opacity-75">Produit net</dt>
                  <dd>
                    <MontantEuro montant={previsualisation.produitNet} />
                  </dd>
                </div>
              </dl>
              {!previsualisation.flottantConforme && (
                <p className="mt-2 border-l-4 border-tampon bg-tampon/10 px-2 py-1 text-xs font-semibold">
                  Flottant sous le minimum du compartiment : Euronext refuserait l'admission —
                  levez davantage.
                </p>
              )}
              <p className="mt-2 text-xs opacity-70">
                Valorisation indicative (EBITDA consolidé annualisé × multiple sectoriel) — la
                valorisation définitive est arrêtée par le syndicat à la clôture du mois.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onEntrer({ montantLeve: montant })
              onFermer()
            }}
            disabled={montant <= 0}
            className="self-start border-2 border-marianne bg-marianne px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Signer le prospectus
          </button>
          <p className="text-xs opacity-70">
            L'admission, le produit et les frais seront actés à la clôture du mois — la cloche
            d'Euronext ne sonne pas à la demande.
          </p>
        </div>
      </div>
    </div>
  )
}

export function CarteBourse({
  etat,
  rapport,
  ipoEnAttente,
  reponsePWEnAttente,
  onEntrer,
  onAnnulerEntree,
  onRepondrePW,
  onAnnulerPW,
}: CarteBourseProps) {
  const [modaleOuverte, setModaleOuverte] = useState(false)
  const bourse = etat.bourse
  const ipoDonnees = GROWTH_2026.financement.ipo
  const certifies = exercicesCertifies(etat)
  const profitWarningExige = (etat as EtatEvenements).profitWarningExige === true
  const valoIndicative = valorisationIndicative(etat, rapport)
  // « satisfies » sous le as const élargit les tuples : destructuration à défauts (convention projet).
  const [cotationMin = 0, cotationMax = 0] = ipoDonnees.coutAnnuelCotation

  if (bourse === undefined) {
    return (
      <Carte numero="CADRE 16" libelle="Bourse — Euronext Paris">
        <p className="mb-2 text-sm">
          Conditions d'admission : une augmentation de capital d'au moins{' '}
          <MontantEuro montant={ipoDonnees.montantMin} /> et{' '}
          <span className="chiffres font-semibold">{ipoDonnees.anneesComptesCertifiesMin}</span>{' '}
          exercices de comptes certifiés par un commissaire aux comptes. Vous en présentez{' '}
          <span className="chiffres font-semibold">{certifies}</span>.
        </p>
        {ipoEnAttente !== null ? (
          <div className="flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
            <p>
              <span className="libelle-cerfa font-semibold">Au parapheur :</span> introduction
              en bourse — <MontantEuro montant={ipoEnAttente.montantLeve} /> d'augmentation de
              capital. Le syndicat bancaire structure l'opération à la clôture du mois.
            </p>
            <button
              type="button"
              onClick={onAnnulerEntree}
              className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
            >
              Annuler l'introduction
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setModaleOuverte(true)}
            className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10"
          >
            Entrer en bourse
          </button>
        )}
        {modaleOuverte && (
          <ModaleEntreeEnBourse
            etat={etat}
            rapport={rapport}
            onEntrer={onEntrer}
            onFermer={() => setModaleOuverte(false)}
          />
        )}
      </Carte>
    )
  }

  return (
    <Carte numero="CADRE 16" libelle="Bourse — société cotée (Euronext Paris)">
      <dl className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Cotée depuis</dt>
          <dd className="chiffres font-semibold">mois {bourse.coteeDepuisMois}</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Flottant</dt>
          <dd className="chiffres font-semibold">{pourcentage(bourse.flottantPct)}</dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Valorisation indicative</dt>
          <dd data-testid="valorisation-indicative">
            {valoIndicative === null ? (
              <span className="opacity-75">en attente de consolidation</span>
            ) : (
              <MontantEuro montant={valoIndicative} />
            )}
          </dd>
        </div>
        <div>
          <dt className="libelle-cerfa text-xs opacity-75">Frais annuels de cotation</dt>
          <dd className="text-xs">
            <MontantEuro montant={cotationMin} /> à <MontantEuro montant={cotationMax} />,
            prélevés chaque{' '}
            {MOIS_FRANCAIS[bourse.moisCalendaireIntroduction - 1]?.toLowerCase() ??
              `mois calendaire ${bourse.moisCalendaireIntroduction}`}
          </dd>
        </div>
      </dl>
      <p className="text-xs opacity-70">
        Valorisation indicative : EBITDA consolidé annualisé × multiple sectoriel — le marché,
        lui, vote tous les jours.
      </p>

      {profitWarningExige && (
        <div className="mt-3 border-4 border-double border-tampon bg-tampon/10 p-3">
          <p className="libelle-cerfa text-xs font-semibold opacity-75">
            Conseil d'administration — information réglementée
          </p>
          <p className="font-display text-base font-bold">
            Avertissement sur résultats exigé par le conseil
          </p>
          <p className="mt-1 text-sm">
            Les perspectives ne tiennent plus le prospectus. Sans réponse sous{' '}
            <span className="chiffres font-semibold">{PW_DELAI_SILENCE_AFFICHAGE}</span> mois,
            votre silence vaudra « taire » — et le marché l'interprétera tout seul.
          </p>
          {reponsePWEnAttente !== null ? (
            <div className="mt-2 flex flex-col gap-1 border border-marianne bg-marianne/10 p-2 text-sm">
              <p>
                <span className="libelle-cerfa font-semibold">Au parapheur :</span>{' '}
                {reponsePWEnAttente === 'COMMUNIQUER'
                  ? 'publication de l’avertissement au marché — la demande se refroidira quelques mois, le régulateur saluera une information sincère.'
                  : 'silence assumé — réputation et score de conformité en paieront le prix, l’AMF a de la mémoire.'}
              </p>
              <button
                type="button"
                onClick={onAnnulerPW}
                className="libelle-cerfa self-start border border-tampon px-1.5 font-semibold text-tampon hover:bg-tampon hover:text-white"
              >
                Annuler la réponse
              </button>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onRepondrePW('COMMUNIQUER')}
                  className="self-start border-2 border-marianne bg-marianne px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1414a0]"
                >
                  Publier l'avertissement (communiquer)
                </button>
                <p className="text-xs opacity-75">
                  La demande se refroidit quelques mois — mais l'information est « exacte,
                  précise et sincère », et ça se sait.
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onRepondrePW('TAIRE')}
                  className="self-start border-2 border-tampon bg-carte px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide text-tampon hover:bg-tampon hover:text-white"
                >
                  Garder le silence (taire)
                </button>
                <p className="text-xs opacity-75">
                  L'information privilégiée reste sous le boisseau — réputation et conformité
                  en paieront le prix.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </Carte>
  )
}
