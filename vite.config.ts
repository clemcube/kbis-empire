import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Injecte au build des <link rel="preload"> pour les deux polices au-dessus de la ligne de
// flottaison (display Bricolage + corps Public Sans, subsets latins) : leurs noms sont hashés
// par Rollup, impossibles à écrire en dur dans index.html. Le splash peint ainsi directement
// avec les métriques finales (LCP stable, pas de re-mise en page au swap). Sans
// correspondance, no-op — aucun risque de casser le build.
const POLICES_A_PRECHARGER = [
  /bricolage-grotesque-latin-opsz-normal-[^/]+\.woff2$/,
  /public-sans-latin-wght-normal-[^/]+\.woff2$/,
]

function preloadPolices(): Plugin {
  return {
    name: 'kbis:preload-polices',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html']
      if (html === undefined || html.type !== 'asset') return
      const balises = POLICES_A_PRECHARGER.map((motif) =>
        Object.keys(bundle).find((nom) => motif.test(nom)),
      )
        .filter((nom): nom is string => nom !== undefined)
        .map(
          (nom) =>
            `<link rel="preload" as="font" type="font/woff2" crossorigin href="./${nom}" />`,
        )
      if (balises.length === 0) return
      html.source = String(html.source).replace(
        '</title>',
        `</title>\n    ${balises.join('\n    ')}`,
      )
    },
  }
}

// La feuille de style du bundle est render-bloquante par défaut : sur une connexion lente,
// RIEN ne peint (splash inline compris) avant son arrivée — mesuré à 2,5 s de FCP sur Pages.
// On la bascule en préchargement + activation à l'onload : le splash (styles critiques inline
// dans index.html) peint dès l'HTML ; le CSS est de toute façon appliqué bien avant le montage
// React (le JS, plus lourd, arrive après). <noscript> garde le chemin bloquant sans JS.
function cssNonBloquante(): Plugin {
  return {
    name: 'kbis:css-non-bloquante',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html) {
      return html.replace(
        /<link rel="stylesheet"([^>]*?)>/g,
        (_correspondance, attributs: string) =>
          `<link rel="preload" as="style"${attributs} onload="this.onload=null;this.rel='stylesheet'">` +
          `<noscript><link rel="stylesheet"${attributs}></noscript>`,
      )
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    preloadPolices(),
    cssNonBloquante(),
    // PWA hors-ligne complète : après la première visite, tout le build (JS, CSS, polices
    // woff2, icônes) est précaché — le jeu se joue sans réseau via le fallback déterministe.
    // L'IA WebLLM reste online-only par design : son chunk (« webllm ») est EXCLU du precache
    // et le modèle est géré par la lib elle-même dans IndexedDB, hors service worker.
    VitePWA({
      registerType: 'autoUpdate',
      // Injection d'un <script> au build : aucun fichier de src/ n'est modifié.
      injectRegister: 'script-defer',
      manifest: {
        name: 'KBIS : EMPIRE',
        short_name: 'KBIS',
        description:
          "De l'auto-entreprise française à la multinationale cotée — tycoon par tours sur les vraies règles juridiques, fiscales et sociales 2026. Jouable hors-ligne.",
        lang: 'fr',
        theme_color: '#000091',
        background_color: '#14141b',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icones/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icones/pwa-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        // Le runtime IA n'est jamais précaché (chunk nommé par manualChunks ci-dessous).
        globIgnores: ['**/webllm-*.js'],
        navigateFallback: 'index.html',
        // Le worker de clôture (~380 kB) et le chunk graphiques dépassent parfois les 2 MiB
        // par défaut au fil des phases — marge sans jamais avaler un chunk IA.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Code-split : react et recharts/d3 sortent du chunk principal ; le runtime WebLLM
        // (import dynamique uniquement) garde un nom stable pour l'exclusion du precache.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('node_modules/@mlc-ai/')) return 'webllm'
          if (
            id.includes('node_modules/recharts/') ||
            id.includes('node_modules/d3-') ||
            id.includes('node_modules/victory-vendor/') ||
            id.includes('node_modules/react-smooth/') ||
            id.includes('node_modules/recharts-scale/')
          ) {
            return 'graphiques'
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react'
          }
          return undefined
        },
      },
    },
  },
})
