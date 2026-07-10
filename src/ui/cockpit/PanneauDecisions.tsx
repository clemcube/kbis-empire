// Panneau des décisions mensuelles — le formulaire que le dirigeant remplit avant de
// clôturer : prix, marketing, rémunération, embauche express, relance clients, demande
// de prêt, puis LE bouton « FIN DU MOIS ». L'UI assemble des DecisionsMensuelles et les
// remet au moteur — elle ne calcule aucun coût ni montant légal (règle R2).

import { useState } from 'react'
import type { DecisionsMensuelles } from '../../engine/sim/state'
import { Bouton } from '../composants/Bouton'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'

export interface PanneauDecisionsProps {
  prixVenteCourant: number
  prixReference: number
  budgetMarketingCourant: number
  remunerationCourante: number
  posteEmbaucheDefaut: string
  brutEmbaucheDefaut: number
  /** Numéro du mois de jeu qui s'ouvrira à la clôture (affiché sur le bouton). */
  moisSuivant: number
  /** P5bis — plis du parapheur déclaratif encore non signés (badge sur le bouton FIN DU MOIS). */
  declarationsEnAttente?: number
  /** P7 — ouvre la salle de négociation avec le banquier (prêt BANCAIRE uniquement) ;
   *  l'issue négociée part au parapheur de direction et PRIME sur le formulaire ci-dessous. */
  onNegocierPret?: (demande: { montant: number; dureeMois: number }) => void
  onFinDuMois: (decisions: DecisionsMensuelles) => Promise<void> | void
}

interface EmbaucheEnPreparation {
  poste: string
  brutMensuel: number
}

function nombrePositifOu(texte: string, defaut: number): number {
  const valeur = Number(texte)
  return Number.isFinite(valeur) && valeur >= 0 ? valeur : defaut
}

const CHAMP =
  'chiffres w-full border-2 border-texte bg-carte px-2 py-1.5 text-sm text-texte'
const BOUTON_PAS =
  'chiffres shrink-0 border-2 border-texte bg-carte px-3 py-1.5 text-sm font-bold text-texte hover:bg-texte/10'

