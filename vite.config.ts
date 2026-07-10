import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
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
