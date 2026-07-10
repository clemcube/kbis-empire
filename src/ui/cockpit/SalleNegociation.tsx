// Salle de négociation (P7) — le courrier interactif : le persona écrit sur papier à en-tête,
// le joueur répond par champ borné (les bornes MOTEUR de la session, figées à l'ouverture) ou
// par texte libre. Branché sur la session du store (repondreNegociation / fermerNegociation) ;
// l'issue clampée s'affiche tamponnée et part au parapheur de direction via onSignerIssue.
// L'UI ne calcule rien : elle transporte la demande du joueur, le clamp appartient à
// actions.ts puis au turnResolver (R2). Compteur d'échanges restants affiché en permanence.

import { useState } from 'react'
import type {
  IssueNegociation,
  ReponseJoueurNegociation,
  SessionNegociation,
  TypeNegociation,
} from '../../ai/negociation'
import { useGameStore } from '../../store/gameStore'
import { Bouton } from '../composants/Bouton'
import { JaugeIA } from '../composants/JaugeIA'
import { MontantEuro } from '../composants/MontantEuro'
import { FORMAT_EURO, pourcentage } from './formats'

/** Papier à en-tête des personas — libellés de PRÉSENTATION (le contenu vient de la session ;
 * les répliques data restent dans leur chunk paresseux, aucune importation de dialogues.ts). */
const EN_TETES: Record<TypeNegociation, { expediteur: string; service: string }> = {
  PRET: { expediteur: 'Le banquier', service: 'Direction des engagements — crédits professionnels' },
  NAO: { expediteur: 'Le délégué syndical', service: "Section syndicale d'entreprise" },
  TERM_SHEET: { expediteur: 'La VC', service: 'Comité d’investissement — term sheets' },
  FOURNISSEUR: { expediteur: 'Le fournisseur', service: 'Service commercial — conditions générales' },
  GRAND_COMPTE: { expediteur: 'Le client grand compte', service: 'Direction des achats — référencement' },
  INTERVIEW: { expediteur: 'La journaliste', service: 'Rédaction — cellule investigation' },
}

const TITRES: Record<TypeNegociation, string> = {
  PRET: 'Négociation d’un prêt bancaire professionnel',
  NAO: 'Négociation annuelle obligatoire — séance',
  TERM_SHEET: 'Négociation de la term sheet',
  FOURNISSEUR: 'Renégociation des conditions fournisseur',
  GRAND_COMPTE: 'Contrat cadre — conditions du grand compte',
  INTERVIEW: 'Interview — questions-réponses avant publication',
}

function nombreOuZero(texte: string): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : 0
}

function clampAffichage(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur))
}

/** Résumé de PRÉSENTATION de l'issue sur la table — les montants sont ceux, déjà clampés,
 * de la session (le turnResolver re-clampe encore, R2). */
export function ligneIssue(issue: IssueNegociation): string {
  if (issue.demandePret !== undefined) {
    const { montant, dureeMois, tauxAnnuel } = issue.demandePret
    return (
      `Prêt bancaire — ${FORMAT_EURO.format(montant)} sur ${dureeMois} mois` +
      (tauxAnnuel !== undefined ? ` au taux de ${pourcentage(tauxAnnuel)}` : '')
    )
  }
  if (issue.propositionNAO !== undefined) {
    return (
      `Proposition NAO — ${pourcentage(issue.propositionNAO.augmentation)} et ` +
      `${FORMAT_EURO.format(issue.propositionNAO.prime)} de prime par ETP`
    )
  }
  if (issue.leveeDeFonds !== undefined) {
    return (
      `Levée de fonds — ${FORMAT_EURO.format(issue.leveeDeFonds.montant)} à ` +
      `${FORMAT_EURO.format(issue.leveeDeFonds.preMoney)} pré-money`
    )
  }
  if (issue.accordFournisseur !== undefined) {
    return (
      `Accord fournisseur — remise de ${pourcentage(issue.accordFournisseur.remisePct)}, ` +
      `règlement à ${issue.accordFournisseur.delaiPaiementJours} jours (12 mois)`
    )
  }
  if (issue.contratGrandCompte !== undefined) {
    return (
      `Contrat grand compte — remise exigée de ${pourcentage(issue.contratGrandCompte.remiseExigeePct)}, ` +
      `paiement à ${issue.contratGrandCompte.delaiPaiementJours} jours (12 mois)`
    )
  }
  if (issue.reponseInterview !== undefined) {
    const delta = issue.reponseInterview.deltaReputation
    const signe = delta > 0 ? '+' : ''
    return `Interview — impact réputation : ${signe}${delta.toLocaleString('fr-FR')} étoile`
  }
  return 'Proposition sur la table'
}

