---
title: Webhook
description: サーバー間のコールバックは server/api の外に置き、送信元の署名を自分で検証します。
category: patterns
order: 4
uses: [server/routes, readRawBody, xssValidator]
---

Webhook は他のサーバーから届きます。ユーザーも Cookie もなく、`Origin` や `Sec-Fetch-Site` のヘッダーもありません。ガードの同一オリジンチェックは、public を含め、`defineBffHandler` で定義したすべての POST に適用されるので、`server/api` に置いた Webhook は必ず 403 になります。

Webhook は、既定では[ビルド時チェック](/ja/docs/route-coverage)の対象外である `server/routes/` に置き、何かを処理する前に送信元の署名を検証します。

```ts [server/routes/webhooks/payments.post.ts]
import { createHmac, timingSafeEqual } from 'node:crypto'

const secret = process.env.PAYMENTS_WEBHOOK_SECRET!

export default defineEventHandler(async (event) => {
  const body = await readRawBody(event, 'utf8') ?? ''
  const signature = getHeader(event, 'x-signature') ?? ''
  const expected = createHmac('sha256', secret).update(body).digest('hex')

  const valid = signature.length === expected.length
    && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  if (!valid) throw createError({ statusCode: 401 })

  await handlePaymentEvent(JSON.parse(body))
  return { received: true }
})
```

このルートは `/webhooks/payments` で公開されます。送信元の SDK に検証用の関数がある場合（Stripe の `constructEvent` など）は、そちらを使ってください。リプレイ攻撃を防ぐためのタイムスタンプも確認してくれます。

## フォルダーを小さく保つ

`server/routes/webhooks/` にあるものには、ユーザーの確認なしでリクエストが届きます。署名を検証するハンドラーだけを置き、このフォルダーへの追加は公開ルートと同じくらい慎重にレビューしてください。`routePatterns` でほかのフォルダーもチェックする場合は、`server/routes/**` とまとめずに個別に列挙します。

```ts [nuxt.config.ts]
bffGuard: {
  verifyUser: './server/auth/verify-user.ts',
  routePatterns: ['server/api/**', 'server/routes/account/**'],
}
```

## 同じパスで動くセキュリティ関連のミドルウェア

`/webhooks/**` でも、モジュールが追加したミドルウェアはハンドラーより先に動きます。次の2つの設定に注意が必要です。

- nuxt-security の `xssValidator` は、既定で POST の本文を検査します。メール本文のように HTML を含むリクエストを 400 で拒否することがあります。
- nuxt-csurf は、トークンのないリクエストを 403 で拒否します。

Webhook ではこの2つを無効にし、レート制限とサイズの制限は残します。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  routeRules: {
    '/webhooks/**': {
      security: { xssValidator: false },
      csurf: false, // nuxt-csurf を使っている場合だけ
    },
  },
})
```
