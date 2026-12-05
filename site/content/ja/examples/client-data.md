---
title: クライアント側で読み込む JSON
description: ページがブラウザーで取得するデータを、他のサイトに埋め込まれないようにします。
category: visitor
order: 3
uses: ["access: 'visitor'", "access: 'public'", useFetch]
---

店舗検索、商品の絞り込み、イベントのカレンダーなど、ブラウザーでデータを読み込むページがあります。`access: 'visitor'` にすると、他のサイトは訪問者のブラウザーを使って、その JSON を自分のページに取り込めません。

```ts [server/api/stores.get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const { prefecture } = getQuery(event)
  return await findStores(String(prefecture ?? ''))
})
```

```vue [pages/stores.vue]
<script setup lang="ts">
const prefecture = ref('tokyo')

// server: false — ブラウザーが取得するので、ページからの fetch になる
const { data: stores } = await useFetch('/api/stores', {
  query: { prefecture },
  server: false,
})
</script>
```

## 同じデータを SSR でも使う

最初の結果をサーバーでも描画するなら、visitor のルートは、訪問者の来方によって通ったり拒否されたりします。`useFetch` がページのリクエストの `Sec-Fetch-Site` を引き継ぐからです。描画したページは誰にでもデータを見せるので、そのルートは公開にします。

```ts [server/api/stores.get.ts]
export default defineBffHandler(handler, { access: 'public' })
```

ルートごとに選びます。ブラウザーが取得するデータは `'visitor'`、サーバーがページに描画するデータは `'public'` です。
