---
title: Webhook
description: サーバー間のコールバックは server/api の外に置き、署名を自分で確かめます。
category: patterns
order: 5
uses: [server/routes, readRawBody, xssValidator]
---

Webhook は他のサーバーから届きます。利用者も Cookie も無く、`Origin` や `Sec-Fetch-Site` のヘッダーもありません。ガードの同一オリジンの確認は、公開かどうかに関係なく包んだすべての POST にかかるので、`server/api` に置いた Webhook は必ず 403 になります。

Webhook は、既定の[ルート検査](/ja/docs/route-coverage)の対象外の `server/routes/` に置き、何かをする前に送り手の署名を確かめます。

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

このルートは `/webhooks/payments` で公開されます。送り手の SDK に検証用の関数があれば（Stripe の `constructEvent` など）、そちらを使ってください。再送攻撃を防ぐためのタイムスタンプも確かめてくれます。

## フォルダーを小さく保つ

`server/routes/webhooks/` にあるものは、利用者なしで届きます。署名を確かめるハンドラーだけを置き、このフォルダーへの追加は公開ルートと同じくらい慎重にレビューしてください。`routePatterns` でほかのフォルダーも検査するなら、`server/routes/**` ではなく個別に並べます。

```ts [nuxt.config.ts]
bffGuard: {
  verifyUser: './server/auth/verify-user.ts',
  routePatterns: ['server/api/**', 'server/routes/account/**'],
}
```

## 同じパスで動くセキュリティのミドルウェア

`/webhooks/**` でも、モジュールのミドルウェアはハンドラーより先に動きます。2つの設定に注意が要ります。

- nuxt-security の `xssValidator` は、既定で POST の本文を検査します。メールの本文のように HTML を含む本文を 400 で弾くことがあります。
- nuxt-csurf は、トークンの無いリクエストを 403 で拒否します。

Webhook ではこの2つを切り、レート制限と大きさの制限は残します。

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
