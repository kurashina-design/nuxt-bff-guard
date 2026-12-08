---
title: アプリで 401・403・503 を扱う
description: 401 ならログイン画面へ、403 なら理由を表示、503 なら再試行。
category: patterns
order: 7
uses: [$fetch.create, onResponseError]
---

ガードは失敗の種類ごとに異なるステータスを返すので、クライアントはそれぞれに合った対応ができます。

| ステータス | 意味 | クライアントの対応 |
| --- | --- | --- |
| 401 | 有効なセッションがない | ログイン画面に移動する |
| 403 | ログイン済みだが許可されていない（または他のサイトからの更新） | メッセージを表示し、ログイン状態は保つ |
| 503 | 認証基盤の障害 | セッションを保ち、時間をおいて再試行する |

```ts [app/plugins/api.ts]
export default defineNuxtPlugin(() => {
  const api = $fetch.create({
    retry: 2,
    retryStatusCodes: [503],
    retryDelay: 500,
    async onResponseError({ response }) {
      if (response.status === 401 && import.meta.client) {
        await navigateTo('/signin')
      }
    },
  })
  return { provide: { api } }
})
```

```vue [pages/orders.vue]
<script setup lang="ts">
const { $api } = useNuxtApp()
const { data: orders, error } = await useAsyncData('orders', () => $api('/api/orders'))
</script>

<template>
  <p v-if="error?.statusCode === 503">混み合っています。データは無事です。少し待ってからもう一度お試しください。</p>
  <p v-else-if="error?.statusCode === 403">注文を見る権限がありません。</p>
  <OrderList v-else :orders="orders" />
</template>
```

`verifyUser` があらゆる失敗を 401 にしていたら、認証基盤に障害が起きたとき、すべてのユーザーが一斉にログイン画面へ送られてしまいます。ガードが想定外のエラーに 503 を返すのはそのためです。
