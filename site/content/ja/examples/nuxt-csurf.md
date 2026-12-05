---
title: nuxt-csurf で CSRF トークン
description: オリジンの確認に CSRF トークンを重ね、Bearer のクライアントは壊さないようにします。
category: security
order: 3
uses: [nuxt-csurf, useCsrfFetch, routeRules]
---

ガードは `Sec-Fetch-Site` と `Origin` を確かめて、クロスサイトからの更新を止めます。[nuxt-csurf](https://github.com/morgnism/nuxt-csurf)（nuxt-security の `security.csrf` でも使えます）は、それとは独立した2つめの守りを加えます。秘密の Cookie とトークンのヘッダーです。方針として CSRF トークンが求められているなら、両方使って構いません。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-csurf', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  csurf: {
    // 既定では DELETE を守らない。ガードの writeMethods に合わせる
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

nuxt-csurf 1.6.6 は `csurf` のルートルールを古い Nitro の型に宣言しているため、Nuxt 4.7 では `nuxt typecheck` やエディターが未知のプロパティとして報告します。ルールは実行時に nuxt-csurf が読むので、動作には影響しません。

ブラウザーからの更新はトークンを付けて送ります。

```vue [pages/orders/[id].vue]
<script setup lang="ts">
const route = useRoute()
const { $csrfFetch } = useNuxtApp()

async function cancel() {
  await $csrfFetch(`/api/orders/${route.params.id}`, { method: 'DELETE' })
}
</script>
```

## 2つの確認の違い

| | ガードのオリジン確認 | nuxt-csurf |
| --- | --- | --- |
| クライアントの変更 | 要らない | `$csrfFetch` か `useCsrfFetch` |
| `Sec-Fetch-Site` の無い古いブラウザー | `Origin` を使う | 動く |
| Bearer のクライアント | 検証の後は省く | ルートごとに除外が必要 |
| 動く場所 | 包んだハンドラーの中 | ミドルウェア（ガードより先） |

nuxt-csurf が先に動くので、トークンの無いリクエストには、`verifyUser` が呼ばれる前に nuxt-csurf の 403 が返ります。
