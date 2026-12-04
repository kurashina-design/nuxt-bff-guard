---
title: nuxt-security でヘッダー、CSP、リクエストの制限
description: ガードと並べる nuxt-security の基本の設定を、BFF 向けに調整します。
category: security
order: 2
uses: [nuxt-security, headers, requestSizeLimiter, allowedMethodsRestricter]
---

ガードはセキュリティのヘッダーや Content Security Policy を設定しません。それは nuxt-security が厳しめの既定値で行います。この設定は、ページには既定値を残し、API を調整します。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-security', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  security: {
    // ページ：nonce 付きの厳しい CSP、HSTS、そのほかの既定値
    nonce: true,
    headers: {
      contentSecurityPolicy: {
        'script-src': ["'self'", "'nonce-{{nonce}}'", "'strict-dynamic'"],
        'connect-src': ["'self'"], // ブラウザーは自分の BFF とだけ通信する
      },
    },
    requestSizeLimiter: {
      maxRequestSizeInBytes: 200_000,
      maxUploadFileRequestInBytes: 8_000_000,
    },
  },
  routeRules: {
    // API が使うメソッドだけを許す
    '/api/**': {
      security: { allowedMethodsRestricter: { methods: ['GET', 'POST', 'PATCH', 'DELETE'] } },
    },
    // アップロードのルートだけ大きくする
    '/api/files': {
      security: { requestSizeLimiter: { maxUploadFileRequestInBytes: 50_000_000 } },
    },
  },
})
```

## どの層が応答するか

| ステータス | 応答するもの | ガードより先か |
| --- | --- | --- |
| 413 | requestSizeLimiter | 先 |
| 405 | allowedMethodsRestricter | 先 |
| 429 | rateLimiter | 先 |
| 400 | xssValidator | 先 |
| 401 / 403 / 503 | Nuxt BFF Guard | – |

`connect-src 'self'` は BFF の考え方に合います。ブラウザーは自分のサーバーだけを呼び、上流の API はハンドラーから呼びます。
