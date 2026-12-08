---
title: ロールとレコード単位の認可
description: ユーザーが誰かはガードが確認します。アプリ全体、ルート、個々のレコードの利用可否を、それぞれどこで確認するか。
category: patterns
order: 1
uses: [verifyUser, event.context, createError, '403']
---

`verifyUser` が答えるのは「このアプリにログインしたユーザーか」です。似ているようで、確認する場所が異なる問いがほかに3つあります。

| 問い | 確認する場所 | 許可しないときの応答 |
| --- | --- | --- |
| このユーザーはアプリをそもそも使えるか（利用停止中のアカウントなど） | `verifyUser` | 403 |
| このユーザーはこのルートを使えるか（価格を変更できるのは管理者だけ、など） | ルートの中で、補助関数を使って | 403 |
| このユーザーはこのレコードを見てよいか（別のテナントの注文 42 など） | ハンドラーの中で、クエリで | 404 |

## アプリ全体の決まりは verifyUser に

`verifyUser` に書いた決まりは、来年追加するルートも含め、user モードのすべてのルートに適用されます。

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const { user } = await requireUserSession(event) // nuxt-auth-utils、または自前の処理
  if (user.status === 'suspended') throw createError({ statusCode: 403 })
  event.context.user = user
  return { viaBearer: false }
}) satisfies VerifyUser
```

```ts [server/types/auth.d.ts]
// nuxt-auth-utils：セッションにユーザーごとに保存する項目
declare module '#auth-utils' {
  interface User {
    id: string
    tenantId: string
    status: 'active' | 'suspended'
    roles: ('admin' | 'editor')[]
  }
}

declare module 'h3' {
  interface H3EventContext {
    user?: import('#auth-utils').User
  }
}
export {}
```

## ルートごとのロール

ロールの確認は、そのルート自身に書きます。そのルートをレビューする人の目に入るようにするためです。

```ts [server/utils/require-role.ts]
import type { H3Event } from 'h3'

export function requireRole(event: H3Event, role: 'admin' | 'editor') {
  const user = event.context.user
  if (!user?.roles.includes(role)) throw createError({ statusCode: 403 })
  return user
}
```

```ts [server/api/admin/prices.patch.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  requireRole(event, 'admin')
  const body = await readValidatedBody(event, validatePriceChange)
  return await updatePrices(body)
})
```

default export は `defineBffHandler` のままにし、`requireRole` のような補助関数はその中で呼び出します。`export default defineAdminHandler(...)` のような独自の関数でルートを定義すると、[ビルド時チェック](/ja/docs/route-coverage)が失敗します。これは意図した動きで、保護がルートファイルの上で見えるようにするためです。

## レコードはハンドラーで

このユーザーが注文 42 を見てよいかは、ガードには分かりません。クエリのすぐそばで確認します。

```ts [server/api/orders/[id].get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const user = event.context.user!
  const id = getRouterParam(event, 'id')!

  // 読み込んでから確認するのではなく、クエリをユーザーのテナントに絞る
  const order = await db.order.findFirst({ where: { id, tenantId: user.tenantId } })

  // 403 ではなく 404：別のテナントに注文があることを知らせない
  if (!order) throw createError({ statusCode: 404 })
  return order
})
```

ハンドラーが投げたエラーは、ガードを通ってそのままクライアントに返ります。401・403・503 への振り分けは、`verifyUser` にだけ適用されます。
