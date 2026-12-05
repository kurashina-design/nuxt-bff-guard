---
title: Auth.js（@sidebase/nuxt-auth）
description: Auth.js のセッションを確かめ、同じ JWT を Bearer トークンとしても受け付けます。
category: auth
order: 2
uses: ['@sidebase/nuxt-auth', getServerSession, getToken]
---

[@sidebase/nuxt-auth](https://auth.sidebase.io) は Auth.js（NextAuth）を包んだモジュールです。サーバーでは `#auth` の `getServerSession(event)` がセッションか `null` を返します。

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { getServerSession } from '#auth'

export default (async (event) => {
  // サインインしていなければ null。設定の誤りは 500 を投げる → ガードは 503
  const session = await getServerSession(event)
  if (!session?.user) throw createError({ statusCode: 401 })
  event.context.user = session.user
  return { viaBearer: false }
}) satisfies VerifyUser
```

## Bearer トークンも受け付ける

JWT のセッション方式なら、`getToken({ event })` がセッションのトークンを復号します。先にセッションの Cookie を読み、Cookie が無いときだけ `Authorization: Bearer` を使います。その場合だけ `viaBearer: true` を返します。

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { getToken } from '#auth'

const sessionCookies = ['next-auth.session-token', '__Secure-next-auth.session-token']

export default (async (event) => {
  const token = await getToken({ event }) // 無い・無効なら null
  if (!token?.sub) throw createError({ statusCode: 401 })

  const cookieHeader = getHeader(event, 'cookie') ?? ''
  // 大きなセッションは next-auth.session-token.0 のように分割される
  const usedCookie = sessionCookies.some(name => cookieHeader.includes(name))
  event.context.user = { id: token.sub }
  return { viaBearer: !usedCookie }
}) satisfies VerifyUser
```

ガードはヘッダーの形も自分で確かめるので、`viaBearer` が効くのは、リクエストに本当に Bearer トークンが付いているときだけです。

::note
Auth.js のエンドポイント（既定は `/api/auth/*`）は、`server/api/auth/[...].ts` に書くモジュールの `NuxtAuthHandler` が作ります。このファイルひとつを公開にします：`export default defineBffHandler(NuxtAuthHandler({ ... }), { access: 'public' })`。Auth.js は自分の POST エンドポイントに独自の CSRF トークンを使います。コールバックを自分のサイトから POST してくる認証基盤（Sign in with Apple のような `response_mode=form_post`）は、同一オリジンの確認で拒否されます。それらにはリダイレクト方式のコールバックを使ってください。
::
