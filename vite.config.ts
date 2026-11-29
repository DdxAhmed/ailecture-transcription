import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * اسم المستودع الافتراضي على GitHub Pages عند البناء محلياً.
 * عند النشر عبر GitHub Actions يُقرأ اسم المستودع تلقائياً من GITHUB_REPOSITORY.
 */
const DEFAULT_REPO_SUBPATH = '/ailecture-transcription/';

function resolveBasePath(command: 'build' | 'serve'): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  // Vercel يستضيف التطبيق على الجذر "/" مباشرة
  if (process.env.VERCEL) {
    return '/';
  }
  const ghRepo = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (ghRepo) {
    // إذا كان المستودع من نوع <username>.github.io فالمسار الأساسي هو "/"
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
          name: 'تفريغ — تفريغ المحاضرات الصوتية',
          short_name: 'تفريغ',
          description:
            'تحويل تسجيلات المحاضرات الصوتية إلى نص مكتوب مباشرة على جهازك دون إنترنت بعد التنزيل الأول.',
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
          // السماح بتخزين حزم WASM الخاصة بـ ONNX Runtime ضمن هيكل التطبيق للعمل دون إنترنت
          maximumFileSizeToCacheInBytes: 35 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2,wasm,mjs}'],
          navigateFallback: 'index.html',
          // عدم اعتراض روابط نماذج Hugging Face لأن Transformers.js يدير تخزينها المؤقت بنفسه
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
            {
              urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tafreegh-jsdelivr-wasm',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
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
    worker: {
      format: 'es',
    },
    optimizeDeps: {
      exclude: ['@huggingface/transformers'],
    },
    build: {
      target: 'es2022',
    },
  };
});
