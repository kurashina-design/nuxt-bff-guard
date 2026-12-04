---
title: モバイルアプリと CLI
description: ブラウザーと、Bearer トークンを送るクライアントを、ひとつの BFF で受けます。
category: patterns
order: 6
uses: [viaBearer, Authorization]
---

ネイティブアプリやコマンドラインのツールは、Cookie も `Origin` も送りません。送るのは `Authorization: Bearer <トークン>` です。`verifyUser` でそのトークンを検証し、`viaBearer: true` を返します。ガードは更新の同一オリジンの確認を省きます。

```ts [server/auth/verify-user.ts]
import { createError, getHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const authorization = getHeader(event, 'authorization')
  const bearer = /^Bearer[ \t]+(\S+)$/i.exec(authorization ?? '')?.[1]

  if (bearer) {
    event.context.user = await verifyAccessToken(bearer) // 無効なら 401 を投げる
    return { viaBearer: true }
  }
  // 別の方式の Authorization：Cookie に切り替えず拒否する
  if (authorization !== undefined) throw createError({ statusCode: 401 })

  event.context.user = await verifySessionCookie(event)
  return { viaBearer: false }
}) satisfies VerifyUser
```

```bash
curl -X POST https://app.example.com/api/orders \
  -H 'Authorization: Bearer eyJhbGciOi...' \
  -H 'Content-Type: application/json' \
  -d '{"item":"tea","quantity":2}'
```

## 決まり

- `viaBearer: true` は、トークンを検証した後でだけ返します。ガードはヘッダーが本当に `Bearer <トークンひとつ>` かも確かめるので、Cookie のリクエストで誤って `true` を返しても効きません。
- Bearer トークンと Cookie の両方が届いたら、どちらかに決めます。上の例はトークンを使い、Cookie を無視します。
- Bearer トークンを URL やクエリ文字列に載せないでください。ガードのログはパスを記録し、プロキシも記録します。
