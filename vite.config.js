import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa';

const saavnProxy = {
  '/api/saavn': {
    target: 'https://www.jiosaavn.com',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api\/saavn/, '/api.php'),
  },
};

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
    proxy: saavnProxy,
  },
  preview: {
    host: true,
    proxy: saavnProxy,
  },
  plugins: [
    react({
      include: ['**/*.jsx', '**/*.tsx'],
    }),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['soundwave-logo.png', 'soundwave-apple.png', 'soundwave-192.png', 'soundwave-512.png'],
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/c\.saavncdn\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'soundwave-artwork',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
            },
          },
        ],
      },
      manifest: {
        id: '/',
        name: 'SoundWave',
        short_name: 'SoundWave',
        description: 'Global Music Application with 3D Spatial Audio',
        start_url: '/',
        scope: '/',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait-primary',
        categories: ['music', 'entertainment'],
        icons: [
          {
            src: '/soundwave-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/soundwave-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/soundwave-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
})
