import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'

// Google アナリティクス(GA4)のタグを本番ビルドの index.html にだけ注入する(npm run dev では計測しない)
const GA_MEASUREMENT_ID = 'G-HBW0X3Q6M1'
function googleAnalytics(): Plugin {
  return {
    name: 'google-analytics',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}` },
          injectTo: 'head',
        },
        {
          tag: 'script',
          children: [
            'window.dataLayer = window.dataLayer || [];',
            'function gtag(){dataLayer.push(arguments);}',
            "gtag('js', new Date());",
            `gtag('config', '${GA_MEASUREMENT_ID}');`,
          ].join('\n'),
          injectTo: 'head',
        },
      ]
    },
  }
}
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss(), googleAnalytics()],
  // recplus.nurunchu.com のルートで配信する(Cloudflare Workers + Static Assets、wrangler.jsonc)
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})
