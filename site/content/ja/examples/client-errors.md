---
title: アプリで 401、403、503 を扱う
description: 401 ならサインインへ、403 なら説明を、503 なら再試行を。
category: patterns
order: 9
uses: [$fetch.create, onResponseError]
---

ガードは失敗ごとに別のステータスを返すので、クライアントは正しく反応できます。

| ステータス | 意味 | クライアントの反応 |
| --- | --- | --- |
| 401 | 有効なセッションが無い | サインインへ移る |
| 403 | サインイン済みだが許可されていない（またはクロスサイトの更新） | メッセージを出し、サインインは保つ |
| 503 | 認証基盤の障害 | セッションを保ち、後で再試行する |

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

`verifyUser` がどんな失敗も 401 にしていたら、認証基盤の障害のときに、すべての利用者が一斉にサインインの画面へ送られます。ガードが想定外のエラーに 503 を返すのはそのためです。
