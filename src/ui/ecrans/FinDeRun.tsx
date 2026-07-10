// Fin de run — deux issues : la radiation (liquidation judiciaire ou radiation d'office,
// pleine page au rouge tampon) ou la clôture du Sprint (60 mois révolus). Dans les deux cas :
// score V1 du moteur (calculerScoreV1), titre décerné, seed rejouable et statistiques de la
// run. Les statistiques sont des agrégats d'AFFICHAGE des rapports du moteur — aucune règle
// légale n'est calculée ici (règle R2).

import { useState } from 'react'
import type { CodexId } from '../../data/codex'
import { calculerScoreV1 } from '../../engine/sim/score'
import type {
  CauseGameOver,
  EtatPartie,
  ReleveObligation,
  TypeDeclaration,
} from '../../engine/sim/state'
import { useGameStore } from '../../store/gameStore'
import { Bouton } from '../composants/Bouton'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'
import { resoudreSucces } from '../composants/succes'
import { Codex } from './Codex'

const CAUSES_DETAILLEES: Record<CauseGameOver, { motif: string; detail: string }> = {
  LIQUIDATION_JUDICIAIRE: {
    motif: 'Liquidation judiciaire',
    detail:
      "Le tribunal de commerce a constaté la cessation des paiements : l'actif disponible ne " +
      "couvre plus le passif exigible. La liquidation est prononcée, la personne morale cesse " +
      "d'exister et le registre est mis à jour en conséquence. Le greffe vous remercie de votre " +
      'coopération.',
  },
  RADIATION: {
    motif: "Radiation d'office",
    detail:
      "Score de légalité réduit à néant : cotisations éludées, TVA oubliée, chiffre d'affaires " +
      "dissimulé — l'administration a cessé de compter. La radiation d'office est prononcée, " +
      "sans les remerciements d'usage.",
  },
  ABANDON: {
    motif: "Cessation volontaire d'activité",
    detail:
      "Vous avez remis les clés au greffe de votre plein gré. L'administration prend acte, " +
      'classe le dossier et vous souhaite bonne continuation, formule consacrée.',
  },
  PERTE_CONTROLE_FONDS: {
    motif: 'Perte de contrôle au profit du fonds',
    detail:
      "Deux bris de covenant consécutifs, aucun waiver négocié : le pool de créanciers a " +
      'converti sa dette et pris la majorité du capital. Vous conservez un siège au conseil et ' +
      'le souvenir d’avoir été le fondateur. Le fonds vous remercie de votre coopération.',
  },
  PERTE_CONTROLE_OPA: {
    motif: 'OPA hostile réussie',
    detail:
      "L'initiateur a franchi le seuil de contrôle : l'offre publique hostile aboutit, " +
      'le concurrent prend le groupe. Le communiqué salue « la vision du fondateur », dont il ' +
      'se passera désormais. La place vous remercie de votre coopération.',
  },
}

function caFactureCumule(etat: EtatPartie): number {
  // Agrégat d'affichage : simple somme des CA mensuels déjà calculés par le moteur.
  return etat.historique.reduce((somme, rapport) => somme + rapport.caFacture, 0)
}

