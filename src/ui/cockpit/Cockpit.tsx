// LE COCKPIT — l'écran de jeu principal : bandeau KPI collant, bannette du courrier,
// rapport du mois, échéancier, relevé de trésorerie, panneau des décisions et bouton
// « FIN DU MOIS ». Mobile-first : une colonne ≤ 640 px, trois zones en desktop.
// Dès l'acte III (acteCourant ≥ 3), un onglet « Direction » s'ouvre : organigramme,
// politiques de délégation, dialogue NAO et table de capitalisation. Dès qu'un GROUPE existe
// (etat.groupe), un onglet « Groupe » s'ajoute : holding & filiales, pipeline M&A, dette LBO,
// consolidation et bannière de procédure collective. Dès qu'une FILIALE ÉTRANGÈRE existe OU
// que la société est COTÉE (acte V), un onglet « Monde » s'ajoute : carte du monde des
// implantations, carte Bourse, conformité mondiale (Pilier 2 / CBAM / prix de transfert) et
// implantation à l'étranger — et la bannière d'OPA hostile surplombe tout pendant l'offre.
// Les décisions de direction, de groupe et de monde s'empilent dans un PARAPHEUR local et
// partent avec la clôture du mois.
// Toute donnée affichée vient de l'état ou des fonctions PURES du moteur (projectionTreso,
// echeancesDuMois, calculerBFR, acteCourant, ratioDetteNetteEbitda…) — l'UI n'invente ni ne
// recalcule rien (R1/R2).

import { Suspense, lazy, useEffect, useState } from 'react'
import type { ContexteNegociation, IssueNegociation } from '../../ai/negociation'
import { ARCHETYPES } from '../../data/archetypes'
import type { CodexId } from '../../data/codex'
import { COUNTRIES_2026 } from '../../data/countries2026'
import { capTableInitiale } from '../../engine/finance/equity'
import { calculerBFR, projectionTreso } from '../../engine/finance/bfr'
import { echeancesDuMois } from '../../engine/finance/cashflow'
import { ratioDetteNetteEbitda } from '../../engine/finance/consolidation'
import type { Politiques } from '../../engine/org/policies'
import { acteCourant, effectifTotal, filialeEtrangerePresente } from '../../engine/sim/acte'
import type { DecisionsMensuelles, EtatPartie } from '../../engine/sim/state'
import { useGameStore } from '../../store/gameStore'
import { Codex } from '../ecrans/Codex'
import { GestionSauvegardes } from '../ecrans/GestionSauvegardes'
import { BandeauKPI } from './BandeauKPI'
import { Bannette } from './Bannette'
import { BanniereOPA } from './BanniereOPA'
import { BanniereProcedure } from './BanniereProcedure'
import { CapTableVue } from './CapTableVue'
import { CarteBourse } from './CarteBourse'
import { CarteMonde } from './CarteMonde'
import { ConsolidationVue } from './ConsolidationVue'
import { CovenantLBO } from './CovenantLBO'
import { CreationHolding } from './CreationHolding'
import { DialogueNAO } from './DialogueNAO'
import { Echeancier } from './Echeancier'
import { GardeFouCloture } from './GardeFouCloture'
import { HoldingFiliales } from './HoldingFiliales'
import { ImplantationEtrangere } from './ImplantationEtrangere'
import { Organigramme, LIBELLES_POSTES } from './Organigramme'
import { PanneauDecisions } from './PanneauDecisions'
import {
  ParapheurDeclaratif,
  declarationsEnAttenteDeSignature,
  plisAffichesAuParapheur,
} from './ParapheurDeclaratif'
import { PipelineMA } from './PipelineMA'
import { PolitiquesDelegation } from './PolitiquesDelegation'
import { RapportDuMois } from './RapportDuMois'
import { ReglementationMondiale } from './ReglementationMondiale'
import { SalleNegociation } from './SalleNegociation'
import { FORMAT_EURO, pourcentage } from './formats'
import { Carte } from '../composants/Carte'
import { JaugeIA } from '../composants/JaugeIA'

// Import différé : le relevé embarque recharts/d3 (chunk « graphiques », ~105 kB gzip) —
// le sortir du chemin critique accélère la première peinture de tous les écrans. Le gabarit
// d'attente réserve le cadre (même Carte), le chunk est précaché par la PWA dès la 1re visite.
const GraphiqueTreso = lazy(() =>
  import('./GraphiqueTreso').then((m) => ({ default: m.GraphiqueTreso })),
)

