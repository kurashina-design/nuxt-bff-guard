---
title: ビルド時に検査するフォルダーを増やす
description: routePatterns を server/routes やレイヤーに広げます。
category: patterns
order: 7
uses: [routePatterns]
---

既定では、`defineBffHandler` が必須なのは `server/api/**` だけです。`server/routes/` からも利用者のデータを返すなら、そのフォルダーを加えます。配列は既定値を置き換えるので、`server/api/**` も残します。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
    routePatterns: [
      'server/api/**',
      'server/routes/account/**',
      'server/routes/export/**',
    ],
  },
})
```

```ts [server/routes/export/orders.csv.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  return toCsv(await listOrders(event.context.user!.id))
})
```

## レイヤー

パターンは、[Nuxt のレイヤー](https://nuxt.com/docs/getting-started/layers)の `server/` を含め、Nitro のすべての検索ディレクトリに当てはまります。共有のレイヤーが `server/api` に加えるルートもガードが必須なので、ビルドに気づかれずに、保護の無い API がレイヤーから入り込むことはありません。

## ルートではないファイル

検査するフォルダーのスクリプトファイルは、Nitro と同じく、すべてルートとして扱います。補助の関数、スキーマ、型は、`server/utils/` などパターンの外のフォルダーに置いてください。
