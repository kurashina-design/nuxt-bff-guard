---
title: モバイルアプリと CLI
description: ブラウザーと、Bearer トークンを送るクライアントを、1つの BFF で受け付けます。
category: patterns
order: 5
uses: [viaBearer, Authorization]
---

ネイティブアプリやコマンドラインツールは、Cookie も `Origin` も送りません。代わりに `Authorization: Bearer <トークン>` を送ります。`verifyUser` でそのトークンを検証して `viaBearer: true` を返すと、ガードは更新系の同一オリジンチェックを省略します。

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

## 守るべき決まり

- `viaBearer: true` は、トークンを検証した後にだけ返します。ガードはヘッダーが本当に `Bearer <トークン1つ>` の形式かも確認するので、Cookie のリクエストで誤って `true` を返しても効きません。
- Bearer トークンと Cookie の両方が届いた場合は、どちらを使うかを決めておきます。上の例はトークンを使い、Cookie は無視します。
- Bearer トークンを URL やクエリ文字列に含めないでください。ガードのログにはパスが記録され、プロキシのログにも残ります。
