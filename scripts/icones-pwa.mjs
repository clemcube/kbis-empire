// Génère les icônes PWA « tampon KBIS » — 100 % hors-ligne, zéro service payant.
// Les lettres KBIS sont les VRAIS tracés de Bricolage Grotesque (graisse 800), extraits par
// fontkit depuis le woff2 déjà présent dans node_modules (@fontsource-variable) : aucun
// téléchargement, aucune dépendance à une police installée sur la machine (librsvg rendrait
// un <text> avec une police système imprévisible — d'où la vectorisation en amont).
// Sortie (commitée, la CI ne relance pas ce script) :
//   public/icones/tampon-kbis.svg        — source + favicon
//   public/icones/pwa-192.png            — icône manifest 192×192
//   public/icones/pwa-512.png            — icône manifest 512×512
//   public/icones/pwa-maskable-512.png   — variante maskable (motif dans la zone sûre de 80 %)
// Usage : node scripts/icones-pwa.mjs

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as fontkit from 'fontkit'
import sharp from 'sharp'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const dossierSortie = join(racine, 'public', 'icones')
mkdirSync(dossierSortie, { recursive: true })

// Palette officielle de la charte (src/index.css) — valeurs d'apparence, rien de légal.
const PAPIER = '#F2F1EC'
const ENCRE = '#1B1B22'
const MARIANNE = '#000091'

const cheminWoff2 = join(
  racine,
  'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2',
)

function tracesKBIS() {
  // L'instance PAR DÉFAUT de ce woff2 est déjà « 96pt ExtraBold » (opsz 96, wght 800) —
  // exactement la graisse voulue pour le tampon ; getVariation() de fontkit plante sur les
  // tables transformées de ce fichier, on ne l'appelle donc pas.
  const instance = fontkit.openSync(cheminWoff2)
  const rendu = instance.layout('KBIS')
  const echelle = 1 / instance.unitsPerEm
  let avance = 0
  const lettres = []
  for (let i = 0; i < rendu.glyphs.length; i += 1) {
    const glyphe = rendu.glyphs[i]
    const pos = rendu.positions[i]
    // Repère fonte (y vers le haut) → repère SVG (y vers le bas) : scale(1, -1).
    lettres.push(
      `<path transform="translate(${(avance + pos.xOffset) * echelle} 0) scale(${echelle} ${-echelle})" d="${glyphe.path.toSVG()}"/>`,
    )
    avance += pos.xAdvance
  }
  return {
    paths: lettres.join('\n      '),
    largeur: avance * echelle, // largeur du mot pour une taille de fonte de 1
    capHeight: instance.capHeight * echelle,
  }
}

// Tampon 512×512 : carré d'encre à double liseré (extérieur encre, intérieur bleu Marianne),
// lettres KBIS centrées. `marge` réserve la zone sûre maskable (80 % du canevas).
function svgTampon({ marge = 0 } = {}) {
  const { paths, largeur, capHeight } = tracesKBIS()
  const c = 512
  const utile = c - 2 * marge
  const cadre = 0.09 * utile // retrait du cadre d'encre
  const traitCadre = 0.045 * utile
  const liseret = 0.175 * utile // retrait du liseré Marianne
  const traitLiseret = 0.012 * utile
  const fonte = (0.62 * utile) / largeur // « KBIS » occupe 62 % de la largeur utile
  const x = marge + (utile - largeur * fonte) / 2
  const y = marge + utile / 2 + (capHeight * fonte) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c} ${c}">
  <rect width="${c}" height="${c}" fill="${PAPIER}"/>
  <rect x="${marge + cadre}" y="${marge + cadre}" width="${utile - 2 * cadre}" height="${utile - 2 * cadre}"
    fill="none" stroke="${ENCRE}" stroke-width="${traitCadre}"/>
  <rect x="${marge + liseret}" y="${marge + liseret}" width="${utile - 2 * liseret}" height="${utile - 2 * liseret}"
    fill="none" stroke="${MARIANNE}" stroke-width="${traitLiseret}"/>
  <g fill="${ENCRE}" transform="translate(${x} ${y}) scale(${fonte})">
      ${paths}
  </g>
</svg>`
}

const svgStandard = svgTampon()
const svgMaskable = svgTampon({ marge: 512 * 0.1 }) // zone sûre : cercle de 80 % du canevas

writeFileSync(join(dossierSortie, 'tampon-kbis.svg'), `${svgStandard}\n`)

await sharp(Buffer.from(svgStandard)).resize(192, 192).png().toFile(join(dossierSortie, 'pwa-192.png'))
await sharp(Buffer.from(svgStandard)).resize(512, 512).png().toFile(join(dossierSortie, 'pwa-512.png'))
await sharp(Buffer.from(svgMaskable)).resize(512, 512).png().toFile(join(dossierSortie, 'pwa-maskable-512.png'))

console.log('Icônes PWA générées dans public/icones/ (tampon-kbis.svg, pwa-192/512, maskable).')
