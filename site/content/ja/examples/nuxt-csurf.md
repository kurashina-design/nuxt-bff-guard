---
title: nuxt-csurf で CSRF トークン
description: 同一オリジンチェックに CSRF トークンを重ね、Bearer トークンを使うクライアントは影響を受けないようにします。
category: security
order: 2
uses: [nuxt-csurf, useCsrfFetch, routeRules]
---

ガードは `Sec-Fetch-Site` と `Origin` を確認して、他のサイトからの更新を防ぎます。[nuxt-csurf](https://github.com/morgnism/nuxt-csurf)（nuxt-security の `security.csrf` としても使えます）は、これとは独立した2つ目の対策として、秘密の Cookie とトークンのヘッダーを加えます。社内の方針などで CSRF トークンが求められている場合は、両方を併用して問題ありません。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-csurf', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  csurf: {
    // 既定では DELETE を保護しない。ガードの writeMethods に合わせる
    methodsToProtect: ['POST', 'PUT', 'PATCH', 'DELETE'],
  },
  routeRules: {
    // Bearer トークンで認証するクライアントは CSRF の Cookie を持たない
    '/api/mobile/**': { csurf: false },
    // Webhook は他のサーバーから届く
    '/api/webhooks/**': { csurf: false },
  },
})
```

nuxt-csurf 1.6.6 は `csurf` のルートルールを古い Nitro の型に対して宣言しているため、Nuxt 4.7 では `nuxt typecheck` やエディターが未知のプロパティとして報告します。ルールは実行時に nuxt-csurf が読み取るので、動作には影響しません。

ブラウザーからの更新系のリクエストには、トークンを付けて送ります。

```vue [pages/orders/[id].vue]
<script setup lang="ts">
const route = useRoute()
const { $csrfFetch } = useNuxtApp()

async function cancel() {
  await $csrfFetch(`/api/orders/${route.params.id}`, { method: 'DELETE' })
}
</script>
```

## 2つの対策の違い

| | ガードの同一オリジンチェック | nuxt-csurf |
| --- | --- | --- |
| クライアントの変更 | 不要 | `$csrfFetch` か `useCsrfFetch` を使う |
| `Sec-Fetch-Site` を送らない古いブラウザー | `Origin` で判定する | 動く |
| Bearer トークンを使うクライアント | 検証後はチェックを省略 | ルートごとに除外が必要 |
| 動く場所 | `defineBffHandler` で定義したハンドラーの中 | ミドルウェア（ガードより先） |

nuxt-csurf が先に動くため、トークンのないリクエストには、`verifyUser` が呼ばれる前に nuxt-csurf が 403 を返します。