// ————— Relevé des obligations (Guichet réel §6) — le vrai bulletin, promis par PEDAGOGIE.md —————
// Libellés d'affichage + ids codex « Permis d'entreprendre » : chaque ligne renvoie à la
// fiche pédagogique correspondante (P7 — le codex est livré). Ordre de présentation stable.
const OBLIGATIONS_RELEVE: readonly {
  type: Exclude<TypeDeclaration, 'PIEGE'>
  libelle: string
  codex: CodexId
}[] = [
  { type: 'URSSAF_MICRO', libelle: 'Déclaration de CA — micro-entreprise', codex: 'codex/urssaf-micro' },
  { type: 'CA3', libelle: 'CA3 — TVA au réel normal', codex: 'codex/ca3' },
  { type: 'ACOMPTE_TVA_RSI', libelle: 'Acomptes de TVA — réel simplifié', codex: 'codex/ca12' },
  { type: 'CA12', libelle: 'CA12 — régularisation annuelle de TVA', codex: 'codex/ca12' },
  { type: 'ACOMPTE_IS', libelle: 'Acomptes d’IS — relevé n° 2571', codex: 'codex/is-acomptes-solde' },
  { type: 'SOLDE_IS', libelle: 'Solde d’IS — 2065 + 2572', codex: 'codex/is-acomptes-solde' },
  { type: 'CFE_1447C', libelle: 'Déclaration initiale de CFE — 1447-C', codex: 'codex/cfe' },
  { type: 'AVIS_CFE', libelle: 'Avis de CFE (à payer, jamais à déclarer)', codex: 'codex/cfe' },
  { type: 'DSN', libelle: 'DSN — déclaration sociale nominative', codex: 'codex/dsn' },
]

/** Verdict d'une ligne du relevé : REDRESSÉ prime sur EN RETARD, qui prime sur VALIDÉ. */
function TamponVerdict({ releve }: { releve: ReleveObligation }) {
  const verdict =
    releve.taxeesOffice > 0 ? 'REDRESSÉ' : releve.tardives > 0 ? 'EN RETARD' : 'VALIDÉ'
  const teinte = verdict === 'VALIDÉ' ? 'border-valide text-valide' : 'border-tampon text-tampon'
  return (
    <span
      className={`inline-block rotate-[-3deg] whitespace-nowrap border-2 border-double px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] ${teinte}`}
    >
      {verdict}
    </span>
  )
}

