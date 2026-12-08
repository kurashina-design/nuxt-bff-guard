---
title: Auth.js（@sidebase/nuxt-auth）
description: Auth.js のセッションを確認し、同じ JWT を Bearer トークンとしても受け付けます。
category: auth
order: 2
uses: ['@sidebase/nuxt-auth', getServerSession, getToken]
---

[@sidebase/nuxt-auth](https://auth.sidebase.io) は、Auth.js（NextAuth）を Nuxt で使うためのモジュールです。サーバー側では、`#auth` の `getServerSession(event)` がセッションか `null` を返します。

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { getServerSession } from '#auth'

export default (async (event) => {
  // ログインしていなければ null。設定の誤りは 500 を投げる → ガードは 503
  const session = await getServerSession(event)
  if (!session?.user) throw createError({ statusCode: 401 })
  event.context.user = session.user
  return { viaBearer: false }
}) satisfies VerifyUser
```

## Bearer トークンも受け付ける

JWT 方式のセッションなら、`getToken({ event })` がセッションのトークンを復号します。まずセッションの Cookie を見て、Cookie がないときだけ `Authorization: Bearer` を使います。`viaBearer: true` を返すのは、その場合だけです。

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { getToken } from '#auth'

const sessionCookies = ['next-auth.session-token', '__Secure-next-auth.session-token']

export default (async (event) => {
  const token = await getToken({ event }) // ない、または無効なら null
  if (!token?.sub) throw createError({ statusCode: 401 })

  const cookieHeader = getHeader(event, 'cookie') ?? ''
  // 大きなセッションは next-auth.session-token.0 のように分割される
  const usedCookie = sessionCookies.some(name => cookieHeader.includes(name))
  event.context.user = { id: token.sub }
  return { viaBearer: !usedCookie }
}) satisfies VerifyUser
```

ガードはヘッダーの形式も自分で確認するので、`viaBearer` が効くのは、リクエストに実際に Bearer トークンが付いているときだけです。

::note
Auth.js のエンドポイント（既定は `/api/auth/*`）は、`server/api/auth/[...].ts` に置くモジュールの `NuxtAuthHandler` が提供します。このファイル1つを public にします：`export default defineBffHandler(NuxtAuthHandler({ ... }), { access: 'public' })`。Auth.js は自分の POST エンドポイントで独自の CSRF トークンを使います。コールバックを自分のサイトへ POST する認証基盤（Sign in with Apple の `response_mode=form_post` など）は、同一オリジンチェックで拒否されます。その場合は、リダイレクト方式のコールバックを使ってください。
::
