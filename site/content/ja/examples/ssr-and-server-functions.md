---
title: SSR とサーバーの関数
description: SSR 中に自分の API を呼ぶ方法と、HTTP を使わずに済ませる方法。
category: patterns
order: 3
uses: [useFetch, useRequestFetch, server/utils]
---

SSR の最中、`useFetch('/api/orders')` は同じサーバーの中で API を呼び出します。この呼び出しもほかのリクエストと同じくガードを通るので、ユーザーの Cookie が必要です。

## Cookie を引き継ぐ

`useFetch` は、届いたリクエストのヘッダーを引き継ぎます。コンポーネントで `$fetch` を直接使う場合は、`useRequestFetch()` を使います。

```vue [pages/orders.vue]
<script setup lang="ts">
// useFetch は SSR 中にユーザーの Cookie を引き継ぐ
const { data: orders } = await useFetch('/api/orders')

// 手で呼ぶときは、リクエストに結び付いた fetch を使う
const requestFetch = useRequestFetch()
const { data: profile } = await useAsyncData('profile', () => requestFetch('/api/me'))
</script>
```

SSR 中に素の `$fetch('/api/me')` を使うと Cookie が付かず、ガードは 401 を返します。

## サーバーの中では HTTP を使わない

サーバー側のコードでデータが必要なら、自分の HTTP ルートではなく関数を呼び出します。ガードを二重に通ることがなく、外部から呼べてしまう内部用のルートも生まれません。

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
// Nitro のタスク：ユーザーも HTTP リクエストもないので、ガードは要らない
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

自分のサーバーからしか呼ばないからといって、ユーザーの確認を省いた「内部用」の HTTP ルートを作らないでください。`server/api` にあるものは、すべてインターネットから届きます。
