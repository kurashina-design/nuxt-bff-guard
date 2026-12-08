---
title: 上流の API を呼ぶ
description: ユーザーのトークンは、ガードの後でハンドラーが付けます。ミドルウェアや routeRules.proxy では付けません。
category: patterns
order: 2
uses: [$fetch, routeRules.proxy, server/utils]
---

BFF の要点は、上流 API の認証情報をブラウザーに持たせないことです。ガードがユーザーを確認した後で、ハンドラーが認証情報を付けて上流 API を呼びます。

```ts [server/utils/upstream.ts]
import type { H3Event } from 'h3'

const base = process.env.UPSTREAM_API_URL!

/** 確認したユーザーとして上流の API を呼ぶ。defineBffHandler の中でだけ使う */
export function upstreamFetch<T>(event: H3Event, path: string, options: Parameters<typeof $fetch>[1] = {}) {
  const user = event.context.user
  if (!user) throw createError({ statusCode: 500, statusMessage: 'upstreamFetch outside the guard' })
  return $fetch<T>(path, {
    ...options,
    baseURL: base,
    headers: { ...options.headers, authorization: `Bearer ${user.accessToken}` },
  })
}
```

```ts [server/api/invoices.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const invoices = await upstreamFetch<Invoice[]>(event, '/invoices', {
    query: { status: getQuery(event).status },
  })
  // ページに必要なものだけを返す
  return invoices.map(({ id, total, dueAt }) => ({ id, total, dueAt }))
})
```

## してはいけないこと

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  routeRules: {
    // ❌ どのハンドラーよりも先に転送する。ガードはこのリクエストを見ない
    '/api/invoices/**': { proxy: 'https://upstream.example.com/invoices/**' },
  },
})
```

```ts [server/middleware/auth-header.ts]
// ❌ 認証されていないものも含め、すべてのリクエストでガードより先に動く
export default defineEventHandler((event) => {
  event.node.req.headers.authorization = `Bearer ${process.env.UPSTREAM_TOKEN}`
})
```
