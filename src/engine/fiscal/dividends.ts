// Annexe A3 — dividendes : PFU, option barème, ventilation gérant majoritaire SARL.
import { LEGAL_FR_2026 } from '../../data/legalFR2026'

const { pfu, optionBareme, gerantMajoritaire } = LEGAL_FR_2026.dividendes

export function dividendesPFU(montant: number): {
  net: number
  prelevements: number
  ir: number
  prelevementsSociaux: number
} {
  const ir = montant * pfu.ir
  const prelevementsSociaux = montant * pfu.prelevementsSociaux
  const prelevements = montant * pfu.total
  return { net: montant - prelevements, prelevements, ir, prelevementsSociaux }
}

// CSG déductible (6,8 %) non modélisée — voir LIMITES.md.
export function dividendesBareme(input: { montant: number; tauxMarginal: number }): {
  net: number
  baseIR: number
  ir: number
  prelevementsSociaux: number
} {
  const baseIR = input.montant * (1 - optionBareme.abattement)
  const ir = baseIR * input.tauxMarginal
  const prelevementsSociaux = input.montant * pfu.prelevementsSociaux
  return { net: input.montant - ir - prelevementsSociaux, baseIR, ir, prelevementsSociaux }
}

export function dividendesSASU(input: {
  montant: number
  mode: 'PFU' | 'BAREME'
  tauxMarginal?: number
}): { net: number; prelevements: number } {
  if (input.mode === 'PFU') {
    const r = dividendesPFU(input.montant)
    return { net: r.net, prelevements: r.prelevements }
  }
  const r = dividendesBareme({ montant: input.montant, tauxMarginal: input.tauxMarginal ?? 0 })
  return { net: r.net, prelevements: r.ir + r.prelevementsSociaux }
}

// Ventilation seulement : la fractionTNS sera soumise aux cotisations TNS par le module tnsContribs.
export function dividendesSARLGerantMajoritaire(input: {
  capital: number
  primes?: number
  ccaMoyen?: number
  dividende: number
}): { fractionTNS: number; fractionPFU: number; seuil: number } {
  const seuil =
    gerantMajoritaire.seuilFractionTNS * (input.capital + (input.primes ?? 0) + (input.ccaMoyen ?? 0))
  const fractionPFU = Math.min(input.dividende, seuil)
  return { fractionTNS: input.dividende - fractionPFU, fractionPFU, seuil }
}
