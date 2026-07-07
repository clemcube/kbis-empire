// Coûts d'immatriculation et formalités — recalcul croisé depuis LEGAL_FR_2026.immatriculation
// (milieux de fourchettes), aucune valeur légale en dur dans les assertions.
import { describe, it, expect } from 'vitest'
import { coutImmatriculation, formalites } from '../../../src/engine/legal/incorporation'
import { LEGAL_FR_2026 } from '../../../src/data/legalFR2026'
import { expectClose } from '../../helpers'

const milieu = (f: readonly [number, number]): number => (f[0] + f[1]) / 2
const IMMAT = LEGAL_FR_2026.immatriculation
const SOCLE_SOCIETE =
  milieu(IMMAT.societe.annonceLegale) + milieu(IMMAT.societe.greffe) + IMMAT.societe.beneficiairesEffectifs

describe('coutImmatriculation', () => {
  it('MICRO : gratuit, une seule ligne, délai micro', () => {
    const r = coutImmatriculation({ statut: 'MICRO', redactionStatuts: 'SOI_MEME' })
    expect(r.coutTotal).toBe(IMMAT.micro.cout)
    expect(r.detail).toHaveLength(1)
    expect(r.delaiSemaines).toEqual([...IMMAT.micro.delaiSemaines])
  })

  it('EI_REEL : aligné sur la gratuité du guichet unique', () => {
    const r = coutImmatriculation({ statut: 'EI_REEL', redactionStatuts: 'AVOCAT' })
    expect(r.coutTotal).toBe(IMMAT.micro.cout)
  })

  it('SASU, statuts par soi-même : annonce légale + greffe + bénéficiaires effectifs (milieux)', () => {
    const r = coutImmatriculation({ statut: 'SASU', redactionStatuts: 'SOI_MEME' })
    expectClose(r.coutTotal, SOCLE_SOCIETE + IMMAT.societe.statuts.soiMeme)
    expect(r.delaiSemaines).toEqual([...IMMAT.societe.delaiSemaines])
  })

  it('SASU, statuts en ligne : socle + milieu de la fourchette « plateforme »', () => {
    const r = coutImmatriculation({ statut: 'SASU', redactionStatuts: 'LEGALTECH' })
    expectClose(r.coutTotal, SOCLE_SOCIETE + milieu(IMMAT.societe.statuts.legaltech))
  })

  it('EURL, statuts par avocat : socle + milieu de la fourchette « avocat »', () => {
    const r = coutImmatriculation({ statut: 'EURL', redactionStatuts: 'AVOCAT' })
    expectClose(r.coutTotal, SOCLE_SOCIETE + milieu(IMMAT.societe.statuts.avocat))
  })

  it('le détail ligne à ligne somme exactement au coût total, libellés français non vides', () => {
    for (const redaction of ['SOI_MEME', 'LEGALTECH', 'AVOCAT'] as const) {
      const r = coutImmatriculation({ statut: 'SARL', redactionStatuts: redaction })
      const somme = r.detail.reduce((total, ligne) => total + ligne.montant, 0)
      expectClose(somme, r.coutTotal, 0)
      for (const ligne of r.detail) {
        expect(ligne.libelle.length).toBeGreaterThan(0)
        expect(ligne.montant).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

describe('formalites', () => {
  it('toute checklist mentionne la RC pro et la décennale pour le bâtiment', () => {
    for (const statut of ['MICRO', 'EI_REEL', 'EURL', 'SASU', 'SARL', 'SAS'] as const) {
      const lignes = formalites(statut)
      expect(lignes.length).toBeGreaterThanOrEqual(4)
      expect(lignes.some((l) => /décennale/i.test(l))).toBe(true)
      expect(lignes.some((l) => /responsabilité civile/i.test(l))).toBe(true)
    }
  })

  it('MICRO : compte dédié au-delà du seuil légal et mention de franchise sur les factures', () => {
    const lignes = formalites('MICRO')
    expect(lignes.some((l) => /compte bancaire dédié/i.test(l))).toBe(true)
    expect(lignes.some((l) => l.includes(LEGAL_FR_2026.tva.mentionFranchise))).toBe(true)
    expect(lignes.some((l) => /URSSAF/.test(l))).toBe(true)
  })

  it('SASU : dépôt du capital, bénéficiaires effectifs, compte professionnel, guichet unique', () => {
    const lignes = formalites('SASU')
    expect(lignes.some((l) => /capital social/i.test(l))).toBe(true)
    expect(lignes.some((l) => /bénéficiaires effectifs/i.test(l))).toBe(true)
    expect(lignes.some((l) => /compte bancaire professionnel/i.test(l))).toBe(true)
    expect(lignes.some((l) => /guichet unique/i.test(l) && /INPI/.test(l))).toBe(true)
  })

  it('mutuelle dès le premier salarié : présente pour tous les statuts', () => {
    for (const statut of ['MICRO', 'EI_REEL', 'EURL', 'SASU', 'SARL', 'SAS'] as const) {
      expect(formalites(statut).some((l) => /mutuelle/i.test(l))).toBe(true)
    }
  })
})
