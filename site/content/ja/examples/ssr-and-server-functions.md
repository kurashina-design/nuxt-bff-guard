---
title: SSR とサーバーの関数
description: サーバーでの描画中に自分の API を呼ぶ方法と、HTTP を使わない方法。
category: patterns
order: 4
uses: [useFetch, useRequestFetch, server/utils]
---

サーバーで描画している間、`useFetch('/api/orders')` は同じサーバーの中で API を呼びます。この呼び出しもほかと同じくガードを通るので、利用者の Cookie が必要です。

## Cookie を引き継ぐ

`useFetch` は、届いたリクエストのヘッダーを引き継いでくれます。コンポーネントで `$fetch` を直接使うなら `useRequestFetch()` を使います。

```vue [pages/orders.vue]
<script setup lang="ts">
// useFetch は SSR 中に利用者の Cookie を引き継ぐ
const { data: orders } = await useFetch('/api/orders')

// 手で呼ぶときは、リクエストに結び付いた fetch を使う
const requestFetch = useRequestFetch()
const { data: profile } = await useAsyncData('profile', () => requestFetch('/api/me'))
</script>
```

SSR 中にただの `$fetch('/api/me')` を使うと Cookie が付かず、ガードは 401 を返します。

## サーバーの中では HTTP を使わない

サーバーのコードでデータが必要なら、自分の HTTP のルートではなく関数を呼びます。ガードを二度通ることがなく、外から呼べてしまう内部用のルートもできません。

```ts [server/utils/orders.ts]
export async function listOrders(userId: string) {
  return await db.order.findMany({ where: { userId } })
}
```

```ts [server/api/orders.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(event => listOrders(event.context.user!.id))
```

```ts [server/tasks/send-reminders.ts]
// Nitro のタスク：利用者も HTTP も無いので、ガードは要らない
export default defineTask({
  meta: { description: 'Send order reminders' },
  async run() {
    for (const user of await usersWithOpenOrders()) {
      await sendReminder(user, await listOrders(user.id))
    }
    return { result: 'ok' }
  },
})
```

自分のサーバーしか呼ばないからといって、利用者の確認を省いた「内部用」の HTTP ルートを作らないでください。`server/api` にあるものは、すべてインターネットから届きます。
