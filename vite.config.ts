import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // 本機開發時 /api 由 `npm run dev:functions`（wrangler pages dev）處理。
  server: { proxy: { '/api': 'http://127.0.0.1:8788' } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '歌リスト',
        short_name: '歌リスト',
        description: 'カラオケの持ち歌リスト：キー、配信機種、採点の記録',
        lang: 'ja',
        display: 'standalone',
        start_url: '/',
        background_color: '#131217',
        theme_color: '#d6336c',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/is\d-ssl\.mzstatic\.com\//,
            handler: 'CacheFirst',
            options: { cacheName: 'artwork', expiration: { maxEntries: 1000 } },
          },
        ],
      },
    }),
  ],
})
