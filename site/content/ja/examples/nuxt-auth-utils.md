---
title: nuxt-auth-utils
description: nuxt-auth-utils の暗号化された Cookie セッションでユーザーを確認します。
category: auth
order: 1
uses: [nuxt-auth-utils, requireUserSession]
---

[nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils) は、セッションを暗号化した Cookie に保存します。サーバー用の関数は自動インポートされ、`requireUserSession` はログインしていなければ 401 を投げます。ガードはそれを 401 としてクライアントに返します。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-auth-utils', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
})
```

```ts [server/auth/verify-user.ts]
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  // セッションがなければ statusCode 401 を投げる → ガードは 401
  const { user } = await requireUserSession(event)
  event.context.user = user
  // セッションは Cookie で、Bearer トークンではない
  return { viaBearer: false }
}) satisfies VerifyUser
```

セッションを作るルートと削除するルートは、セッションがなくても動く必要があるので public にします。

```ts [server/api/auth/login.post.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const { email, password } = await readBody(event)
  const user = await findUserByPassword(email, password) // 自前の確認
  if (!user) throw createError({ statusCode: 401 })
  await setUserSession(event, { user: { id: user.id, name: user.name } })
  return { ok: true }
}, { access: 'public' })
```

```ts [server/api/auth/logout.post.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  await clearUserSession(event)
  return { ok: true }
}, { access: 'public' })
```

どちらも POST なので、ガードは自分のオリジンからのリクエストであることを求めます。他のサイトに置いた偽のフォームから、ユーザーを勝手にログインさせたりログアウトさせたりすることはできません。

::note
nuxt-auth-utils の OAuth 用ハンドラー（`defineOAuthGitHubEventHandler` など）は、通常、既定の `routePatterns` の外にある `server/routes/auth/` に置きます。これらはブラウザーをリダイレクトし、認証基盤からの応答を自分で検証するので、ガードは不要です。
::
