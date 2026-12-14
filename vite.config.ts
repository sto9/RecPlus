import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, lazyPlugins, type Plugin } from 'vite-plus'

// Google アナリティクス(GA4)のタグを本番ビルドの index.html にだけ注入する(vp dev では計測しない)
const GA_MEASUREMENT_ID = 'G-HBW0X3Q6M1'
function googleAnalytics(): Plugin {
  return {
    name: 'google-analytics',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: {
            async: true,
            src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
          },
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

// Vite+ の設定(https://viteplus.dev/guide/)。ビルド・テスト・整形・lint をこのファイルで設定する。
export default defineConfig({
  // 整形(vp fmt / vp check)。文章と、手で書いていないファイルは対象外
  fmt: {
    semi: false,
    singleQuote: true,
    printWidth: 100,
    ignorePatterns: ['**/*.md', 'design/**', 'docs/**', 'sample.json'],
  },
  // lint(vp lint / vp check)。型チェックも一緒に行う
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ['docs/**'],
  },
  plugins: lazyPlugins(() => [vue(), tailwindcss(), googleAnalytics()]),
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
