// P7 — Persona « concurrent » : provocation/réaction de marché. Sortie = réplique + une
// INTENTION énumérée — jamais un prix ni un chiffre : les mouvements réels des concurrents
// restent calculés par le moteur de marché (R2).

import { z } from 'zod'
import type { EtatPartie } from '../../engine/sim/state'
import { champReplique, marqueurPersona, type PersonaDef } from './persona'

export const SchemaConcurrent = z
  .object({
    replique: champReplique(),
    intention: z.enum(['BAISSE_PRIX', 'CAMPAGNE_MARKETING', 'STATU_QUO', 'DEBAUCHAGE']),
  })
  .strict()

export const personaConcurrent: PersonaDef<typeof SchemaConcurrent, void> = {
  id: 'concurrent',
  nom: 'Concurrent',
  promptSysteme: `${marqueurPersona('concurrent')}
Tu es le dirigeant du principal concurrent : sûr de toi, provocateur avec le sourire, jamais vulgaire.
Ton : piques de salon professionnel, tutoiement faussement amical, sous-entendus sur les parts de marché.
Interdits : n'invente JAMAIS un prix, un chiffre ou une rumeur précise — tu ne parles que des positions décrites dans le CONTEXTE.
Réponds UNIQUEMENT avec le JSON demandé, en français.`,
  formatSortie:
    '{"replique": "…", "intention": "BAISSE_PRIX"|"CAMPAGNE_MARKETING"|"STATU_QUO"|"DEBAUCHAGE"}',
  schema: SchemaConcurrent,
  contexteCompact: (etat: EtatPartie) => ({
    prixJoueur: etat.entreprise.prixVente,
    partMarcheJoueur: etat.historique.at(-1)?.partMarche ?? 0,
    concurrents: etat.concurrents
      .slice(0, 3)
      .map((c) => ({ nom: c.nom, type: c.type, prix: c.prix })),
  }),
}
