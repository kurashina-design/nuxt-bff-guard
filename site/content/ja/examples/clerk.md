---
title: Clerk
description: Clerk のミドルウェアが event に置いた認証情報を読みます。
category: auth
order: 4
uses: ['@clerk/nuxt', 'event.context.auth']
---

[@clerk/nuxt](https://clerk.com/docs/references/nuxt/overview) は、ルートのハンドラーより先に、すべてのリクエストを認証するサーバーのミドルウェアを追加します。結果は `event.context.auth` の関数で読めます。

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const auth = event.context.auth()
  if (!auth.isAuthenticated || !auth.userId) throw createError({ statusCode: 401 })

  event.context.user = { id: auth.userId, orgId: auth.orgId }
  // Authorization ヘッダーがあれば、Clerk はそれだけで認証する
  const bearer = getHeader(event, 'authorization')?.startsWith('Bearer ') ?? false
  return { viaBearer: bearer }
}) satisfies VerifyUser
```

## 組織とロール

Clerk の組織は、アプリ全体の 403 の決まりに向いています。

```ts
const auth = event.context.auth()
if (!auth.isAuthenticated) throw createError({ statusCode: 401 })
if (!auth.orgId) throw createError({ statusCode: 403 }) // サインイン済みだが、どの組織にも属していない
```

::note
Clerk のミドルウェアはガードより先に動きます。Clerk に届かないときはミドルウェアが自分で応答するので、その部分にはガードの 503 の扱いは当てはまりません。
::
