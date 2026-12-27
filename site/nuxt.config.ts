import { fileURLToPath } from 'node:url'

const baseURL = process.env.NUXT_APP_BASE_URL || '/'
const siteOrigin = process.env.SITE_ORIGIN || 'https://nuxt-bff-guard.kurashina.jp'
const langs: ('ts' | 'js' | 'vue' | 'json' | 'bash' | 'yaml' | 'http')[] = ['ts', 'js', 'vue', 'json', 'bash', 'yaml', 'http']

// Examples merged into other pages (2026-12). Keep their old URLs working, in both languages.
const movedExamples: Record<string, string> = {
  'turnstile': '/examples/contact-form',
  'paid-api-proxy': '/examples/client-data',
  'member-site-contact': '/docs/sites-without-users',
  'nuxt-security-rate-limit': '/examples/nuxt-security',
  'nuxt-security-headers': '/examples/nuxt-security',
  'roles': '/examples/record-authorization',
  'more-route-folders': '/docs/route-coverage',
}
const redirects = Object.fromEntries(Object.entries(movedExamples).flatMap(([slug, to]) => [
  [`/examples/${slug}`, { redirect: { to, statusCode: 301 as const } }],
  [`/ja/examples/${slug}`, { redirect: { to: `/ja${to}`, statusCode: 301 as const } }],
]))

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  modules: ['@nuxt/ui', '@nuxt/content', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  devtools: { enabled: false },

  // A fixed port in this project's band avoids clashes with other local projects.
  devServer: { port: 5210 },

  // The request simulator imports the guard's own decision functions,
  // so the site cannot drift from what the module does.
  alias: {
    '#bff-guard-policy': fileURLToPath(new URL('../src/runtime/policy.ts', import.meta.url)),
  },

  app: {
    head: {
      link: [{ rel: 'icon', type: 'image/svg+xml', href: `${baseURL}favicon.svg` }],
    },
  },

  ui: {
    fonts: false,
  },

  icon: {
    serverBundle: { collections: ['lucide', 'simple-icons'] },
    clientBundle: { scan: true },
  },

  content: {
    experimental: { sqliteConnector: 'native' },
    build: {
      markdown: {
        highlight: {
          theme: { default: 'github-light', dark: 'github-dark' },
          langs,
        },
      },
    },
  },

  i18n: {
    baseUrl: siteOrigin,
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: false,
    locales: [
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'ja', language: 'ja', name: '日本語', file: 'ja.json' },
    ],
  },

  // robots.txt and sitemap.xml, written by modules/seo-files.ts after prerendering.
  seoFiles: { origin: siteOrigin, exclude: Object.keys(redirects) },

  routeRules: redirects,

  nitro: {
    prerender: {
      crawlLinks: true,
      // The search indexes and redirect pages are not linked from anywhere, so list them for prerendering.
      routes: ['/', '/ja', '/search/en.json', '/search/ja.json', ...Object.keys(redirects)],
      failOnError: true,
    },
  },
})
