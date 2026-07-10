// Consolidation (acte IV) — les comptes consolidés du dernier rapport mensuel
// (rapport.consolidation, produits par consoliderGroupe à chaque clôture), affichés TELS
// QUELS : agrégats à 100 %, éliminations intragroupe, intérêts minoritaires, exclusions du
// périmètre. Aucune somme, aucun retraitement côté UI (R1/R2) — le service consolidation,
// c'est le moteur ; ici, on relie le classeur.

import type { ComptesConsolides } from '../../engine/finance/consolidation'
import { Carte } from '../composants/Carte'
import { MontantEuro } from '../composants/MontantEuro'

export interface ConsolidationVueProps {
  /** Comptes consolidés de la dernière clôture — null tant qu'aucun rapport n'en porte. */
  conso: ComptesConsolides | null
}

export function ConsolidationVue({ conso }: ConsolidationVueProps) {
  if (conso === null) {
    return (
      <Carte numero="CADRE 14" libelle="Comptes consolidés du groupe" repliable>
        <p className="text-sm opacity-75">
          Première consolidation à la prochaine clôture — les liasses des filiales sont en
          route, par courrier recommandé naturellement.
        </p>
      </Carte>
    )
  }

  const lignes: { libelle: string; montant: number }[] = [
    { libelle: 'Chiffre d’affaires consolidé', montant: conso.caConsolide },
    { libelle: 'EBITDA consolidé', montant: conso.ebitdaConsolide },
    { libelle: 'Résultat net consolidé (part du groupe)', montant: conso.resultatNetConsolide },
    { libelle: 'Trésorerie consolidée', montant: conso.tresoConsolidee },
    { libelle: 'Dette nette consolidée', montant: conso.detteNetteConsolidee },
    { libelle: 'Intérêts minoritaires', montant: conso.interetsMinoritaires },
    { libelle: 'Éliminations intragroupe', montant: conso.eliminationsIntragroupe },
  ]

  return (
    <Carte numero="CADRE 14" libelle="Comptes consolidés du groupe" repliable>
      <dl className="flex flex-col">
        {lignes.map((ligne) => (
          <div
            key={ligne.libelle}
            className="flex items-baseline justify-between gap-3 border-b border-dotted border-trait py-1.5 text-sm last:border-b-0"
          >
            <dt>{ligne.libelle}</dt>
            <dd className="shrink-0">
              <MontantEuro montant={ligne.montant} />
            </dd>
          </div>
        ))}
      </dl>

      {conso.exclusionsMiseEnEquivalence.length > 0 && (
        <p className="mt-2 text-sm opacity-75">
          Hors périmètre (détention insuffisante pour l'intégration globale) :{' '}
          {conso.exclusionsMiseEnEquivalence.join(', ')}. Leurs comptes vivent leur vie
          ailleurs.
        </p>
      )}
      <p className="mt-3 text-sm opacity-70">
        Agrégats de reporting établis à la dernière clôture — les flux intragroupes s'éliminent
        entre eux, comme dans toute famille bien tenue.
      </p>
    </Carte>
  )
}
