---
title: nuxt-security でレート制限
description: verifyUser が動く前に、資格情報の総当たりやトークンの推測を遅らせます。
category: security
order: 1
uses: [nuxt-security, rateLimiter, routeRules]
---

[nuxt-security](https://nuxt-security.vercel.app) は、レート制限をサーバーのミドルウェアとして追加します。Nitro はルートのハンドラーより先にミドルウェアを動かすので、制限を超えたリクエストには、`verifyUser` が認証基盤を一度も呼ばないうちに 429 が返ります。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-security', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  security: {
    rateLimiter: {
      tokensPerInterval: 150,
      interval: 300_000, // 5分
      headers: true, // x-ratelimit-* の応答ヘッダー
      // プロキシの後ろでは、プロキシが設定するヘッダーを指定する。
      // 指定しないと、クライアント自身が送る X-Forwarded-For で区別される
      ipHeader: 'x-real-ip',
      driver: { name: 'redis', options: { url: process.env.REDIS_URL } },
    },
  },
  routeRules: {
    // 公開のサインインのルートは、ずっと小さな枠にする
    '/api/session': {
      security: { rateLimiter: { tokensPerInterval: 5, interval: 60_000 } },
    },
    '/api/auth/**': {
      security: { rateLimiter: { tokensPerInterval: 10, interval: 60_000 } },
    },
  },
})
```

制限は IP と、当てはまったルールごとに数えます。ひとつのルールの下にあるパスは、同じ枠を共有します。既定の保存先はメモリー上の LRU キャッシュでプロセスごとなので、複数のインスタンスで動かすときは Redis などの共有のドライバーを使ってください。

## ガードより先に動く利点

- 無効なトークンが大量に来ても、認証基盤には負担がかかりません。
- `verifyUser` を呼ばない公開のサインインのルートも制限できます。
- サインインした利用者による乱用からも、ハンドラーが呼ぶ上流を守れます。
