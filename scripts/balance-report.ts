/// <reference path="./node-min.d.ts" />
// Rapport d'équilibrage agrégé (balance-bot) : lit tous les docs/balance/simulate-*.json
// produits par scripts/simulate.ts et écrit docs/balance/RAPPORT.md — comparatif
// difficultés × archétypes (survie, tréso, scores), causes de game over, seeds aberrantes.
//
// CLI : npm run balance-report (aucune option — tout ce qui est présent est agrégé).

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import type { SortieSimulation, StatsArchetype } from './simulate'

interface RunSimulation {
  fichier: string
  sortie: SortieSimulation
}

function pourcent(valeur: number): string {
  return `${Math.round(valeur * 100)} %`
}

function euros(valeur: number): string {
  return `${Math.round(valeur).toLocaleString('fr-FR')} €`
}

function libelleRun(run: RunSimulation): string {
  const { difficulte, n, mois } = run.sortie.meta
  return `${difficulte} (n=${n}, ${mois} mois)`
}

function survieHorizon(stats: StatsArchetype): number {
  return stats.courbeSurvie[stats.courbeSurvie.length - 1] ?? 0
}

function chargerRuns(dossier: string): RunSimulation[] {
  if (!existsSync(dossier)) return []
  return readdirSync(dossier)
    .filter((nom) => nom.startsWith('simulate-') && nom.endsWith('.json'))
    .sort()
    .map((nom) => ({
      fichier: nom,
      sortie: JSON.parse(readFileSync(join(dossier, nom), 'utf-8')) as SortieSimulation,
    }))
}

export function genererRapport(runs: RunSimulation[]): string {
  const lignes: string[] = [
    '# RAPPORT D\'ÉQUILIBRAGE — agrégat des simulations',
    '',
    `Runs agrégés : ${runs.length} (source : \`docs/balance/simulate-*.json\`, générés par \`npm run simulate\`).`,
    '',
  ]

  // Inventaire des runs.
  lignes.push('## Runs')
  lignes.push('')
  for (const run of runs) {
    lignes.push(
      `- \`${run.fichier}\` — ${libelleRun(run)}, seeds ${run.sortie.meta.seedBase}+, ` +
        `survie médiane à l'horizon : **${pourcent(run.sortie.survieMedianeHorizon)}**`,
    )
  }
  lignes.push('')

  // Comparatif de survie à l'horizon : archétypes en ligne, runs en colonne.
  const tousArchetypes = [
    ...new Set(runs.flatMap((run) => Object.keys(run.sortie.archetypes))),
  ].sort()
  lignes.push("## Survie à l'horizon par archétype × difficulté")
  lignes.push('')
  lignes.push(`| Archétype | ${runs.map((run) => libelleRun(run)).join(' | ')} |`)
  lignes.push(`|---|${runs.map(() => '---').join('|')}|`)
  for (const id of tousArchetypes) {
    const cellules = runs.map((run) => {
      const stats = run.sortie.archetypes[id]
      return stats === undefined ? '—' : pourcent(survieHorizon(stats))
    })
    const nom = runs.map((run) => run.sortie.archetypes[id]?.nom).find((n) => n !== undefined) ?? id
    lignes.push(`| ${nom} | ${cellules.join(' | ')} |`)
  }
  lignes.push('')

  // Score médian comparé.
  lignes.push('## Score Empire médian par archétype × difficulté')
  lignes.push('')
  lignes.push(`| Archétype | ${runs.map((run) => libelleRun(run)).join(' | ')} |`)
  lignes.push(`|---|${runs.map(() => '---').join('|')}|`)
  for (const id of tousArchetypes) {
    const cellules = runs.map((run) => {
      const stats = run.sortie.archetypes[id]
      return stats === undefined ? '—' : euros(stats.score.mediane)
    })
    const nom = runs.map((run) => run.sortie.archetypes[id]?.nom).find((n) => n !== undefined) ?? id
    lignes.push(`| ${nom} | ${cellules.join(' | ')} |`)
  }
  lignes.push('')

  // Causes de game over par run.
  lignes.push('## Causes de game over')
  lignes.push('')
  for (const run of runs) {
    const totaux: Record<string, number> = {}
    let parties = 0
    for (const stats of Object.values(run.sortie.archetypes)) {
      parties += stats.n
      for (const [cause, nb] of Object.entries(stats.causes)) {
        totaux[cause] = (totaux[cause] ?? 0) + nb
      }
    }
    const morts = Object.entries(totaux)
      .filter(([cause]) => cause !== 'VIVANTE')
      .map(([cause, nb]) => `${cause}: ${nb}`)
      .join(', ')
    lignes.push(
      `- **${libelleRun(run)}** — ${parties} parties, vivantes : ${totaux['VIVANTE'] ?? 0}` +
        (morts.length > 0 ? `, ${morts}` : ', aucun game over'),
    )
  }
  lignes.push('')

  // Seeds aberrantes et morts précoces.
  lignes.push('## Seeds aberrantes et morts précoces (≤ 12 mois)')
  lignes.push('')
  let aucun = true
  for (const run of runs) {
    for (const stats of Object.values(run.sortie.archetypes)) {
      if (stats.seedsAberrantes.length === 0 && stats.mortsPrecoces === 0) continue
      aucun = false
      lignes.push(
        `- ${libelleRun(run)} / **${stats.nom}** : morts précoces ${stats.mortsPrecoces}, ` +
          `seeds à rejouer : ${stats.seedsAberrantes.join(', ')}`,
      )
    }
  }
  if (aucun) lignes.push('- Aucune : pas de mort précoce ni de seed aberrante sur les runs agrégés.')
  lignes.push('')
  return lignes.join('\n')
}

function main(): void {
  const dossier = join(process.cwd(), 'docs', 'balance')
  const runs = chargerRuns(dossier)
  if (runs.length === 0) {
    console.log(
      'Aucun docs/balance/simulate-*.json trouvé — lancer d\'abord : npm run simulate -- --n 100',
    )
    process.exitCode = 1
    return
  }
  const rapport = genererRapport(runs)
  writeFileSync(join(dossier, 'RAPPORT.md'), rapport)
  console.log(`Agrégé ${runs.length} run(s) → docs/balance/RAPPORT.md`)
  for (const run of runs) {
    console.log(
      `- ${libelleRun(run)} : survie médiane à l'horizon ${pourcent(run.sortie.survieMedianeHorizon)}`,
    )
  }
}

main()
