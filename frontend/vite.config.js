import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Meu Caminho',
        short_name: 'Meu Caminho',
        description: 'App bíblico gamificado',
        theme_color: '#ffffff',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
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
