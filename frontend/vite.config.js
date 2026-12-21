import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      // Fonte única do manifest: o plugin gera dist/manifest.webmanifest
      // e injeta o <link>. Antes havia também public/manifest.webmanifest
      // (sobrescrito pelo gerado, com tema branco/lang en) e link manual
      // duplicado no index.html — o navegador via dois manifests.
      manifest: {
        name: 'Meu Caminho de Luz',
        short_name: 'MeuCaminho',
        description: 'App bíblico gamificado para leitura, devocionais e leitura diária.',
        lang: 'pt-BR',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f8fafb',
        theme_color: '#1d5a2d',
        // Permite ao Chrome responder getInstalledRelatedApps numa aba
        // comum: é como o banner sabe que já está instalado.
        related_applications: [
          {
            platform: 'webapp',
            url: 'https://meucaminho.onrender.com/manifest.webmanifest'
          }
        ],
        prefer_related_applications: false,
        icons: [72, 96, 128, 144, 192, 384, 512].map(size => ({
          src: `/icons/icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose: size === 512 ? 'any maskable' : 'any'
        }))
      },
      workbox: {
        // Web Push: handler em public/push-sw.js, sem mexer no cache
        // offline nem nas rotas NetworkOnly abaixo.
        importScripts: ['/push-sw.js?v=1'],
        // Cache API calls to specific routes using NetworkFirst or CacheFirst
        runtimeCaching: [
          {
            // Sprint 1 (Dor 2): o devocional e a lição do dia NUNCA podem vir
            // do cache — com o cold start do Render free (>5s), o NetworkFirst
            // de 5s servia o conteúdo do dia anterior. Tem que vir antes da
            // regra genérica /api/* (o Workbox usa a primeira que casa).
            urlPattern: /\/api\/(devotional|lessons)\/today/i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /^https:\/\/raw\.githubusercontent\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'bible-json-cache',
              expiration: {
                maxEntries: 1000,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 1 week
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    host: '0.0.0.0',
    port: 5173
  },
  preview: {
    host: '0.0.0.0',
    port: 4173
  }
});
