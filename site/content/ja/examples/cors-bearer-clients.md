---
title: 別のオリジンのフロントエンド
description: Bearer トークンで BFF を呼び出す別のアプリのために、nuxt-security で CORS を設定します。
category: security
order: 3
uses: [nuxt-security, corsHandler, viaBearer]
---

BFF は通常、自分のページから呼び出されます。別のオリジン（たとえば `https://admin.example.com`）にある2つ目のフロントエンドから呼び出す必要がある場合は、Bearer トークンと CORS を使います。別のオリジンからの Cookie を使った更新は、同一オリジンチェックで拒否されます。これは意図した動作です。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-security', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  security: {
    corsHandler: false, // アプリ全体では切り…
  },
  routeRules: {
    // …別のオリジンが使う API だけで有効にする
    '/api/admin/**': {
      security: {
        corsHandler: {
          origin: ['https://admin.example.com'],
          methods: ['GET', 'POST', 'PATCH', 'DELETE'],
          allowHeaders: ['authorization', 'content-type'],
          credentials: false, // オリジンをまたいで Cookie は使わない
        },
      },
    },
  },
})
```

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const bearer = /^Bearer[ \t]+(\S+)$/i.exec(getHeader(event, 'authorization') ?? '')?.[1]
  if (bearer) {
    event.context.user = await verifyAccessToken(bearer) // 無効なら 401 を投げる
    return { viaBearer: true }
  }
  event.context.user = await verifySessionCookie(event) // 自分のページ
  return { viaBearer: false }
}) satisfies VerifyUser
```

CORS のプリフライトリクエスト（`OPTIONS`）には、ルーターより先に nuxt-security のミドルウェアが応答するので、`verifyUser` には届きません。続く本来のリクエストは Bearer トークンを持っています。`verifyUser` が `viaBearer: true` を返せば、ガードは同一オリジンチェックを省略します。他のサイトが、あなたのトークンを勝手に付けることはできないためです。