function ReleveObligations({
  etat,
  onOuvrirCodex,
}: {
  etat: EtatPartie
  onOuvrirCodex: (ficheId: CodexId) => void
}) {
  const releve = etat.guichet?.releve
  if (releve === undefined) return null
  const lignes = OBLIGATIONS_RELEVE.flatMap((obligation) => {
    const compteurs = releve[obligation.type]
    return compteurs === undefined ? [] : [{ ...obligation, compteurs }]
  })
  return (
    <Carte numero="CADRE 3" libelle="Relevé des obligations déclaratives">
      {lignes.length === 0 ? (
        <p className="text-sm opacity-75">
          Aucune obligation n'est arrivée à échéance pendant la run — le guichet n'a rien à
          vous reprocher, faute d'occasion.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-2 border-trait bg-carte text-sm">
            <caption className="sr-only">
              Obligations déclaratives de la run : dues, à l'heure, tardives, taxées d'office
            </caption>
            <thead>
              <tr className="border-b-2 border-trait text-left">
                <th scope="col" className="libelle-cerfa p-2">Obligation</th>
                <th scope="col" className="libelle-cerfa p-2 text-right">Dues</th>
                <th scope="col" className="libelle-cerfa p-2 text-right">À l'heure</th>
                <th scope="col" className="libelle-cerfa p-2 text-right">Tardives</th>
                <th scope="col" className="libelle-cerfa p-2 text-right">Taxées d'office</th>
                <th scope="col" className="libelle-cerfa p-2">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((ligne) => (
                <tr key={ligne.type} className="border-b border-dashed border-trait last:border-b-0">
                  <th scope="row" className="p-2 text-left font-semibold">
                    {ligne.libelle}
                    <button
                      type="button"
                      data-codex={ligne.codex}
                      onClick={() => onOuvrirCodex(ligne.codex)}
                      className="libelle-cerfa block text-sm font-normal underline underline-offset-2 opacity-70 hover:opacity-100"
                    >
                      Codex « Permis d'entreprendre » — consulter la fiche
                    </button>
                  </th>
                  <td className="chiffres p-2 text-right">{ligne.compteurs.dues}</td>
                  <td className="chiffres p-2 text-right">{ligne.compteurs.aLHeure}</td>
                  <td className="chiffres p-2 text-right">{ligne.compteurs.tardives}</td>
                  <td className="chiffres p-2 text-right">{ligne.compteurs.taxeesOffice}</td>
                  <td className="p-2">
                    <TamponVerdict releve={ligne.compteurs} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-sm leading-relaxed opacity-75">
        Déclarer n'est pas payer : ce relevé note la SIGNATURE des formulaires, pas les
        virements. Les deux se cumulent — comme en vrai.
      </p>
    </Carte>
  )
}

// ————— Succès de la run (P8) — les décorations gagnées pendant CES mois-là —————
// Présentation pure : la liste d'ids vient de l'App (accumulation des rapports de clôture
// de la session de jeu) — la détection est au moteur, la persistance à la méta (store).
function SuccesDeLaRun({ ids }: { ids: readonly string[] }) {
  const succes = resoudreSucces(ids)
  return (
    <Carte numero="CADRE 4" libelle="Succès de la run">
      {succes.length === 0 ? (
        <p className="text-sm opacity-75">
          Aucun succès débloqué pendant cette run. L'administration prend acte de votre
          discrétion.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {succes.map((s) => (
            <li
              key={s.id}
              data-testid={`succes-run-${s.id}`}
              className="flex items-start gap-3 text-sm"
            >
              <span
                aria-hidden="true"
                className="shrink-0 rotate-[-3deg] border-2 border-double border-valide px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] text-valide"
              >
                SUCCÈS
              </span>
              <span className="leading-relaxed">
                <span className="font-display font-bold">{s.titre}</span> — {s.description}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm leading-relaxed opacity-75">
        Les décorations restent acquises entre les runs — la vitrine complète vous attend au
        guichet d'accueil.
      </p>
    </Carte>
  )
}

export interface FinDeRunProps {
  /** P8 — ids des succès débloqués pendant la run (accumulés par l'App, session courante). */
  succesDeLaRun?: readonly string[]
}

export function FinDeRun({ succesDeLaRun = [] }: FinDeRunProps) {
  const etat = useGameStore((s) => s.etat)
  const nouvellePartie = useGameStore((s) => s.nouvellePartie)
  const allerA = useGameStore((s) => s.allerA)
  const quitterVersAccueil = useGameStore((s) => s.quitterVersAccueil)
  const [seedCopiee, setSeedCopiee] = useState(false)
  const [codexOuvert, setCodexOuvert] = useState<CodexId | null>(null)

  if (etat === null) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 bg-fond px-4 text-texte">
        <p className="text-center">Aucun dossier à clôturer : le registre est vide.</p>
        <Bouton variante="secondaire" onClick={quitterVersAccueil}>
          Retourner à l'accueil
        </Bouton>
      </main>
    )
  }

  const { score, titre } = calculerScoreV1(etat)
  const cause = etat.gameOver !== null ? CAUSES_DETAILLEES[etat.gameOver] : null

  async function copierSeed(): Promise<void> {
    try {
      await navigator.clipboard.writeText(String(etat?.meta.seed ?? ''))
      setSeedCopiee(true)
    } catch {
      setSeedCopiee(false)
    }
  }

  function rejouerCetteSeed(): void {
    if (etat === null) return
    nouvellePartie({
      seed: etat.meta.seed,
      archetypeId: etat.entreprise.archetypeId,
      nomEntreprise: etat.entreprise.nom,
      statut: etat.entreprise.statut,
      difficulte: etat.meta.difficulte,
      modeRun: etat.meta.modeRun,
    })
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center gap-6 bg-fond px-4 py-10 text-texte">
      {cause !== null ? (
        <header className="border-8 border-double border-tampon p-6 text-center">
          <p className="libelle-cerfa text-sm opacity-75">
            Greffe du tribunal de commerce — extrait de décision
          </p>
          <h1 className="my-3 rotate-[-3deg] font-display text-4xl font-extrabold uppercase tracking-wide text-tampon sm:text-6xl">
            Radié du registre
          </h1>
          <p className="libelle-cerfa mb-2 text-base font-bold">{cause.motif}</p>
          <p className="mx-auto max-w-lg text-sm leading-relaxed">{cause.detail}</p>
        </header>
      ) : (
        <header className="border-8 border-double border-marianne p-6 text-center dark:border-papier">
          <p className="libelle-cerfa text-sm opacity-75">
            Direction générale du Jeu — arrêté des comptes
          </p>
          <h1 className="my-3 rotate-[-3deg] font-display text-4xl font-extrabold uppercase tracking-wide sm:text-6xl">
            Dossier clôturé
          </h1>
          <p className="mx-auto max-w-lg text-sm leading-relaxed">
            Sprint terminé : soixante mois d'exercice, pas un de plus. L'administration arrête
            vos comptes, solde votre dossier et décerne le titre ci-dessous, sans cérémonie.
          </p>
        </header>
      )}

      <Carte numero="CADRE 1" libelle="Score final et titre décerné">
        <p className="font-display text-3xl font-extrabold">{titre}</p>
        <p className="mt-1 text-sm">
          <span className="libelle-cerfa opacity-75">
            Valeur patrimoniale, pondérée par la légalité :{' '}
          </span>
          <MontantEuro montant={score} className="text-lg font-semibold" />
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-trait pt-2 text-sm">
          <span className="libelle-cerfa font-semibold">Graine de la partie (seed) :</span>
          <span className="chiffres">{etat.meta.seed}</span>
          <button
            type="button"
            onClick={() => void copierSeed()}
            className="libelle-cerfa border-2 border-texte px-2 py-0.5 font-semibold hover:bg-texte/10"
          >
            Copier
          </button>
          {seedCopiee && (
            <span role="status" className="text-valide dark:text-surligneur">
              Copiée — transmettez-la à un confrère.
            </span>
          )}
        </div>
      </Carte>

      <Carte numero="CADRE 2" libelle="Statistiques de la run">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Mois d'exercice tenus</dt>
            <dd className="chiffres text-lg">{etat.historique.length}</dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">CA facturé cumulé</dt>
            <dd>
              <MontantEuro montant={caFactureCumule(etat)} className="text-lg" />
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Trésorerie finale</dt>
            <dd>
              <MontantEuro montant={etat.treso} className="text-lg" />
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Effectif au registre</dt>
            <dd className="chiffres text-lg">
              {etat.salaries.length} salarié{etat.salaries.length > 1 ? 's' : ''}
            </dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Score de légalité final</dt>
            <dd className="chiffres text-lg">{etat.scoreLegalite}/100</dd>
          </div>
          <div>
            <dt className="libelle-cerfa text-xs opacity-75">Entreprise</dt>
            <dd>{etat.entreprise.nom}</dd>
          </div>
        </dl>
      </Carte>

      <ReleveObligations etat={etat} onOuvrirCodex={setCodexOuvert} />

      <SuccesDeLaRun ids={succesDeLaRun} />

      {codexOuvert !== null && (
        <Codex onFermer={() => setCodexOuvert(null)} ficheInitiale={codexOuvert} />
      )}

      <div className="flex flex-col gap-3">
        <Bouton variante="primaire" onClick={() => allerA('CREATION')} className="w-full">
          Nouvelle partie
        </Bouton>
        <Bouton variante="secondaire" onClick={rejouerCetteSeed} className="w-full">
          Rejouer cette seed
        </Bouton>
        <button
          type="button"
          onClick={quitterVersAccueil}
          className="libelle-cerfa self-center text-sm underline underline-offset-2 opacity-80 hover:opacity-100"
        >
          Retourner au guichet d'accueil
        </button>
      </div>
    </main>
  )
}
