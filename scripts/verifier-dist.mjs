// Porte CI post-build : vérifie que dist/ est bien 100 % autonome et hors-ligne.
//   1. Zéro URL Google Fonts (polices auto-hébergées @fontsource uniquement).
//   2. Manifest PWA présent et complet (nom, icônes 192/512 + maskable existantes).
//   3. Service worker présent, index.html au precache (navigation hors-ligne).
//   4. Aucun chunk WebLLM au precache (l'IA locale est online-only par design :
//      le fallback déterministe EST le mode hors-ligne).
//   5. Budget : chunk d'entrée < 400 kB gzip.
// Usage : node scripts/verifier-dist.mjs (après vite build). Exit 1 à la première erreur.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = join(process.cwd(), 'dist')
const erreurs = []

if (!existsSync(dist)) {
  console.error('dist/ absent — lancer vite build d’abord.')
  process.exit(1)
}

function fichiers(dossier) {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dossier, e.name)
    return e.isDirectory() ? fichiers(chemin) : [chemin]
  })
}

const tous = fichiers(dist)

// 1. Zéro requête de police au runtime.
const textuels = tous.filter((f) => /\.(html|css|js|webmanifest|svg|json)$/.test(f))
for (const f of textuels) {
  const contenu = readFileSync(f, 'utf8')
  if (/fonts\.googleapis|fonts\.gstatic/.test(contenu)) {
    erreurs.push(`URL Google Fonts trouvée dans ${f} — les polices doivent être auto-hébergées.`)
  }
}
const woff2 = tous.filter((f) => f.endsWith('.woff2'))
if (woff2.length === 0) erreurs.push('Aucune police woff2 dans dist/ — @fontsource non bundlé ?')

// 2. Manifest PWA.
const cheminManifest = join(dist, 'manifest.webmanifest')
if (!existsSync(cheminManifest)) {
  erreurs.push('manifest.webmanifest absent de dist/.')
} else {
  const manifest = JSON.parse(readFileSync(cheminManifest, 'utf8'))
  if (manifest.name !== 'KBIS : EMPIRE') erreurs.push(`Nom du manifest inattendu : ${manifest.name}`)
  const tailles = (manifest.icons ?? []).map((i) => i.sizes)
  for (const attendu of ['192x192', '512x512']) {
    if (!tailles.includes(attendu)) erreurs.push(`Icône ${attendu} absente du manifest.`)
  }
  if (!(manifest.icons ?? []).some((i) => i.purpose === 'maskable')) {
    erreurs.push('Icône maskable absente du manifest.')
  }
  for (const icone of manifest.icons ?? []) {
    if (!existsSync(join(dist, icone.src))) erreurs.push(`Fichier d’icône manquant : ${icone.src}`)
  }
}

// 3 + 4. Service worker et precache.
const cheminSW = join(dist, 'sw.js')
if (!existsSync(cheminSW)) {
  erreurs.push('sw.js absent de dist/ — PWA non générée.')
} else {
  const sw = readFileSync(cheminSW, 'utf8')
  if (!sw.includes('index.html')) erreurs.push('index.html absent du precache du service worker.')
  if (/webllm-[^"']*\.js/.test(sw)) {
    erreurs.push('Un chunk WebLLM est précaché — il doit rester exclu (globIgnores).')
  }
}

// 5. Budget du chunk d'entrée (< 400 kB gzip) — l'entrée est le <script type=module> d'index.html.
const html = readFileSync(join(dist, 'index.html'), 'utf8')
const entree = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"/)?.[1]
const BUDGET_GZIP = 400 * 1024
if (!entree) {
  erreurs.push('Chunk d’entrée introuvable dans index.html.')
} else {
  const octetsGzip = gzipSync(readFileSync(join(dist, entree))).length
  const brut = statSync(join(dist, entree)).size
  console.log(
    `Chunk d'entrée ${entree} : ${(brut / 1024).toFixed(0)} kB brut, ${(octetsGzip / 1024).toFixed(0)} kB gzip (budget ${BUDGET_GZIP / 1024} kB).`,
  )
  if (octetsGzip >= BUDGET_GZIP) {
    erreurs.push(`Chunk d'entrée ${(octetsGzip / 1024).toFixed(0)} kB gzip ≥ budget 400 kB.`)
  }
}

if (erreurs.length > 0) {
  console.error('\nverifier-dist : ÉCHEC')
  for (const e of erreurs) console.error(`  ✗ ${e}`)
  process.exit(1)
}
console.log('verifier-dist : OK — dist autonome (polices locales, PWA complète, WebLLM hors precache).')
