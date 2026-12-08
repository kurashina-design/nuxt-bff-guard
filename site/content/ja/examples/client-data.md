---
title: ブラウザーで読み込むデータ
description: ページの裏で使うデータ用のルートを、他のサイトやスクリプトに使わせないようにします。有料 API のキーを使うルートも含みます。
category: visitor
order: 2
uses: ["access: 'visitor'", "access: 'public'", useFetch, defineCachedFunction]
---

店舗検索、商品の絞り込み、検索ボックスなど、ブラウザーでデータを読み込むページはよくあります。`access: 'visitor'` にすると、これらのルートは自分のページからの `fetch()` にだけ応答します。他のサイトが、訪問者のブラウザーを使ってデータを自分のページに取り込むことはできません。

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

// server: false — ブラウザーが取得するので、ページからの fetch になる
const { data: stores } = await useFetch('/api/stores', {
  query: { prefecture },
  server: false,
})
</script>
```

visitor モードは読み取りも確認します。`/api/stores?prefecture=tokyo` のような URL をアドレスバーで開くと 403 になります。

## 有料 API を呼ぶルート

検索ボックス、翻訳ウィジェット、AI アシスタントなどは、あなたの API キーで有料の API を呼ぶことがよくあります。キーはサーバーに置いたままでも、保護しなければルートそのものが、その API への無料の中継地点になってしまいます。レート制限をかけ、有料 API の呼び出しはキャッシュします。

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
// 10分以内の同じ検索は、有料 API ではなくキャッシュから返す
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

キャッシュは、ルートではなくサーバーの関数で行います。ルートの応答には `Cache-Control: private, no-store` が付きますし、Nitro のルートのキャッシュでは、ガードが確認するリクエストヘッダーがハンドラーに届かなくなるためです。

ブラウザーのヘッダーを真似るスクリプトは、このルートを呼び出せます。使われる量は、レート制限で抑えます。[ログイン機能のないサイト](/ja/docs/sites-without-users#防げないこと)も参照してください。

## 同じデータを SSR でも使う場合

最初の結果をサーバーでも描画する場合、visitor モードのルートは、訪問者がどこから来たかによって通ったり拒否されたりします。`useFetch` が、ページのリクエストの `Sec-Fetch-Site` を引き継ぐためです。描画したページは誰でも見られるので、そのルートは public にします。

```ts [server/api/stores.get.ts]
export default defineBffHandler(handler, { access: 'public' })
```

ルートごとに選びます。ブラウザーが取得するデータは `'visitor'`、サーバーがページに描画するデータは `'public'` です。
