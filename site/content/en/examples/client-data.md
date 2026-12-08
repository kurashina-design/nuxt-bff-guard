---
title: Data loaded in the browser
description: Keep other websites and scripts from using the data routes behind your pages, including routes that spend a paid API key.
category: visitor
order: 2
uses: ["access: 'visitor'", "access: 'public'", useFetch, defineCachedFunction]
---

Many pages load data in the browser: a store locator, a product filter, a search box. With `access: 'visitor'`, those routes answer only to `fetch()` calls from your own pages. Other websites cannot pull the data into their pages through their visitors' browsers.

```ts [server/api/stores.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const { prefecture } = getQuery(event)
  return await findStores(String(prefecture ?? ''))
})
```

```vue [pages/stores.vue]
<script setup lang="ts">
const prefecture = ref('tokyo')

// server: false — fetched by the browser, so it is a page fetch.
const { data: stores } = await useFetch('/api/stores', {
  query: { prefecture },
  server: false,
})
</script>
```

Visitor routes check reads too. A URL such as `/api/stores?prefecture=tokyo` opened in the address bar answers 403.

## Routes that call a paid API

A search box, a translation widget or an AI assistant often calls a paid API with your key. The key stays on the server, but without protection the route itself becomes a free proxy to that API. Add a rate limit, and cache the paid call:

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard', 'nuxt-security'],
  bffGuard: { access: 'visitor' },
  runtimeConfig: { searchApiKey: '' }, // NUXT_SEARCH_API_KEY
  routeRules: {
    '/api/search': {
      security: { rateLimiter: { tokensPerInterval: 30, interval: 60_000 } },
    },
  },
})
```

```ts [server/utils/search.ts]
// Identical queries within 10 minutes are answered from the cache, not the paid API.
export const searchCatalog = defineCachedFunction(async (query: string) => {
  return await $fetch<SearchResult[]>('https://search.example/v1/query', {
    headers: { 'x-api-key': useRuntimeConfig().searchApiKey },
    query: { q: query, limit: 10 },
  })
}, { maxAge: 600, name: 'search', getKey: (query: string) => query.toLowerCase() })
```

```ts [server/api/search.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const q = String(getQuery(event).q ?? '').trim().slice(0, 100)
  if (q.length < 2) return []
  return await searchCatalog(q)
})
```

Cache the paid call in a server function, not in the route: the route's response carries `Cache-Control: private, no-store`, and Nitro's route cache would hide the request headers that the guard checks.

A script that copies the browser headers can still call the route; the rate limit caps what it can spend. See [Sites without sign-in](/docs/sites-without-users#what-it-cannot-stop).

## The same data during SSR

If the page also renders the first result on the server, a visitor route would pass or fail depending on how the visitor arrived, because `useFetch` forwards the page request's `Sec-Fetch-Site`. The rendered page shows the data to anyone anyway, so make that route public instead:

```ts [server/api/stores.get.ts]
export default defineBffHandler(handler, { access: 'public' })
```

Choose per route: `'visitor'` for data the browser fetches, `'public'` for data the server renders into the page.
