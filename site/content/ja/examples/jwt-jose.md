---
title: OpenID Connect の認証基盤（JWT）
description: Auth0、Keycloak、Cognito、Entra ID などのアクセストークンを jose で検証します。
category: auth
order: 6
uses: [jose, jwtVerify, createRemoteJWKSet]
---

多くの認証基盤は、JWKS の URL で公開した鍵で署名した JWT を発行します。[jose](https://github.com/panva/jose) を使えば、認証基盤の SDK を使わずに検証できます。Auth0、Keycloak、Amazon Cognito、Microsoft Entra ID、Zitadel などで使えます。

```ts [server/auth/verify-user.ts]
import { createError, getCookie, getHeader } from 'h3'
import { createRemoteJWKSet, errors, jwtVerify } from 'jose'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

const issuer = process.env.OIDC_ISSUER! // 例：https://example.eu.auth0.com/
const audience = process.env.OIDC_AUDIENCE! // API の識別子
// 一度だけ作る。鍵はキャッシュされ、知らない鍵 ID が来たら取り直す
const jwks = createRemoteJWKSet(new URL('.well-known/jwks.json', issuer))

export default (async (event) => {
  const bearer = /^Bearer[ \t]+(\S+)$/i.exec(getHeader(event, 'authorization') ?? '')?.[1]
  const token = bearer ?? getCookie(event, 'access_token')
  if (!token) throw createError({ statusCode: 401 })

  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience })
    event.context.user = { id: payload.sub!, scope: String(payload.scope ?? '') }
  }
  catch (error) {
    // JWKS のエンドポイントが時間内に応答しなかった → 503
    if (error instanceof errors.JWKSTimeout) throw error
    // 期限切れ、対象の違い、署名の不一致、知らない鍵 → 401
    if (error instanceof errors.JOSEError) throw createError({ statusCode: 401 })
    throw error // 通信の失敗や想定外のエラー → 503
  }

  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

JWKS のパスは、認証基盤の discovery ドキュメント（`/.well-known/openid-configuration`）で確認してください。たとえば Keycloak では `protocol/openid-connect/certs` です。

## スコープでアプリ全体の利用可否を決める

```ts
const scopes = String(payload.scope ?? '').split(' ')
if (!scopes.includes('app:use')) throw createError({ statusCode: 403 })
```
