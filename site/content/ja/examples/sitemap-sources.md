---
title: サイトマップのソース
description: @nuxtjs/sitemap に渡す動的な URL を、公開ルートから返します。
category: patterns
order: 9
uses: ["@nuxtjs/sitemap", defineSitemapEventHandler, "access: 'public'"]
---

`@nuxtjs/sitemap` は、`sources` に書いたルートから動的な URL を読み込みます。クローラーが `sitemap.xml` を求めると、サイトマップのモジュールはサーバーの中からそのルートを呼び出します。クローラーはサインインしておらず、サイトのページから fetch するわけでもないので、user のルートも visitor のルートも通りません。ソースのルートは公開ルートにしてください。返す URL は、どのみち公開のサイトマップに載ります。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@nuxtjs/sitemap', '@kurashina-design/nuxt-bff-guard'],
  sitemap: { sources: ['/api/__sitemap__/urls'] },
})
```

```ts [server/api/__sitemap__/urls.ts]
import { defineBffHandler } from '#bff-guard'
import type { SitemapUrlInput } from '#sitemap/types'

export default defineBffHandler(async (): Promise<SitemapUrlInput[]> => {
  const posts = await listPublishedPosts()
  return posts.map(post => ({ loc: `/blog/${post.slug}`, lastmod: post.updatedAt }))
}, { access: 'public' })
```

返すのは、公開済みの記事のように公開してよいものだけにします。下書きや会員限定のページは、サイトマップに載せるものではありません。

## defineSitemapEventHandler について

サイトマップのドキュメントでは、ソースを `defineSitemapEventHandler` で書いています。`@nuxtjs/sitemap` 9 のこの関数は `defineEventHandler` を呼ぶだけで、型を付けるためのものです。そのため、上のように戻り値の型を付けた `defineBffHandler` で同じことができます。

`defineBffHandler(defineSitemapEventHandler(...), { access: 'public' })` のようにガードの内側に入れ子にしても、正しく動きます。ただし `@nuxtjs/sitemap` 9.4.1 では、この関数が h3 の `H3Event` とは別のイベントの型を受け取るため、TypeScript の型チェックで失敗します。逆に、この関数を外側にしてガードを内側に入れるのは不可です。ビルド時チェックは、`defineBffHandler` を直接 `export default` していることを求めます。

`@nuxtjs/sitemap` 9.4.1 と Nuxt 4.7.1 で確かめました。ほかのモジュールの関数については、[ほかのハンドラー関数と組み合わせる](/ja/docs/route-coverage#ほかのハンドラー関数と組み合わせる)を参照してください。
