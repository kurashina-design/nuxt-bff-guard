---
title: ロールとアプリ全体の利用資格
description: 利用者のまとまりは verifyUser で拒否し、ロールはルートごとに確かめます。
category: patterns
order: 2
uses: [verifyUser, '403']
---

似ていても、置き場所の違う2種類の決まりがあります。

- **アプリ全体**：「停止中のアカウントはアプリをまったく使えない」。`verifyUser` に置いて 403 を投げます。来年追加するルートを含め、保護するすべてのルートで守られます。
- **ルートごと**：「価格を変えられるのは管理者だけ」。そのルートで確かめます。ルートのレビューをする人の目に入ります。

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const { user } = await requireUserSession(event)
  if (user.status === 'suspended') throw createError({ statusCode: 403 })
  event.context.user = user
  return { viaBearer: false }
}) satisfies VerifyUser
```

```ts [server/types/auth.d.ts]
// nuxt-auth-utils：セッションに保存する利用者の項目
declare module '#auth-utils' {
  interface User {
    id: string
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

default export は `defineBffHandler` のままにし、`requireRole` のような補助関数は中で呼びます。`export default defineAdminHandler(...)` のような独自のラッパーは、[ビルド時の検査](/ja/docs/route-coverage)で失敗します。これは意図したものです。保護していることが、ルートのファイルで見えるようにするためです。
