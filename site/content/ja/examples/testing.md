---
title: 保護をテストする
description: 保護するすべてのルートが匿名の呼び出しを拒否することを、エンドツーエンドテストで確認します。
category: patterns
order: 8
uses: ['@nuxt/test-utils', vitest]
---

`defineBffHandler` を使い忘れたルートは、ビルドの時点で検出されます。それ以外は、短いエンドツーエンドテストで確認します。`verifyUser` が匿名の呼び出しを確実に拒否すること、公開ルートが公開のままであることです。

```ts [test/bff.test.ts]
import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, test } from 'vitest'

await setup({ rootDir: fileURLToPath(new URL('..', import.meta.url)) })

const protectedRoutes = ['/api/orders', '/api/me', '/api/invoices']
const publicRoutes = ['/api/health', '/api/catalog']

describe('anonymous requests', () => {
  test.each(protectedRoutes)('%s answers 401', async (path) => {
    const response = await fetch(path)
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  test.each(publicRoutes)('%s stays public', async (path) => {
    expect((await fetch(path)).status).toBe(200)
  })
})

test('Cookie writes from another site are refused', async () => {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'cookie': 'session=test-user', 'sec-fetch-site': 'cross-site' },
  })
  expect(response.status).toBe(403)
})

test('a signed-in user gets data', async () => {
  const orders = await $fetch('/api/orders', { headers: { cookie: 'session=test-user' } })
  expect(orders).toBeInstanceOf(Array)
})
```

ログインした状態のテストには、決まった Cookie を受け付けるテスト専用の `verifyUser` を用意し、テスト用のビルドでだけそれを指定します。

```ts [nuxt.config.ts]
bffGuard: {
  verifyUser: process.env.VITEST ? './test/verify-user.ts' : './server/auth/verify-user.ts',
}
```

本番用のビルドで `VITEST` が設定されないようにするか、テスト用に別の Nuxt の設定を使ってください。
