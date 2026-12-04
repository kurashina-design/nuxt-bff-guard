---
title: Supabase
description: getClaims で Supabase のセッションを確かめ、無効なトークンと障害を分けます。
category: auth
order: 3
uses: ['@nuxtjs/supabase', getClaims, isAuthRetryableFetchError]
---

[@nuxtjs/supabase](https://supabase.nuxtjs.org) はセッションを Cookie に保存します。モジュールの `serverSupabaseUser(event)` は、トークンが無効なときにステータスコードの無いエラーを投げるので、ガードは 503 を返してしまいます。`getClaims()` を自分で呼び、無効なトークンは 401、通信の失敗だけを 503 にします。

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { serverSupabaseClient } from '#supabase/server'

export default (async (event) => {
  const client = await serverSupabaseClient(event)
  const { data, error } = await client.auth.getClaims()

  // Supabase Auth との通信の失敗や 5xx はそのまま通す → 503
  if (error && isAuthRetryableFetchError(error)) throw error
  // セッションが無い、期限切れ、無効なトークン → 401
  if (error || !data?.claims?.sub) throw createError({ statusCode: 401 })

  event.context.user = { id: data.claims.sub, role: data.claims.role }
  return { viaBearer: false }
}) satisfies VerifyUser
```

## Bearer トークンを送るモバイルアプリや CLI

モジュールのサーバー用クライアントは Cookie しか読みません。`Authorization: Bearer <アクセストークン>` を送るクライアントには、トークンを `getClaims` に渡します。

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { serverSupabaseClient } from '#supabase/server'

export default (async (event) => {
  const bearer = /^Bearer[ \t]+(\S+)$/i.exec(getHeader(event, 'authorization') ?? '')?.[1]
  const client = await serverSupabaseClient(event)
  const { data, error } = await client.auth.getClaims(bearer)

  if (error && isAuthRetryableFetchError(error)) throw error
  if (error || !data?.claims?.sub) throw createError({ statusCode: 401 })

  event.context.user = { id: data.claims.sub }
  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

データベースの Row Level Security が最後の守りであることは変わりません。誰がハンドラーまで届くかをガードが決め、どの行が見えるかを RLS が決めます。
