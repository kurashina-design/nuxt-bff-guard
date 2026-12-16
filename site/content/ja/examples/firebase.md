---
title: Firebase Authentication
description: ブラウザーにはセッション Cookie、アプリには ID トークン。エラーコードを 401 と 503 に振り分けます。
category: auth
order: 5
uses: [firebase-admin, verifySessionCookie, verifyIdToken]
---

Firebase Admin SDK は、セッション Cookie を `verifySessionCookie` で、ID トークンを `verifyIdToken` で検証します。エラーには `auth/id-token-expired` のようなコードが付きます。認証情報のエラーは 401 にし、基盤側のエラーは 503 になるようにそのまま投げます。

```ts [server/auth/firebase-admin.ts]
import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

export const auth = getAuth(getApps()[0] ?? initializeApp())
```

```ts [server/auth/verify-user.ts]
import { createError, getCookie, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { auth } from './firebase-admin'

// ユーザーの認証情報ではなく、基盤や設定の失敗を表すコード
const infrastructure = new Set(['auth/internal-error', 'auth/invalid-credential', 'auth/project-not-found'])

export default (async (event) => {
  const authorization = getHeader(event, 'authorization')
  const bearer = /^Bearer[ \t]+([^\s,]+)$/i.exec(authorization ?? '')?.[1]
  const session = getCookie(event, '__session')

  if (!bearer && (authorization !== undefined || !session)) {
    throw createError({ statusCode: 401 })
  }

  try {
    const decoded = bearer
      ? await auth.verifyIdToken(bearer, true)
      : await auth.verifySessionCookie(session!, true)
    const roles: unknown = decoded.roles
    event.context.user = {
      uid: decoded.uid,
      roles: Array.isArray(roles) && roles.every(role => typeof role === 'string') ? roles : [],
    }
  }
  catch (error) {
    const code = (error as { code?: string }).code ?? ''
    if (code.startsWith('auth/') && !infrastructure.has(code)) {
      throw createError({ statusCode: 401 }) // 期限切れ、失効、無効化、不正な形式など
    }
    throw error // app/network-error など → 503
  }

  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

2つ目の引数の `true` は、セッションが失効していないかを確認する指定で、Firebase への通信が発生します。この通信に失敗すると `app/network-error` が返り、503 になります。

::note
Firebase が Google の公開鍵を取得できなかったとき、SDK は不正な形式のトークンと同じ `auth/argument-error` を返します。このまれなケースは 401 になります。鍵はキャッシュされるので、起きるのは鍵の更新時だけです。
::

```ts [server/types/auth.d.ts]
import 'h3'

declare module 'h3' {
  interface H3EventContext {
    user?: { uid: string; roles: string[] }
  }
}
```

public・visitor モードでは `verifyUser` が呼ばれず、`event.context.user` は設定されません。`requireUser` の補助関数は [ハンドラーにユーザー情報を渡す](/ja/docs/verify-user#ハンドラーにユーザー情報を渡す) を参照してください。

## セッション Cookie を作る

ID トークンをセッション Cookie に交換するルートは、Cookie ができる前に動くので public にします。POST なので、自分のオリジンからのリクエストであることは引き続き求めます。

```ts [server/api/session.post.ts]
import { defineBffHandler } from '#bff-guard'
import { auth } from '../auth/firebase-admin'

const expiresIn = 1000 * 60 * 60 * 24 * 5 // 5日

export default defineBffHandler(async (event) => {
  const { idToken } = await readBody<{ idToken: string }>(event)
  const decoded = await auth.verifyIdToken(idToken).catch(() => null)
  if (!decoded || Date.now() / 1000 - decoded.auth_time > 5 * 60) {
    throw createError({ statusCode: 401 }) // 直前のログインだけ受け付ける
  }
  const cookie = await auth.createSessionCookie(idToken, { expiresIn })
  setCookie(event, '__session', cookie, { maxAge: expiresIn / 1000, httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
  return { ok: true }
}, { access: 'public' })
```
