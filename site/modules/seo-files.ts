import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineNuxtModule } from 'nuxt/kit'

export interface SeoFilesOptions {
  /** The site's origin, such as https://nuxt-bff-guard.kurashina.jp. */
  origin: string
  /** Prerendered routes to leave out of the sitemap, such as redirect pages. */
  exclude: string[]
}

// Pages serves each page as a folder, so the address with a trailing slash is the final one.
const pageUrl = (origin: string, route: string) => `${origin.replace(/\/$/, '')}${route.replace(/\/?$/, '/')}`

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Writes robots.txt and sitemap.xml after prerendering, from the pages that were actually generated.
 * No extra dependency: the list comes from Nitro's own prerender result.
 */
export default defineNuxtModule<SeoFilesOptions>({
  meta: { name: 'seo-files', configKey: 'seoFiles' },
  setup(options, nuxt) {
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:done', async ({ prerenderedRoutes }) => {
        const exclude = new Set(options.exclude)
        const routes = prerenderedRoutes
          .filter(r => r.contentType?.startsWith('text/html') && !r.error)
          .map(r => r.route)
          .filter(r => !exclude.has(r) && r !== '/200.html' && r !== '/404.html')
          .sort()
        const pages = new Set(routes)

        const entries = routes.map((route) => {
          const en = route.startsWith('/ja') ? route.replace(/^\/ja/, '') || '/' : route
          const ja = en === '/' ? '/ja' : `/ja${en}`
          const links = pages.has(en) && pages.has(ja)
            ? [['en', en], ['ja', ja], ['x-default', en]]
                .map(([lang, r]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(pageUrl(options.origin, r!))}"/>`)
            : []
          return [`  <url>`, `    <loc>${escapeXml(pageUrl(options.origin, route))}</loc>`, ...links, `  </url>`].join('\n')
        })

        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
          ...entries,
          '</urlset>',
          '',
        ].join('\n')
        const robots = `User-agent: *\nAllow: /\n\nSitemap: ${pageUrl(options.origin, '/')}sitemap.xml\n`

        const dir = nitro.options.output.publicDir
        await writeFile(join(dir, 'sitemap.xml'), sitemap)
        await writeFile(join(dir, 'robots.txt'), robots)
        nitro.logger.info(`seo-files: sitemap.xml with ${routes.length} pages, robots.txt`)
      })
    })
  },
})
