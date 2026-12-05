---
title: 会員向けアプリの中の visitor のルート
description: 既定は 'user' のまま、いくつかのルートだけアカウントの無い訪問者に開きます。
category: visitor
order: 4
uses: ["access: 'visitor'", verifyUser]
---

SaaS のアプリは API を `verifyUser` で守っていますが、宣伝ページには、まだ登録していない人向けのデモ申し込みフォームや料金の計算機があります。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    // 既定は 'user' のまま。指定しない限り、すべてのルートで確かめた利用者が必要
    verifyUser: './server/auth/verify-user.ts',
  },
})
```

```ts [server/api/demo-request.post.ts]
import { defineBffHandler } from '#bff-guard'

// アカウントはまだ無いが、送れるのは自分のページからだけ
export default defineBffHandler(async (event) => {
  await createLead(await readValidatedBody(event, leadSchema))
  return { ok: true }
}, { access: 'visitor' })
```

```ts [server/api/pricing.get.ts]
import { defineBffHandler } from '#bff-guard'

// 料金ページに SSR で描画する：公開
export default defineBffHandler(() => getPriceTable(), { access: 'public' })
```

```ts [server/api/invoices.get.ts]
import { defineBffHandler } from '#bff-guard'

// 既定：verifyUser が受け入れたリクエストだけ
export default defineBffHandler(event => listInvoices(event.context.user!.id))
```

例外は、例外を作るルートの上でレビューできます。`access` を書かずに追加したルートは `verifyUser` で守られるので、書き忘れても安全な側に倒れます。
