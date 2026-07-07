// Annexe B — golden test T10 (année 2026). CONTRAT : ne pas modifier.
// Formule : pénalités = 40 € (indemnité forfaitaire) + (taux BCE + 10 points)/365 × jours × montant.
import { describe, it } from 'vitest'
import { penalitesRetard } from '../../src/engine/finance/receivables'
import { LEGAL_FR_2026 } from '../../src/data/legalFR2026'
import { expectClose } from '../helpers'

describe('Annexe B — retard de paiement client (actes I-II)', () => {
  const { indemniteForfaitaireParFacture, tauxBCE, majorationPenalites } = LEGAL_FR_2026.encaissements

  for (const jours of [10, 30, 60, 90]) {
    it(`T10 — retardClient(10 000, j=${jours}) → 40 + (BCE+10 %)/365 × j × 10 000`, () => {
      const attendu = indemniteForfaitaireParFacture + ((tauxBCE + majorationPenalites) / 365) * jours * 10_000
      const r = penalitesRetard({ montant: 10_000, joursRetard: jours })
      expectClose(r.total, attendu, 0.01)
    })
  }
})
