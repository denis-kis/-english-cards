/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH lets the same build be deployed to GitHub Pages (/english-cards/) or a root domain (/).
// ARTIFACT_BUILD=1 produces a relative-path build without a service worker (for hosted previews).
const artifact = process.env.ARTIFACT_BUILD === '1';
const base = artifact ? './' : (process.env.BASE_PATH ?? '/');

export default defineConfig({
  base,
  define: { __HASH_ROUTER__: JSON.stringify(artifact) },
  plugins: [
    react(),
    VitePWA({
      disable: artifact,
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'icons/*.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/english-cards',
        name: 'English Cards',
        short_name: 'English Cards',
        description: 'Inteligentné kartičky na učenie anglickej slovnej zásoby (FSRS, offline).',
        lang: 'sk',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: base + 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    outDir: artifact ? 'dist-artifact' : 'dist',
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/data/vocab.json')) return 'vocab';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) return 'react';
          if (id.includes('node_modules/dexie') || id.includes('node_modules/ts-fsrs') || id.includes('node_modules/papaparse') || id.includes('node_modules/zustand')) return 'vendor';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 30_000,
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
