---
title: レコードごとの認可
description: 利用者が誰かはガードが決め、何に触れてよいかはハンドラーが決めます。
category: patterns
order: 1
uses: [event.context, createError]
---

`verifyUser` が答えるのは「このアプリにサインインした利用者か」です。その利用者が注文 42 を見てよいかは分かりません。その確認は、クエリのすぐ横、ハンドラーで行います。

```ts [server/auth/verify-user.ts]
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const { user } = await requireUserSession(event) // nuxt-auth-utils や自前の確認
  event.context.user = { id: user.id, tenantId: user.tenantId }
  return { viaBearer: false }
}) satisfies VerifyUser
```

```ts [server/api/orders/[id].get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const user = event.context.user!
  const id = getRouterParam(event, 'id')!

  // 読み込んでから確かめるのではなく、クエリを利用者のテナントに絞る
  const order = await db.order.findFirst({ where: { id, tenantId: user.tenantId } })

  // 403 ではなく 404：別のテナントに注文があることを明かさない
  if (!order) throw createError({ statusCode: 404 })
  return order
})
```

```ts [server/types/context.d.ts]
declare module 'h3' {
  interface H3EventContext {
    user?: { id: string, tenantId: string }
  }
}

// nuxt-auth-utils：セッションに保存する利用者の項目
declare module '#auth-utils' {
  interface User {
    id: string
    tenantId: string
  }
}
export {}
```

ハンドラーが投げたエラーは、ガードを通ってそのまま返ります。401/403/503 への振り分けは `verifyUser` にだけ当てはまります。
