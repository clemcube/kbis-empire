// Audit R1 : aucun littéral légal (taux, seuil, montant) ne doit exister dans src/ hors src/data/.
// Les tests (tests/) sont exclus : les golden tests de l'annexe B sont l'oracle indépendant.
// Échappatoire explicite et traçable : suffixer la ligne par « audit-legal-ignore » avec justification.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC = join(ROOT, 'src')
const DATA_DIR = join(ROOT, 'src', 'data') + sep

// Valeurs légales distinctives (annexes A). Les valeurs trop génériques (0.5, 0.25, 0.15, 0.2…)
// sont volontairement absentes : trop de faux positifs — la revue de code les couvre.
const FORBIDDEN = [
  // seuils & plafonds (€)
  '203100', '83600', '93500', '85000', '41250', '37500', '42500', '48060', '4005',
  '36045', '28800', '840000', '254000', '1823.03', '12.02', '1443.11', '3844.80', '7689.60',
  '750000000', '450000000',
  // taux distinctifs
  '0.123', '0.212', '0.256', '0.232', '0.062', '0.106', '0.128', '0.71', '0.34',
  '0.055', '0.021', '0.0068', '0.0044', '0.172', '0.4525', '0.1787', '0.0176', '0.032',
]

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) yield* walk(full)
    else if (/\.(ts|tsx)$/.test(entry)) yield full
  }
}

const violations = []
for (const file of walk(SRC)) {
  if ((file + sep).startsWith(DATA_DIR)) continue
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((raw, i) => {
    if (raw.includes('audit-legal-ignore')) return
    const line = raw.replace(/(\d)_(?=\d)/g, '$1')
    for (const value of FORBIDDEN) {
      const pattern = new RegExp(`(?<![\\d.\\w])${value.replace('.', '\\.')}(?![\\d\\w])`)
      if (pattern.test(line)) {
        violations.push({ file: relative(ROOT, file), line: i + 1, value, extrait: raw.trim().slice(0, 100) })
      }
    }
  })
}

if (violations.length > 0) {
  console.error(`✗ AUDIT LÉGAL : ${violations.length} littéral(aux) légal(aux) hors src/data/ :\n`)
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} — valeur « ${v.value} » : ${v.extrait}`)
  }
  console.error('\nDéplacer ces valeurs vers legalFR2026.ts, growth2026.ts ou countries2026.ts (règle R1).')
  process.exit(1)
}
console.log('✓ Audit légal : aucun littéral légal hors src/data/.')