const NB_MOIS_PROJECTION = 3
/** Défauts d'affichage du formulaire d'embauche si l'archétype est introuvable (design UI). */
const POSTE_EMBAUCHE_DEFAUT = 'Employé polyvalent'
const BRUT_EMBAUCHE_SECOURS = 2_000
/** Climat social affiché quand l'état ne le porte pas encore — défaut documenté du contrat
 *  d'état (state.ts : « absent = défaut 70 »), constante de design, pas une valeur légale. */
const CLIMAT_SOCIAL_DEFAUT_AFFICHAGE = 70
/** Part de CA marketing proposée par défaut dans le volet politiques (design UI). */
const MARKETING_PCT_DEFAUT = 0.05

type Onglet = 'GUICHET' | 'DIRECTION' | 'GROUPE' | 'MONDE'

/** Le parapheur de direction : les décisions d'actes III-V en attente de la clôture du mois,
 *  plus les issues des salles de négociation (P7 — déjà clampées, le moteur re-clampe). */
type DecisionsDirection = Pick<
  DecisionsMensuelles,
  | 'demandePret'
  | 'accordFournisseur'
  | 'contratGrandCompte'
  | 'reponseInterview'
  | 'embaucheDirecteur'
  | 'politiques'
  | 'delegationActive'
  | 'propositionNAO'
  | 'leveeDeFonds'
  | 'creerHolding'
  | 'opterIntegrationFiscale'
  | 'verserManagementFees'
  | 'remonterDividende'
  | 'lancerDueDiligence'
  | 'faireOffre'
  | 'monterLBO'
  | 'demanderWaiver'
  | 'ouvrirProcedure'
  | 'mandatExpertComptable'
  | 'creerFilialeEtrangere'
  | 'entrerEnBourse'
  | 'reponseProfitWarning'
  | 'rachatActionsDefense'
  | 'chevalierBlanc'
>

/** Défauts d'affichage du volet politiques quand l'état n'en porte pas encore (design UI). */
function politiquesParDefaut(etat: EtatPartie): Politiques {
  return {
    pricing: 'MARCHE',
    recrutementCibleETP: Math.round(effectifTotal(etat)),
    marketingPctCA: MARKETING_PCT_DEFAUT,
    distributionDividendes: 'AUCUNE',
  }
}

/** Récapitulatif du parapheur — libellés de présentation des décisions en attente.
 *  L'état ne sert qu'à résoudre les NOMS des filiales et cibles (pure présentation). */