const CHAMP = 'chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte'

/** Formulaire de réponse borné, par type de négociation — les bornes affichées sont celles
 * FIGÉES à l'ouverture de la session (bornes moteur). */
function FormulaireReponse({
  session,
  envoiEnCours,
  onEnvoyer,
}: {
  session: SessionNegociation
  envoiEnCours: boolean
  onEnvoyer: (reponse: ReponseJoueurNegociation) => void
}) {
  const d = session.donnees
  const [texte, setTexte] = useState('')
  const [champ1, setChamp1] = useState(() => {
    switch (d.type) {
      case 'PRET':
        return String(d.demande.montant)
      case 'NAO':
        return String(d.proposition.augmentation)
      case 'TERM_SHEET':
        return String(d.demande.preMoney)
      case 'FOURNISSEUR':
        return String(d.demande.remiseDemandeePct)
      default:
        return ''
    }
  })
  const [champ2, setChamp2] = useState(() => {
    switch (d.type) {
      case 'PRET':
        return String(d.demande.dureeMois)
      case 'NAO':
        return String(d.proposition.prime)
      case 'FOURNISSEUR':
        return String(d.demande.delaiDemandeJours)
      default:
        return ''
    }
  })

  function envoyer(): void {
    const reponse: ReponseJoueurNegociation = {}
    if (texte.trim().length > 0) reponse.texte = texte.trim()
    let ajustement: ReponseJoueurNegociation['ajustement'] | null = null
    switch (d.type) {
      case 'PRET':
        ajustement = {
          type: 'PRET',
          demande: {
            montant: clampAffichage(nombreOuZero(champ1), 0, d.bornes.montantMax),
            dureeMois: clampAffichage(
              nombreOuZero(champ2),
              d.bornes.dureeMoisMin,
              d.bornes.dureeMoisMax,
            ),
          },
        }
        break
      case 'NAO':
        ajustement = {
          type: 'NAO',
          proposition: {
            augmentation: clampAffichage(
              nombreOuZero(champ1),
              d.bornes.augmentationMin,
              d.bornes.augmentationMax,
            ),
            prime: clampAffichage(nombreOuZero(champ2), 0, d.bornes.primeMax),
          },
        }
        break
      case 'TERM_SHEET':
        ajustement = {
          type: 'TERM_SHEET',
          demande: {
            montant: d.demande.montant,
            preMoney: clampAffichage(nombreOuZero(champ1), d.bornes.valoPreMin, d.bornes.valoPreMax),
          },
        }
        break
      case 'FOURNISSEUR':
        ajustement = {
          type: 'FOURNISSEUR',
          demande: {
            remiseDemandeePct: clampAffichage(nombreOuZero(champ1), 0, d.bornes.remiseMaxPct),
            delaiDemandeJours: clampAffichage(
              nombreOuZero(champ2),
              d.bornes.delaiPaiementMinJours,
              d.bornes.delaiPaiementMaxJours,
            ),
          },
        }
        break
      default:
        break // GRAND_COMPTE et INTERVIEW : le texte seul fait la réponse.
    }
    if (ajustement != null) reponse.ajustement = ajustement
    onEnvoyer(reponse)
    setTexte('')
  }

  return (
    <div className="flex flex-col gap-3 border-t border-dashed border-trait pt-3">
      {d.type === 'PRET' && (
        <div className="flex flex-col gap-2">
          <p className="text-sm opacity-75">
            La banque prête au plus <MontantEuro montant={d.bornes.montantMax} className="text-sm" /> ;
            taux entre {pourcentage(d.bornes.tauxAnnuelMin)} et {pourcentage(d.bornes.tauxAnnuelMax)} —
            fourchette figée à l'ouverture du dossier.
          </p>
          <label htmlFor="nego-montant" className="text-sm opacity-85">
            Montant sollicité (€)
          </label>
          <input id="nego-montant" type="number" inputMode="decimal" min={0} step="any"
            value={champ1} onChange={(e) => setChamp1(e.target.value)} className={CHAMP} />
          <label htmlFor="nego-duree" className="text-sm opacity-85">
            Durée (mois) — de {d.bornes.dureeMoisMin} à {d.bornes.dureeMoisMax}
          </label>
          <input id="nego-duree" type="number" inputMode="numeric" min={d.bornes.dureeMoisMin}
            max={d.bornes.dureeMoisMax} step={1} value={champ2}
            onChange={(e) => setChamp2(e.target.value)} className={CHAMP} />
        </div>
      )}
      {d.type === 'NAO' && (
        <div className="flex flex-col gap-2">
          <p className="text-sm opacity-75">
            Fourchette sur la table : augmentation de {pourcentage(d.bornes.augmentationMin)} à{' '}
            {pourcentage(d.bornes.augmentationMax)}, prime jusqu'à{' '}
            <MontantEuro montant={d.bornes.primeMax} className="text-sm" /> par ETP.
          </p>
          <label htmlFor="nego-augmentation" className="text-sm opacity-85">
            Augmentation générale proposée (fraction, ex. 0,02)
          </label>
          <input id="nego-augmentation" type="number" inputMode="decimal" min={0} step="any"
            value={champ1} onChange={(e) => setChamp1(e.target.value)} className={CHAMP} />
          <label htmlFor="nego-prime" className="text-sm opacity-85">
            Prime par ETP (€)
          </label>
          <input id="nego-prime" type="number" inputMode="decimal" min={0} step="any"
            value={champ2} onChange={(e) => setChamp2(e.target.value)} className={CHAMP} />
        </div>
      )}
      {d.type === 'TERM_SHEET' && (
        <div className="flex flex-col gap-2">
          <p className="text-sm opacity-75">
            Ticket de <MontantEuro montant={d.demande.montant} className="text-sm" /> (fixé à
            l'ouverture) — valorisation pré-money négociable entre{' '}
            <MontantEuro montant={d.bornes.valoPreMin} className="text-sm" /> et{' '}
            <MontantEuro montant={d.bornes.valoPreMax} className="text-sm" />.
          </p>
          <label htmlFor="nego-premoney" className="text-sm opacity-85">
            Valorisation pré-money proposée (€)
          </label>
          <input id="nego-premoney" type="number" inputMode="decimal" min={0} step="any"
            value={champ1} onChange={(e) => setChamp1(e.target.value)} className={CHAMP} />
        </div>
      )}
      {d.type === 'FOURNISSEUR' && (
        <div className="flex flex-col gap-2">
          <p className="text-sm opacity-75">
            Remise négociable jusqu'à {pourcentage(d.bornes.remiseMaxPct)} ; délai de règlement
            plafonné à {d.bornes.delaiPaiementMaxJours} jours — le maximum légal, aucun
            fournisseur du jeu ne signe hors la loi.
          </p>
          <label htmlFor="nego-remise" className="text-sm opacity-85">
            Remise demandée (fraction, ex. 0,05)
          </label>
          <input id="nego-remise" type="number" inputMode="decimal" min={0} step="any"
            value={champ1} onChange={(e) => setChamp1(e.target.value)} className={CHAMP} />
          <label htmlFor="nego-delai" className="text-sm opacity-85">
            Délai de paiement demandé (jours)
          </label>
          <input id="nego-delai" type="number" inputMode="numeric" min={0} step={1}
            value={champ2} onChange={(e) => setChamp2(e.target.value)} className={CHAMP} />
        </div>
      )}

      <label htmlFor="nego-texte" className="text-sm opacity-85">
        {d.type === 'INTERVIEW'
          ? 'Votre réponse à la question — chaque mot peut se retrouver entre guillemets'
          : 'Un mot d’accompagnement (facultatif)'}
      </label>
      <textarea
        id="nego-texte"
        rows={2}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        className="w-full border-2 border-texte bg-carte px-2 py-1.5 font-corps text-sm text-texte"
      />

      <Bouton
        variante="primaire"
        onClick={envoyer}
        disabled={envoiEnCours}
        aria-busy={envoiEnCours}
        className="self-start text-sm"
      >
        {envoiEnCours ? 'Réponse en cours d’acheminement…' : 'Envoyer la réponse'}
      </Bouton>
    </div>
  )
}

export interface SalleNegociationProps {
  /** Empile l'issue clampée au parapheur de direction du cockpit (signature à la clôture). */
  onSignerIssue: (issue: IssueNegociation) => void
}

export function SalleNegociation({ onSignerIssue }: SalleNegociationProps) {
  const session = useGameStore((s) => s.negociation)
  const ia = useGameStore((s) => s.ia)
  const repondreNegociation = useGameStore((s) => s.repondreNegociation)
  const fermerNegociation = useGameStore((s) => s.fermerNegociation)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)

  if (session === null) return null
  const enTete = EN_TETES[session.donnees.type]

  async function envoyer(reponse: ReponseJoueurNegociation): Promise<void> {
    setEnvoiEnCours(true)
    try {
      await repondreNegociation(reponse)
    } finally {
      setEnvoiEnCours(false)
    }
  }

  function signer(): void {
    if (session?.issue == null) return
    onSignerIssue(session.issue)
    fermerNegociation()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-nuit/70 p-4"
      onClick={fermerNegociation}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-salle-negociation"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') fermerNegociation()
        }}
        className="max-h-full w-full max-w-lg overflow-y-auto border-2 border-texte bg-fond p-4 text-texte shadow-[0.5rem_0.5rem_0_var(--color-ombre)]"
      >
        <header className="mb-3 flex items-start justify-between gap-3 border-b border-dashed border-trait pb-2">
          <div>
            <p className="libelle-cerfa text-xs opacity-75">{enTete.service}</p>
            <p className="font-display text-base font-bold">{enTete.expediteur}</p>
            <h2 id="titre-salle-negociation" className="mt-1 font-corps text-base font-bold">
              <span className="font-normal opacity-75">Objet : </span>
              <span className="surligne">{TITRES[session.donnees.type]}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={fermerNegociation}
            aria-label="Mettre fin à l'entretien"
            autoFocus
            className="shrink-0 border-2 border-texte px-2 py-0.5 font-display font-bold hover:bg-texte/10"
          >
            ✕
          </button>
        </header>

        <p className="mb-2 text-sm opacity-75">
          <span className="libelle-cerfa font-semibold">Échanges restants : </span>
          <span className="chiffres" data-testid="echanges-restants">
            {session.echangesRestants}
          </span>
          {session.terminee && !session.accord && (
            <span> — l'entretien est clos ; ce qui est sur la table le reste.</span>
          )}
        </p>

        <ul className="flex flex-col gap-2" aria-label="Échanges de la négociation">
          {session.messages.map((message, index) => (
            <li
              key={index}
              className={`max-w-[92%] border p-2 text-sm leading-relaxed ${
                message.auteur === 'PERSONA'
                  ? 'self-start border-trait bg-carte'
                  : 'self-end border-marianne bg-marianne/10'
              }`}
            >
              <p className="libelle-cerfa text-xs font-semibold opacity-75">
                {message.auteur === 'PERSONA' ? enTete.expediteur : 'Vous'}
              </p>
              <p className="whitespace-pre-line">{message.texte}</p>
            </li>
          ))}
        </ul>

        {session.issue !== null && (
          <div
            className="mt-3 flex flex-col gap-2 border-2 border-double border-marianne p-3"
            data-testid="issue-negociation"
          >
            <p className="text-sm">
              <span
                className={`mr-2 inline-block rotate-[-3deg] whitespace-nowrap border-2 border-double px-1.5 py-0.5 font-display text-xs font-extrabold tracking-[0.12em] ${
                  session.accord ? 'border-valide text-valide' : 'border-marianne text-marianne'
                }`}
              >
                {session.accord ? 'ACCORDÉ' : 'SUR LA TABLE'}
              </span>
              {ligneIssue(session.issue)}
            </p>
            <Bouton variante="primaire" onClick={signer} className="self-start text-sm">
              Signer au parapheur
            </Bouton>
            <p className="text-sm opacity-70">
              La signature part au parapheur de direction — le moteur appliquera (et re-bornera)
              la décision à la clôture du mois.
            </p>
          </div>
        )}

        {!session.terminee && (
          <FormulaireReponse
            key={session.messages.length}
            session={session}
            envoiEnCours={envoiEnCours}
            onEnvoyer={(reponse) => void envoyer(reponse)}
          />
        )}

        <footer className="mt-3 border-t border-dashed border-trait pt-2">
          <JaugeIA providerActif={ia.providerActif} enFallback={ia.enFallback} />
        </footer>
      </div>
    </div>
  )
}
