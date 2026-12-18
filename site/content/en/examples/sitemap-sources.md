---
title: Sitemap sources
description: Give @nuxtjs/sitemap its dynamic URLs from a public route.
category: patterns
order: 9
uses: ["@nuxtjs/sitemap", defineSitemapEventHandler, "access: 'public'"]
---

`@nuxtjs/sitemap` reads dynamic URLs from the routes listed in `sources`. The sitemap module calls them from the server while it builds `sitemap.xml` for a crawler. A crawler is not signed in and does not fetch from your pages, so neither a user route nor a visitor route would pass. Make the source route public: the URLs end up in the public sitemap anyway.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@nuxtjs/sitemap', '@kurashina-design/nuxt-bff-guard'],
  sitemap: { sources: ['/api/__sitemap__/urls'] },
})
```

```ts [server/api/__sitemap__/urls.ts]
import { defineBffHandler } from '#bff-guard'
import type { SitemapUrlInput } from '#sitemap/types'

export default defineBffHandler(async (): Promise<SitemapUrlInput[]> => {
  const posts = await listPublishedPosts()
  return posts.map(post => ({ loc: `/blog/${post.slug}`, lastmod: post.updatedAt }))
}, { access: 'public' })
```

Return only what may be public, such as published posts. Drafts and member-only pages do not belong in a sitemap.

## About defineSitemapEventHandler

The sitemap documentation writes sources with `defineSitemapEventHandler`. In `@nuxtjs/sitemap` 9 that helper calls `defineEventHandler` and only adds types, so `defineBffHandler` with the return type above does the same.

Nesting it inside the guard, `defineBffHandler(defineSitemapEventHandler(...), { access: 'public' })`, also runs correctly. With `@nuxtjs/sitemap` 9.4.1, though, TypeScript rejects it because the helper expects a different event type than h3's `H3Event`. The other way round, with the helper outside and the guard inside, fails the build check: the default export must be the call of `defineBffHandler`.

Checked with `@nuxtjs/sitemap` 9.4.1 and Nuxt 4.7.1. For other modules' helpers, see [Combining with other handler helpers](/docs/route-coverage#combining-with-other-handler-helpers).