function lignesParapheur(direction: DecisionsDirection, etat: EtatPartie): string[] {
  const nomFiliale = (id: string): string =>
    etat.groupe?.filiales.find((f) => f.id === id)?.nom ?? id
  const nomCible = (id: string): string => etat.ciblesMA?.find((c) => c.id === id)?.nom ?? id

  const lignes: string[] = []
  if (direction.demandePret !== undefined) {
    lignes.push(
      `Prêt négocié — ${FORMAT_EURO.format(direction.demandePret.montant)} sur ` +
        `${direction.demandePret.dureeMois} mois` +
        (direction.demandePret.tauxAnnuel !== undefined
          ? ` à ${pourcentage(direction.demandePret.tauxAnnuel)}`
          : ''),
    )
  }
  if (direction.accordFournisseur !== undefined) {
    lignes.push(
      `Accord fournisseur — remise ${pourcentage(direction.accordFournisseur.remisePct)}, ` +
        `règlement à ${direction.accordFournisseur.delaiPaiementJours} jours`,
    )
  }
  if (direction.contratGrandCompte !== undefined) {
    lignes.push(
      `Contrat grand compte — remise ${pourcentage(direction.contratGrandCompte.remiseExigeePct)}, ` +
        `paiement à ${direction.contratGrandCompte.delaiPaiementJours} jours`,
    )
  }
  if (direction.reponseInterview !== undefined) {
    const delta = direction.reponseInterview.deltaReputation
    lignes.push(
      `Interview accordée — réputation ${delta > 0 ? '+' : ''}${delta.toLocaleString('fr-FR')} étoile`,
    )
  }
  if (direction.embaucheDirecteur !== undefined) {
    lignes.push(`Recrutement — ${LIBELLES_POSTES[direction.embaucheDirecteur.poste]}`)
  }
  if (direction.politiques !== undefined || direction.delegationActive !== undefined) {
    lignes.push(
      `Politiques de délégation — exécution ${direction.delegationActive === true ? 'déléguée' : 'reprise en main'}`,
    )
  }
  if (direction.propositionNAO !== undefined) {
    lignes.push(
      `Proposition NAO — ${pourcentage(direction.propositionNAO.augmentation)} et ` +
        `${Math.round(direction.propositionNAO.prime).toLocaleString('fr-FR')} € de prime`,
    )
  }
  if (direction.leveeDeFonds !== undefined) {
    lignes.push(`Levée de fonds — ${FORMAT_EURO.format(direction.leveeDeFonds.montant)}`)
  }
  if (direction.creerHolding === true) {
    lignes.push('Constitution de la holding — apport-cession (art. 150-0 B ter)')
  }
  if (direction.opterIntegrationFiscale === true) {
    lignes.push("Option pour l'intégration fiscale — engagement de 5 exercices")
  }
  if (direction.verserManagementFees !== undefined) {
    lignes.push(
      `Management fees — ${FORMAT_EURO.format(direction.verserManagementFees.montant)}/mois ` +
        `(${nomFiliale(direction.verserManagementFees.filialeId)})`,
    )
  }
  if (direction.remonterDividende !== undefined) {
    lignes.push(
      `Dividende à remonter — ${FORMAT_EURO.format(direction.remonterDividende.montant)} ` +
        `(${nomFiliale(direction.remonterDividende.filialeId)})`,
    )
  }
  if (direction.lancerDueDiligence !== undefined) {
    lignes.push(
      `Due diligence — ${nomCible(direction.lancerDueDiligence.cibleId)} ` +
        `(budget ${FORMAT_EURO.format(direction.lancerDueDiligence.budget)})`,
    )
  }
  if (direction.faireOffre !== undefined) {
    lignes.push(
      `Offre ferme — ${nomCible(direction.faireOffre.cibleId)} : ` +
        `${FORMAT_EURO.format(direction.faireOffre.montant)}` +
        (direction.faireOffre.earnOutPct !== undefined
          ? ` (earn-out ${Math.round(direction.faireOffre.earnOutPct * 100)} %)`
          : ''),
    )
  }
  if (direction.monterLBO !== undefined) {
    lignes.push(
      `Financement LBO — levier ${direction.monterLBO.levier.toLocaleString('fr-FR')} × EBITDA`,
    )
  }
  if (direction.demanderWaiver === true) {
    lignes.push('Waiver de covenant — demande au pool bancaire')
  }
  if (direction.ouvrirProcedure === true) {
    lignes.push("Dépôt de bilan — ouverture d'un redressement judiciaire")
  }
  if (direction.mandatExpertComptable !== undefined) {
    lignes.push(
      direction.mandatExpertComptable
        ? 'Mandat expert-comptable — souscription'
        : 'Mandat expert-comptable — résiliation',
    )
  }
  if (direction.creerFilialeEtrangere !== undefined) {
    lignes.push(
      `Filiale étrangère — ${COUNTRIES_2026[direction.creerFilialeEtrangere.pays].nom} ` +
        `(dotation ${FORMAT_EURO.format(direction.creerFilialeEtrangere.capital)})`,
    )
  }
  if (direction.entrerEnBourse !== undefined) {
    lignes.push(
      `Introduction en bourse — ${FORMAT_EURO.format(direction.entrerEnBourse.montantLeve)} ` +
        `d'augmentation de capital`,
    )
  }
  if (direction.reponseProfitWarning !== undefined) {
    lignes.push(
      direction.reponseProfitWarning === 'COMMUNIQUER'
        ? 'Avertissement sur résultats — publication au marché'
        : 'Avertissement sur résultats — silence assumé',
    )
  }
  if (direction.rachatActionsDefense !== undefined) {
    lignes.push(
      `Défense anti-OPA — rachat d'actions (${FORMAT_EURO.format(direction.rachatActionsDefense.montant)})`,
    )
  }
  if (direction.chevalierBlanc === true) {
    lignes.push('Défense anti-OPA — appel à un chevalier blanc')
  }
  return lignes
}

