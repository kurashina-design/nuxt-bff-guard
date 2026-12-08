---
title: 公開データのキャッシュ
description: 誰に対しても同じデータは、別の公開ルートでキャッシュします。
category: patterns
order: 6
uses: [defineCachedFunction, "access: 'public'"]
---

保護するルートはキャッシュできません（[適用範囲とキャッシュ](/ja/docs/scope)を参照）。商品の一覧のように、どの訪問者に対しても同じデータならキャッシュできます。保護するルートの応答ではなく、サーバーの関数でデータをキャッシュします。

```ts [server/utils/catalog.ts]
export const getCatalog = defineCachedFunction(async () => {
  return await $fetch<Product[]>(`${process.env.UPSTREAM_API_URL}/products`)
}, { maxAge: 60 * 10, name: 'catalog', getKey: () => 'all' })
```

```ts [server/api/catalog.get.ts]
import { defineBffHandler } from '#bff-guard'

// 公開で、誰にでも同じ
export default defineBffHandler(() => getCatalog(), { access: 'public' })
```

```ts [server/api/recommendations.get.ts]
import { defineBffHandler } from '#bff-guard'

// 保護する：キャッシュした同じ一覧を、リクエストのたびにユーザーごとに絞る
export default defineBffHandler(async (event) => {
  const catalog = await getCatalog()
  return recommendFor(event.context.user!, catalog)
})
```

public モードのルートでも、ガードは `Cache-Control: private, no-store` を付けます。ブラウザーや CDN にキャッシュさせたい場合は、ハンドラーで独自のヘッダーを設定します。公開データであれば問題ありません。

```ts
export default defineBffHandler((event) => {
  setResponseHeader(event, 'cache-control', 'public, max-age=600')
  return getCatalog()
}, { access: 'public' })
```

保護するルートでは、決してこのようにしないでください。
