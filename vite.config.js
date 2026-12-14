import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa';

const saavnProxy = {
  '/api/saavn': {
    target: 'https://www.jiosaavn.com',
    changeOrigin: true,
    rewrite: (path) => {
      const [base, rawQuery = ''] = path.replace(/^\/api\/saavn/, '/api.php').split('?');
      if (!rawQuery) return base;
      const params = new URLSearchParams(rawQuery);
      params.delete('_lang');
      const qs = params.toString();
      return qs ? `${base}?${qs}` : base;
    },
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq, req) => {
        const idx = req.url?.indexOf('?');
        if (idx !== -1 && idx !== undefined) {
          const lang = new URLSearchParams(req.url.slice(idx + 1)).get('_lang');
          if (lang) {
            proxyReq.setHeader('Cookie', `L=${encodeURIComponent(lang)}`);
          }
        }
      });
    },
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
        theme_color: '#050507',
        background_color: '#050507',
        display: 'standalone',
        display_override: ['standalone', 'fullscreen'],
        orientation: 'any',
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
