---
title: Clerk
description: Clerk のミドルウェアが event に設定した認証情報を読み取ります。
category: auth
order: 4
uses: ['@clerk/nuxt', 'event.context.auth']
---

[@clerk/nuxt](https://clerk.com/docs/references/nuxt/overview) は、ルートのハンドラーより先にすべてのリクエストを認証する、サーバーミドルウェアを追加します。その結果は `event.context.auth` の関数で読み取れます。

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

Clerk の組織は、アプリ全体の利用可否（403）の判定に向いています。

```ts
const auth = event.context.auth()
if (!auth.isAuthenticated) throw createError({ statusCode: 401 })
if (!auth.orgId) throw createError({ statusCode: 403 }) // ログイン済みだが、どの組織にも属していない
```

::note
Clerk のミドルウェアはガードより先に動きます。Clerk に接続できないときはミドルウェア自身が応答するため、その部分にはガードの 503 の扱いは適用されません。
::