export function PanneauDecisions({
  prixVenteCourant,
  prixReference,
  budgetMarketingCourant,
  remunerationCourante,
  posteEmbaucheDefaut,
  brutEmbaucheDefaut,
  moisSuivant,
  declarationsEnAttente = 0,
  onNegocierPret,
  onFinDuMois,
}: PanneauDecisionsProps) {
  const [prixTexte, setPrixTexte] = useState(String(prixVenteCourant))
  const [marketingTexte, setMarketingTexte] = useState(String(budgetMarketingCourant))
  const [remuTexte, setRemuTexte] = useState(String(remunerationCourante))
  const [posteTexte, setPosteTexte] = useState(posteEmbaucheDefaut)
  const [brutTexte, setBrutTexte] = useState(String(brutEmbaucheDefaut))
  const [embauches, setEmbauches] = useState<EmbaucheEnPreparation[]>([])
  const [relancer, setRelancer] = useState(false)
  const [pretType, setPretType] = useState<'BANCAIRE' | 'HONNEUR'>('BANCAIRE')
  const [pretMontantTexte, setPretMontantTexte] = useState('0')
  const [pretDureeTexte, setPretDureeTexte] = useState('48')
  const [clotureEnCours, setClotureEnCours] = useState(false)

  // Pas des boutons ± : 5 % du prix de référence, plancher 1 € (pur confort d'affichage).
  const pasPrix = Math.max(1, Math.round(prixReference * 0.05))

  function ajusterPrix(sens: 1 | -1): void {
    const courant = nombrePositifOu(prixTexte, prixVenteCourant)
    setPrixTexte(String(Math.max(0, courant + sens * pasPrix)))
  }

  function ajouterEmbauche(): void {
    const brut = nombrePositifOu(brutTexte, brutEmbaucheDefaut)
    const poste = posteTexte.trim()
    if (poste === '' || brut <= 0) return
    setEmbauches((liste) => [...liste, { poste, brutMensuel: brut }])
  }

  async function cloturer(): Promise<void> {
    const decisions: DecisionsMensuelles = {
      prixVente: nombrePositifOu(prixTexte, prixVenteCourant),
      budgetMarketing: nombrePositifOu(marketingTexte, budgetMarketingCourant),
      remunerationFondateur: nombrePositifOu(remuTexte, remunerationCourante),
    }
    if (embauches.length > 0) {
      decisions.embauches = embauches.map((e) => ({ ...e, contrat: 'CDI' as const }))
    }
    if (relancer) decisions.relancerClients = true
    const pretMontant = nombrePositifOu(pretMontantTexte, 0)
    const pretDuree = nombrePositifOu(pretDureeTexte, 0)
    if (pretMontant > 0 && pretDuree > 0) {
      decisions.demandePret = { type: pretType, montant: pretMontant, dureeMois: pretDuree }
    }
    setClotureEnCours(true)
    try {
      await onFinDuMois(decisions)
    } finally {
      setClotureEnCours(false)
    }
  }

  return (
    <Carte numero="CADRE 5" libelle="Décisions du mois" className="flex flex-col gap-4">
      <fieldset>
        <legend className="libelle-cerfa mb-1 text-sm font-semibold">Prix de vente (HT)</legend>
        <div className="flex items-stretch gap-2">
          <button type="button" onClick={() => ajusterPrix(-1)} aria-label="Baisser le prix" className={BOUTON_PAS}>
            −
          </button>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={prixTexte}
            onChange={(e) => setPrixTexte(e.target.value)}
            aria-label="Prix de vente hors taxes"
            className={CHAMP}
          />
          <button type="button" onClick={() => ajusterPrix(1)} aria-label="Augmenter le prix" className={BOUTON_PAS}>
            +
          </button>
        </div>
        <p className="mt-1 text-sm opacity-75">
          Prix de référence du marché : <MontantEuro montant={prixReference} className="text-sm" />
        </p>
      </fieldset>

      <div>
        <label htmlFor="decision-marketing" className="libelle-cerfa mb-1 block text-sm font-semibold">
          Budget marketing mensuel (€)
        </label>
        <input
          id="decision-marketing"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={marketingTexte}
          onChange={(e) => setMarketingTexte(e.target.value)}
          className={CHAMP}
        />
      </div>

      <div>
        <label htmlFor="decision-remuneration" className="libelle-cerfa mb-1 block text-sm font-semibold">
          Rémunération du fondateur (€ / mois)
        </label>
        <input
          id="decision-remuneration"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={remuTexte}
          onChange={(e) => setRemuTexte(e.target.value)}
          className={CHAMP}
        />
      </div>

      <fieldset className="border-t border-dashed border-trait pt-3">
        <legend className="libelle-cerfa float-left mb-1 text-sm font-semibold">
          Embauche express (CDI)
        </legend>
        <div className="clear-left flex flex-col gap-2">
          <label htmlFor="embauche-poste" className="text-sm opacity-85">
            Intitulé du poste
          </label>
          <input
            id="embauche-poste"
            type="text"
            value={posteTexte}
            onChange={(e) => setPosteTexte(e.target.value)}
            className={`${CHAMP} font-corps`}
          />
          <label htmlFor="embauche-brut" className="text-sm opacity-85">
            Brut mensuel (€)
          </label>
          <input
            id="embauche-brut"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={brutTexte}
            onChange={(e) => setBrutTexte(e.target.value)}
            className={CHAMP}
          />
          <Bouton variante="secondaire" onClick={ajouterEmbauche} className="w-full text-sm">
            Embaucher
          </Bouton>
          {embauches.length > 0 && (
            <ul className="flex flex-col gap-1" aria-label="Embauches prévues à la clôture">
              {embauches.map((embauche, i) => (
                <li key={i} className="flex items-center justify-between gap-2 border border-trait px-2 py-1 text-sm">
                  <span>
                    {embauche.poste} — <MontantEuro montant={embauche.brutMensuel} /> brut, CDI
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmbauches((liste) => liste.filter((_, j) => j !== i))}
                    aria-label={`Annuler l'embauche : ${embauche.poste}`}
                    className="libelle-cerfa shrink-0 border border-texte px-1.5 font-semibold text-texte hover:bg-texte/10"
                  >
                    Annuler
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </fieldset>

      <div className="border-t border-dashed border-trait pt-3">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={relancer}
            onChange={(e) => setRelancer(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#000091]"
          />
          <span>
            <span className="font-semibold">Relancer les clients en retard</span> — courrier
            ferme, mais poli (l'énergie du dirigeant en fera les frais).
          </span>
        </label>
      </div>

      <fieldset className="border-t border-dashed border-trait pt-3">
        <legend className="libelle-cerfa float-left mb-1 text-sm font-semibold">
          Demande de prêt
        </legend>
        <div className="clear-left flex flex-col gap-2">
          <label htmlFor="pret-type" className="text-sm opacity-85">
            Nature du concours
          </label>
          <select
            id="pret-type"
            value={pretType}
            onChange={(e) => setPretType(e.target.value === 'HONNEUR' ? 'HONNEUR' : 'BANCAIRE')}
            className={`${CHAMP} font-corps`}
          >
            <option value="BANCAIRE">Prêt bancaire (la banque instruira le dossier)</option>
            <option value="HONNEUR">Prêt d'honneur (plafonné, mais sans intérêts)</option>
          </select>
          <label htmlFor="pret-montant" className="text-sm opacity-85">
            Montant sollicité (€) — laissez 0 pour ne solliciter personne
          </label>
          <input
            id="pret-montant"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={pretMontantTexte}
            onChange={(e) => setPretMontantTexte(e.target.value)}
            className={CHAMP}
          />
          <label htmlFor="pret-duree" className="text-sm opacity-85">
            Durée de remboursement (mois)
          </label>
          <input
            id="pret-duree"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={pretDureeTexte}
            onChange={(e) => setPretDureeTexte(e.target.value)}
            className={CHAMP}
          />
          {onNegocierPret !== undefined && pretType === 'BANCAIRE' && (
            <button
              type="button"
              onClick={() => {
                const montant = nombrePositifOu(pretMontantTexte, 0)
                const dureeMois = nombrePositifOu(pretDureeTexte, 0)
                if (montant > 0 && dureeMois > 0) onNegocierPret({ montant, dureeMois })
              }}
              className="libelle-cerfa self-start border-2 border-texte bg-carte px-2.5 py-1.5 text-sm font-semibold hover:bg-texte/10"
            >
              Négocier avec le banquier
            </button>
          )}
        </div>
      </fieldset>

      {/* L'ancre du tutoriel enveloppe LE bouton (la bulle « Un tour = un mois » s'y amarre). */}
      <div data-tutoriel="cockpit/bouton-fin-du-mois">
        <Bouton
          variante="primaire"
          onClick={() => void cloturer()}
          disabled={clotureEnCours}
          aria-busy={clotureEnCours}
          className="w-full flex-col py-5 text-xl leading-tight"
        >
          <span>Fin du mois</span>
          <span className="chiffres text-sm font-semibold normal-case tracking-normal">
            {clotureEnCours ? 'Clôture en cours…' : `→ Mois ${moisSuivant}`}
          </span>
          {declarationsEnAttente > 0 && (
            <span
              data-testid="badge-declarations-cloture"
              className="libelle-cerfa mt-1 bg-surligneur px-2 py-0.5 text-xs font-bold normal-case tracking-normal text-encre"
            >
              {declarationsEnAttente} déclaration{declarationsEnAttente > 1 ? 's' : ''} en attente
            </span>
          )}
        </Bouton>
      </div>
      <p className="text-center text-sm opacity-70">
        La clôture est définitive : l'administration ne rend jamais un mois entamé.
      </p>
    </Carte>
  )
}
