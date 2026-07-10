// P7 — Registre des 11 personas de la spec.

import type { PersonaDef, PersonaId } from './persona'
import { personaFournisseur } from './fournisseur'
import { personaClientGrandCompte } from './clientGrandCompte'
import { personaBanquier } from './banquier'
import { personaExpertComptable } from './expertComptable'
import { personaVC } from './vc'
import { personaDelegueSyndical } from './delegueSyndical'
import { personaAdministrateurBoard } from './administrateurBoard'
import { personaAuditeur } from './auditeur'
import { personaJournaliste } from './journaliste'
import { personaDAF } from './daf'
import { personaConcurrent } from './concurrent'

export const PERSONAS: Record<PersonaId, PersonaDef> = {
  fournisseur: personaFournisseur,
  'client-grand-compte': personaClientGrandCompte,
  banquier: personaBanquier,
  'expert-comptable': personaExpertComptable,
  vc: personaVC,
  'delegue-syndical': personaDelegueSyndical,
  'administrateur-board': personaAdministrateurBoard,
  auditeur: personaAuditeur,
  journaliste: personaJournaliste,
  daf: personaDAF,
  concurrent: personaConcurrent,
}

export { PERSONA_IDS, marqueurPersona } from './persona'
export type { PersonaDef, PersonaId } from './persona'