export function Cockpit() {
  const etat = useGameStore((s) => s.etat)
  const dernierRapport = useGameStore((s) => s.dernierRapport)
  const reponsesEnAttente = useGameStore((s) => s.reponsesEnAttente)
  const signaturesEnAttente = useGameStore((s) => s.signaturesEnAttente)
  const finDuMois = useGameStore((s) => s.finDuMois)
  const repondreEvenement = useGameStore((s) => s.repondreEvenement)
  const signerDeclaration = useGameStore((s) => s.signerDeclaration)
  const quitterVersAccueil = useGameStore((s) => s.quitterVersAccueil)
  const negociation = useGameStore((s) => s.negociation)
  const ouvrirNegociation = useGameStore((s) => s.ouvrirNegociation)
  const ia = useGameStore((s) => s.ia)
  const signalerTutoriel = useGameStore((s) => s.signalerTutoriel)
  const etapeTutorielOuverte = useGameStore((s) => s.tutorielEtapeAffichee)
  const [registreOuvert, setRegistreOuvert] = useState(false)
  const [onglet, setOnglet] = useState<Onglet>('GUICHET')
  const [direction, setDirection] = useState<DecisionsDirection>({})
  /** Décisions retenues par le garde-fou de clôture (REALISTE) en attente de confirmation. */
  const [clotureRetenue, setClotureRetenue] = useState<DecisionsMensuelles | null>(null)
  /** Codex « Permis d'entreprendre » : null = fermé, sinon la fiche à ouvrir (null = liste). */
  const [codex, setCodex] = useState<{ fiche: CodexId | null } | null>(null)

  // P8 — signaux du tutoriel côté UI : chaque « première fois » VISIBLE au cockpit est
  // signalée dans l'ordre pédagogique de la séquence. signalerTutoriel est un no-op hors
  // DECOUVERTE, tutoriel fait ou bulle déjà ouverte — le premier signal applicable ouvre sa
  // bulle, les suivants retombent et seront retentés à la fermeture de l'étape (l'effet se
  // rejoue quand `tutorielEtapeAffichee` change). Aucun montant, aucune règle : des moments.
  useEffect(() => {
    if (etat === null) return
    signalerTutoriel('PREMIERE_BANNETTE')
    if (plisAffichesAuParapheur(etat).length > 0) signalerTutoriel('PREMIER_PARAPHEUR')
    if (echeancesDuMois(etat).some((echeance) => echeance.type === 'URSSAF')) {
      signalerTutoriel('PREMIERE_ECHEANCE_URSSAF')
    }
    signalerTutoriel('PREMIERE_FIN_DE_MOIS')
    // Renforts des auto-signaux du store (retombés si une bulle était ouverte à la clôture).
    if (dernierRapport !== null) signalerTutoriel('PREMIER_RAPPORT')
    if (etat.evenementsEnAttente.length > 0) signalerTutoriel('PREMIER_EVENEMENT')
    if (dernierRapport?.saviezVous !== undefined) signalerTutoriel('PREMIER_SAVIEZ_VOUS')
  }, [etat, dernierRapport, etapeTutorielOuverte, signalerTutoriel])

  if (etat === null) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 bg-fond px-4 text-texte">
        <p className="text-center">
          Aucun dossier ouvert au guichet. Le cockpit reste éteint tant que rien n'est déposé.
        </p>
        <button
          type="button"
          onClick={quitterVersAccueil}
          className="libelle-cerfa border-2 border-texte px-3 py-1.5 font-semibold hover:bg-texte/10"
        >
          Retourner à l'accueil
        </button>
      </main>
    )
  }

  const archetype = ARCHETYPES[etat.entreprise.archetypeId]
  const echeances = echeancesDuMois(etat)
  const projection = projectionTreso(etat, NB_MOIS_PROJECTION)
  const bfr = calculerBFR(etat)
  const acte = acteCourant(etat)
  const groupeVisible = etat.groupe !== undefined
  // Gating de l'onglet Monde (spec acte V) : une filiale hors de France OU la cotation —
  // les deux prédicats viennent du moteur (filialeEtrangerePresente, état bourse).
  const mondeVisible = filialeEtrangerePresente(etat) || etat.bourse !== undefined
  const ongletActif: Onglet =
    onglet === 'MONDE' && mondeVisible
      ? 'MONDE'
      : onglet === 'GROUPE' && groupeVisible
        ? 'GROUPE'
        : onglet === 'DIRECTION' && acte >= 3
          ? 'DIRECTION'
          : 'GUICHET'
  const parapheur = lignesParapheur(direction, etat)
  // Ratio du covenant : fonction PURE du moteur appliquée aux comptes consolidés du dernier
  // rapport (même convention que le turnResolver) — jamais persisté, peut valoir +Infinity.
  const consoDernierRapport = dernierRapport?.consolidation ?? null
  const ratioCovenant =
    consoDernierRapport !== null ? ratioDetteNetteEbitda(consoDernierRapport) : null
  // Plis signables non couverts par le buffer (fonction de présentation adossée au moteur,
  // vide dès que l'auto-signature est active) : badge FIN DU MOIS + garde-fou de clôture.
  const declarationsNonSignees = declarationsEnAttenteDeSignature(etat, signaturesEnAttente)
  const manquantesGardeFou = declarationsNonSignees.filter((decl) => decl.type !== 'PIEGE')
  const difficulteRun = etat.meta.difficulte

  async function cloturer(decisions: DecisionsMensuelles): Promise<void> {
    // Le parapheur de direction part avec les décisions du guichet, puis se vide.
    const fusion = { ...decisions, ...direction }
    // Garde-fou de clôture (§5.2) : REALISTE uniquement — DECOUVERTE auto-signe (sans objet),
    // CAUCHEMAR clôture sans confirmation (le badge est la seule alerte, c'est le mode).
    if (difficulteRun === 'REALISTE' && manquantesGardeFou.length > 0) {
      setClotureRetenue(fusion)
      return
    }
    await finDuMois(fusion)
    setDirection({})
  }

  async function cloturerQuandMeme(): Promise<void> {
    if (clotureRetenue === null) return
    const decisions = clotureRetenue
    setClotureRetenue(null)
    await finDuMois(decisions)
    setDirection({})
  }

  /** Ouvre une salle de négociation (session IA du store) — un refus du moteur (NAO absente,
   *  ticket d'IPO…) est logué, jamais fatal : le guichet classique reste ouvert. */
  function negocier(contexte: ContexteNegociation): void {
    ouvrirNegociation(contexte).catch((erreur: unknown) => {
      console.warn('Négociation refusée à l’ouverture.', erreur)
    })
  }

  /** L'issue clampée d'une négociation part au parapheur de direction. */
  function signerIssueNegociee(issue: IssueNegociation): void {
    setDirection((d) => ({ ...d, ...issue }))
  }

  // Un focal par écran (P1) : l'onglet actif seul porte l'aplat Marianne, les autres
  // reculent (trait discret, pas de bordure encre).
  const classeOnglet = (actif: boolean): string =>
    `libelle-cerfa border px-4 py-2 text-sm font-semibold ${
      actif
        ? 'border-marianne bg-marianne text-white'
        : 'border-trait bg-carte text-texte hover:bg-texte/10'
    }`

  // Carte Bourse et implantation à l'étranger : rendues dans l'onglet Monde dès qu'il existe,
  // sinon dans l'onglet Groupe (le point d'entrée acte V doit précéder l'onglet qu'il ouvre).
  const carteBourse = (
    <CarteBourse
      etat={etat}
      rapport={dernierRapport}
      ipoEnAttente={direction.entrerEnBourse ?? null}
      reponsePWEnAttente={direction.reponseProfitWarning ?? null}
      onEntrer={(demande) => setDirection((d) => ({ ...d, entrerEnBourse: demande }))}
      onAnnulerEntree={() =>
        setDirection(({ entrerEnBourse: _retire, ...reste }) => reste)
      }
      onRepondrePW={(reponse) =>
        setDirection((d) => ({ ...d, reponseProfitWarning: reponse }))
      }
      onAnnulerPW={() =>
        setDirection(({ reponseProfitWarning: _retire, ...reste }) => reste)
      }
    />
  )
  const implantationEtrangere =
    etat.groupe?.holdingCreee === true ? (
      <ImplantationEtrangere
        etat={etat}
        enAttente={direction.creerFilialeEtrangere ?? null}
        onImplanter={(demande) =>
          setDirection((d) => ({ ...d, creerFilialeEtrangere: demande }))
        }
        onAnnuler={() =>
          setDirection(({ creerFilialeEtrangere: _retire, ...reste }) => reste)
        }
      />
    ) : null

  return (
    <div className="min-h-screen bg-fond text-texte">
      <BandeauKPI
        moisCalendaire={etat.meta.moisCalendaire}
        annee={etat.meta.annee}
        moisDeJeu={etat.meta.mois}
        treso={etat.treso}
        projection3Mois={projection}
        caDuMois={dernierRapport?.caFacture ?? null}
        reputation={etat.entreprise.reputation}
        energie={etat.fondateur.energie}
        scoreLegalite={etat.scoreLegalite}
        direction={
          acte >= 3
            ? {
                masseSalarialeAnnee: etat.compteurs.masseSalarialeAnnee ?? 0,
                caFactureAnnee: etat.compteurs.caFactureAnnee,
                climatSocial: etat.climatSocial ?? CLIMAT_SOCIAL_DEFAUT_AFFICHAGE,
              }
            : null
        }
        onOuvrirSauvegardes={() => setRegistreOuvert(true)}
        onOuvrirCodex={() => setCodex({ fiche: null })}
      />

      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-4 px-4 py-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          {etat.opaEnCours !== undefined && (
            <BanniereOPA
              opa={etat.opaEnCours}
              reputation={etat.entreprise.reputation}
              treso={etat.treso}
              moisCourant={etat.meta.mois}
              alertes={(dernierRapport?.alertes ?? []).filter((alerte) =>
                /OPA|initiateur|[Cc]hevalier/.test(alerte),
              )}
              rachatEnAttente={direction.rachatActionsDefense ?? null}
              chevalierEnAttente={direction.chevalierBlanc === true}
              onRacheter={(demande) =>
                setDirection((d) => ({ ...d, rachatActionsDefense: demande }))
              }
              onAnnulerRachat={() =>
                setDirection(({ rachatActionsDefense: _retire, ...reste }) => reste)
              }
              onChevalier={() => setDirection((d) => ({ ...d, chevalierBlanc: true }))}
              onAnnulerChevalier={() =>
                setDirection(({ chevalierBlanc: _retire, ...reste }) => reste)
              }
            />
          )}
          {acte >= 3 && (
            <div role="tablist" aria-label="Volets du cockpit" className="flex flex-wrap gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={ongletActif === 'GUICHET'}
                onClick={() => setOnglet('GUICHET')}
                className={classeOnglet(ongletActif === 'GUICHET')}
              >
                Guichet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={ongletActif === 'DIRECTION'}
                onClick={() => setOnglet('DIRECTION')}
                className={classeOnglet(ongletActif === 'DIRECTION')}
              >
                Direction
              </button>
              {groupeVisible && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={ongletActif === 'GROUPE'}
                  onClick={() => setOnglet('GROUPE')}
                  className={classeOnglet(ongletActif === 'GROUPE')}
                >
                  Groupe
                </button>
              )}
              {mondeVisible && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={ongletActif === 'MONDE'}
                  onClick={() => setOnglet('MONDE')}
                  className={classeOnglet(ongletActif === 'MONDE')}
                >
                  Monde
                </button>
              )}
            </div>
          )}

          {ongletActif === 'GUICHET' ? (
            <>
              <Bannette
                attentes={etat.evenementsEnAttente}
                reponses={reponsesEnAttente}
                onRepondre={repondreEvenement}
                noteEC={dernierRapport?.guichet?.noteEC ?? null}
                saviezVousId={dernierRapport?.saviezVous ?? null}
                onOuvrirCodex={(ficheId) => setCodex({ fiche: ficheId })}
                onNegocierInterview={(_evenementId, sujet) =>
                  negocier({ type: 'INTERVIEW', sujet })
                }
              />
              <ParapheurDeclaratif
                etat={etat}
                signatures={signaturesEnAttente}
                onSigner={signerDeclaration}
                mandatEnAttente={direction.mandatExpertComptable ?? null}
                onDemanderMandat={(souscrire) =>
                  setDirection((d) => ({ ...d, mandatExpertComptable: souscrire }))
                }
                onAnnulerMandat={() =>
                  setDirection(({ mandatExpertComptable: _retire, ...reste }) => reste)
                }
              />
              <RapportDuMois rapport={dernierRapport} />
              <Echeancier echeances={echeances} bfr={bfr} />
              <Suspense
                fallback={
                  <Carte numero="CADRE 4" libelle="Relevé de trésorerie — 12 derniers mois" repliable>
                    <p className="text-sm opacity-75">Le relevé sort de l'imprimante…</p>
                  </Carte>
                }
              >
                <GraphiqueTreso historique={etat.historique} />
              </Suspense>
            </>
          ) : ongletActif === 'DIRECTION' ? (
            <>
              <Organigramme
                nomEntreprise={etat.entreprise.nom}
                directeurs={etat.directeurs ?? []}
                candidats={etat.candidatsDirecteursDuMois ?? []}
                recrutementEnAttente={direction.embaucheDirecteur ?? null}
                onRecruter={(poste, candidatId) =>
                  setDirection((d) => ({ ...d, embaucheDirecteur: { poste, candidatId } }))
                }
                onAnnulerRecrutement={() =>
                  setDirection(({ embaucheDirecteur: _retire, ...reste }) => reste)
                }
              />
              <PolitiquesDelegation
                politiques={direction.politiques ?? etat.politiques ?? politiquesParDefaut(etat)}
                delegationActive={
                  direction.delegationActive ?? etat.delegationActive ?? false
                }
                onChanger={(politiques, delegationActive) =>
                  setDirection((d) => ({ ...d, politiques, delegationActive }))
                }
              />
              {etat.naoEnCours !== undefined && (
                <DialogueNAO
                  nao={etat.naoEnCours}
                  moisCourant={etat.meta.mois}
                  propositionEnAttente={direction.propositionNAO ?? null}
                  onProposer={(proposition) =>
                    setDirection((d) => ({ ...d, propositionNAO: proposition }))
                  }
                  onRetirer={() =>
                    setDirection(({ propositionNAO: _retire, ...reste }) => reste)
                  }
                  onNegocier={(proposition) => negocier({ type: 'NAO', proposition })}
                />
              )}
              <CapTableVue
                capTable={etat.capTable ?? capTableInitiale(etat.entreprise.nom)}
                // Référence de valo retenue par le moteur à la clôture (turnResolver) :
                // dernier exercice clos, à défaut le cumul de l'année — pure présentation.
                caAnnuel={Math.max(etat.compteurs.caN1, etat.compteurs.caFactureAnnee)}
                leveeEnAttente={direction.leveeDeFonds ?? null}
                onLever={(demande) => setDirection((d) => ({ ...d, leveeDeFonds: demande }))}
                onAnnulerLevee={() =>
                  setDirection(({ leveeDeFonds: _retire, ...reste }) => reste)
                }
                onNegocier={({ montant, preMoney }) =>
                  negocier({ type: 'TERM_SHEET', demande: { montant, preMoney } })
                }
              />
              {etat.groupe === undefined && (
                <CreationHolding
                  enAttente={direction.creerHolding === true}
                  onCreer={() => setDirection((d) => ({ ...d, creerHolding: true }))}
                  onAnnuler={() =>
                    setDirection(({ creerHolding: _retire, ...reste }) => reste)
                  }
                />
              )}
            </>
          ) : ongletActif === 'MONDE' ? (
            <>
              <CarteMonde etat={etat} rapport={dernierRapport} />
              {carteBourse}
              <ReglementationMondiale etat={etat} rapport={dernierRapport} />
              {implantationEtrangere}
            </>
          ) : etat.groupe !== undefined ? (
            <>
              <BanniereProcedure
                procedure={etat.procedure ?? null}
                cessation={etat.cessation}
                moisCourant={etat.meta.mois}
                ouvertureEnAttente={direction.ouvrirProcedure === true}
                onOuvrirProcedure={() =>
                  setDirection((d) => ({ ...d, ouvrirProcedure: true }))
                }
                onAnnulerOuverture={() =>
                  setDirection(({ ouvrirProcedure: _retire, ...reste }) => reste)
                }
              />
              <HoldingFiliales
                groupe={etat.groupe}
                feesEnAttente={direction.verserManagementFees ?? null}
                dividendeEnAttente={direction.remonterDividende ?? null}
                optionIFEnAttente={direction.opterIntegrationFiscale === true}
                onFixerFees={(demande) =>
                  setDirection((d) => ({ ...d, verserManagementFees: demande }))
                }
                onAnnulerFees={() =>
                  setDirection(({ verserManagementFees: _retire, ...reste }) => reste)
                }
                onRemonterDividende={(demande) =>
                  setDirection((d) => ({ ...d, remonterDividende: demande }))
                }
                onAnnulerDividende={() =>
                  setDirection(({ remonterDividende: _retire, ...reste }) => reste)
                }
                onOpterIntegrationFiscale={() =>
                  setDirection((d) => ({ ...d, opterIntegrationFiscale: true }))
                }
                onAnnulerOptionIF={() =>
                  setDirection(({ opterIntegrationFiscale: _retire, ...reste }) => reste)
                }
              />
              <PipelineMA
                cibles={etat.ciblesMA ?? []}
                lboDejaEnCours={etat.lboEnCours !== undefined}
                alertesDuMois={dernierRapport?.alertes ?? []}
                ddEnAttente={direction.lancerDueDiligence ?? null}
                offreEnAttente={direction.faireOffre ?? null}
                lboEnAttente={direction.monterLBO ?? null}
                onLancerDD={(demande) =>
                  setDirection((d) => ({ ...d, lancerDueDiligence: demande }))
                }
                onAnnulerDD={() =>
                  setDirection(({ lancerDueDiligence: _retire, ...reste }) => reste)
                }
                onFaireOffre={(offre, lbo) =>
                  setDirection(({ monterLBO: _remplace, ...reste }) => ({
                    ...reste,
                    faireOffre: offre,
                    ...(lbo !== null
                      ? { monterLBO: { cibleId: offre.cibleId, levier: lbo.levier } }
                      : {}),
                  }))
                }
                onAnnulerOffre={() =>
                  setDirection(({ faireOffre: _offre, monterLBO: _lbo, ...reste }) => reste)
                }
              />
              <CovenantLBO
                lbo={etat.lboEnCours ?? null}
                ratio={ratioCovenant}
                waiverEnAttente={direction.demanderWaiver === true}
                onDemanderWaiver={() =>
                  setDirection((d) => ({ ...d, demanderWaiver: true }))
                }
                onAnnulerWaiver={() =>
                  setDirection(({ demanderWaiver: _retire, ...reste }) => reste)
                }
              />
              <ConsolidationVue conso={consoDernierRapport} />
              {!mondeVisible && acte >= 4 && carteBourse}
              {!mondeVisible && implantationEtrangere}
            </>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-36">
          {parapheur.length > 0 && (
            <Carte libelle="Parapheur de direction" className="border-marianne">
              <ul className="flex flex-col gap-1 text-sm" aria-label="Décisions de direction en attente">
                {parapheur.map((ligne) => (
                  <li key={ligne} className="flex items-start gap-2">
                    <span aria-hidden="true" className="chiffres shrink-0">
                      ✓
                    </span>
                    <span>{ligne}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm opacity-70">
                Ces décisions seront signées avec la clôture du mois.
              </p>
            </Carte>
          )}
          {/* key={mois} : le formulaire repart des valeurs de l'état à chaque nouveau mois. */}
          <PanneauDecisions
            key={etat.meta.mois}
            prixVenteCourant={etat.entreprise.prixVente}
            prixReference={etat.entreprise.prixReference}
            budgetMarketingCourant={etat.entreprise.budgetMarketing}
            remunerationCourante={etat.fondateur.remunerationMensuelle}
            posteEmbaucheDefaut={POSTE_EMBAUCHE_DEFAUT}
            brutEmbaucheDefaut={archetype?.brutMensuelEmbaucheDefaut ?? BRUT_EMBAUCHE_SECOURS}
            moisSuivant={etat.meta.mois + 1}
            declarationsEnAttente={declarationsNonSignees.length}
            onNegocierPret={(demande) => negocier({ type: 'PRET', demande })}
            onFinDuMois={cloturer}
          />
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-6 text-sm opacity-70">
        <span>
          {etat.entreprise.nom} — dossier n° {etat.meta.seed}
        </span>
        <JaugeIA providerActif={ia.providerActif} enFallback={ia.enFallback} />
        <button
          type="button"
          onClick={quitterVersAccueil}
          className="libelle-cerfa underline underline-offset-2 hover:opacity-100"
        >
          Quitter vers l'accueil (la sauvegarde automatique veille)
        </button>
      </footer>

      {negociation !== null && <SalleNegociation onSignerIssue={signerIssueNegociee} />}
      {codex !== null && <Codex onFermer={() => setCodex(null)} ficheInitiale={codex.fiche} />}
      {registreOuvert && <GestionSauvegardes onFermer={() => setRegistreOuvert(false)} />}
      {clotureRetenue !== null && (
        <GardeFouCloture
          declarations={manquantesGardeFou}
          etat={etat}
          onRetourner={() => setClotureRetenue(null)}
          onCloturer={() => void cloturerQuandMeme()}
        />
      )}
    </div>
  )
}
