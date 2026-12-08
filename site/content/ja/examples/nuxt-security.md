---
title: nuxt-security との併用
description: nuxt-security のレート制限、セキュリティヘッダー、CSP、リクエストの制限を、ガードのアクセス制御と組み合わせます。
category: security
order: 1
uses: [nuxt-security, rateLimiter, headers, requestSizeLimiter, allowedMethodsRestricter]
---

ガードが判定するのは、ルートのハンドラーを実行してよいかどうかです。リクエストの回数やサイズの制限、セキュリティヘッダーや Content Security Policy の設定は行いません。これらは [nuxt-security](https://nuxt-security.vercel.app) が担当し、両方を併用できます。次の設定は、ページには nuxt-security の厳しい既定値をそのまま使い、BFF に合わせて調整したものです。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-security', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  security: {
    // ページ：nonce を使う厳しい CSP、HSTS、その他の既定値
    nonce: true,
    headers: {
      contentSecurityPolicy: {
        'script-src': ["'self'", "'nonce-{{nonce}}'", "'strict-dynamic'"],
        'connect-src': ["'self'"], // ブラウザーの通信先は自分の BFF だけ
      },
    },
    rateLimiter: {
      tokensPerInterval: 150,
      interval: 300_000, // 5分
      headers: true, // x-ratelimit-* の応答ヘッダー
      // プロキシの後ろでは、プロキシが設定するヘッダーを指定する。
      // 指定しないと、クライアントが送る X-Forwarded-For で枠が決まってしまう
      ipHeader: 'x-real-ip',
      driver: { name: 'redis', options: { url: process.env.REDIS_URL } },
    },
    requestSizeLimiter: {
      maxRequestSizeInBytes: 200_000,
      maxUploadFileRequestInBytes: 8_000_000,
    },
  },
  routeRules: {
    // API が使うメソッドだけを許可する
    '/api/**': {
      security: { allowedMethodsRestricter: { methods: ['GET', 'POST', 'PATCH', 'DELETE'] } },
    },
    // 公開のログイン用ルートは、ずっと小さい枠にする
    '/api/session': {
      security: { rateLimiter: { tokensPerInterval: 5, interval: 60_000 } },
    },
    '/api/auth/**': {
      security: { rateLimiter: { tokensPerInterval: 10, interval: 60_000 } },
    },
    // アップロード用のルートだけ上限を大きくする
    '/api/files': {
      security: { requestSizeLimiter: { maxUploadFileRequestInBytes: 50_000_000 } },
    },
  },
})
```

## それぞれの層が返すステータス

nuxt-security は、各チェックをサーバーミドルウェアとして追加します。Nitro 2.14 では、ミドルウェアはどのルートのハンドラーよりも先に動くので、これらの応答はガードより先に返ります（[適用範囲とキャッシュ](/ja/docs/scope#ガードより先に動くもの)を参照）。

| ステータス | 返すもの | ガードより先か |
| --- | --- | --- |
| 413 | requestSizeLimiter | はい |
| 405 | allowedMethodsRestricter | はい |
| 429 | rateLimiter | はい |
| 400 | xssValidator | はい |
| 401 / 403 / 503 | Nuxt BFF Guard | – |

## レート制限をガードの前に置く理由

- 無効なトークンが大量に送られても、`verifyUser` が認証基盤を一度も呼ばないうちに 429 で応答します。
- `verifyUser` を通らない、公開のログイン用ルートも制限できます。
- ログイン済みのユーザーによる乱用からも、ハンドラーが呼ぶ上流 API を守れます。

レート制限は IP と、一致したルールごとに数えるので、1つのルールに当てはまるパスは同じ枠を共有します。既定の保存先はプロセスごとのメモリー（LRU キャッシュ）です。複数のインスタンスで動かす場合は、Redis などの共有のドライバーを使ってください。この例の Redis ドライバーを使うには、アプリに `ioredis` パッケージをインストールする必要があります。

## Content Security Policy

`connect-src 'self'` は BFF の考え方に合っています。ブラウザーが呼ぶのは自分のサーバーだけで、上流の API はハンドラーから呼び出します。
