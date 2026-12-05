---
title: 有料の API を呼ぶ検索ボックス
description: 他のサイトやスクリプトが、あなたの BFF を通して API の利用枠を使うのを防ぎます。
category: visitor
order: 2
uses: ["access: 'visitor'", rateLimiter, defineCachedFunction]
---

公開サイトの検索ボックス、翻訳ウィジェット、AI アシスタントは、あなたの鍵で有料の API を呼ぶことがよくあります。鍵はサーバーにありますが、守らなければ BFF のルートそのものが、その API への無料の中継になります。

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
// 10分以内の同じ検索は、有料の API ではなくキャッシュから答える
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

このルートは GET ですが、visitor のルートは読み取りも確かめます。他のサイトは、訪問者のブラウザーを使ってあなたの API を検索できません。`/api/search?q=…` のような URL をアドレスバーに貼っても 403 です。

有料の呼び出しは、ルートではなくサーバーの関数でキャッシュします。ルートの応答には `Cache-Control: private, no-store` が付き、Nitro のルートのキャッシュは、ガードが確かめるリクエストヘッダーを隠してしまうからです。
