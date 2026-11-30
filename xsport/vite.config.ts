/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// L'application est servie par le site sous /xsport/ ; « npm run build » écrit dans ../public/xsport
export default defineConfig({
  base: '/xsport/',
  build: {
    outDir: '../public/xsport',
    emptyOutDir: true,
    sourcemap: false,
    // Bibliothèques séparées : elles restent en cache sur le téléphone quand seule l'application change
    rollupOptions: {
      output: {
        // Le « v2 » renomme tous les fichiers : augmenter ce numéro si une version cassée est restée en cache
        entryFileNames: 'assets/[name]-v2-[hash].js',
        chunkFileNames: 'assets/[name]-v2-[hash].js',
        assetFileNames: 'assets/[name]-v2-[hash][extname]',
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          i18n: ['i18next', 'react-i18next']
        }
      }
    }
  },
  server: { proxy: { '/api': 'http://localhost:3000' } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        id: '/xsport/',
        name: 'Xsport by lesCollines Fitness',
        short_name: 'XSPORT',
        description: 'Séances, nutrition, poids et progrès — salle Les Collines, Sidi Maarouf.',
        start_url: '/xsport/',
        scope: '/xsport/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B0C0A',
        theme_color: '#0B0C0A',
        lang: 'fr',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Réception des notifications (public/push-sw.js)
        importScripts: ['push-sw.js'],
        navigateFallback: '/xsport/index.html',
        navigateFallbackAllowlist: [/^\/xsport\//],
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i, handler: 'CacheFirst',
            options: { cacheName: 'xsport-polices', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } } }
        ]
      }
    })
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] }
});
