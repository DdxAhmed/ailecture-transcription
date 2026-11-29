import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const DEFAULT_REPO_SUBPATH = '/ailecture-transcription/';

function resolveBasePath(command: 'build' | 'serve'): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  if (process.env.VERCEL) {
    return '/';
  }
  const ghRepo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (ghRepo) {
    return ghRepo.endsWith('.github.io') ? '/' : `/${ghRepo}/`;
  }
  return command === 'build' ? DEFAULT_REPO_SUBPATH : '/';
}

export default defineConfig(({ command }) => {
  const base = resolveBasePath(command);

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icons/apple-touch-icon.png',
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/icon-maskable-192.png',
          'icons/icon-maskable-512.png',
        ],
        manifest: {
          name: 'تفريغ — تفريغ المحاضرات بالعربية والإنجليزية',
          short_name: 'تفريغ',
          description:
            'تحويل تسجيلات المحاضرات الصوتية المختلطة بالعربية والإنجليزية إلى نص واضح ومنظّم مباشرة من متصفحك عبر Groq.',
          lang: 'ar',
          dir: 'rtl',
          display: 'standalone',
          orientation: 'portrait-primary',
          background_color: '#080B18',
          theme_color: '#080B18',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-maskable-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
          navigateFallback: 'index.html',
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tafreegh-google-fonts',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    build: {
      target: 'es2022',
    },
  };
});
