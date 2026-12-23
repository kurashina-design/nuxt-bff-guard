---
title: コーポレートサイトのお問い合わせ
description: 自分のページからしか呼び出せない、メール送信用のルート。ボット対策とレート制限を加えます。同じボット対策は、ログインのあるアプリの公開ルートにも使えます。
category: visitor
order: 1
uses: ["access: 'visitor'", '@nuxtjs/turnstile', verifyTurnstileToken, nuxt-security]
---

コーポレートサイトにアカウントはありませんが、お問い合わせのルートは、メール送信サービスの API キーを使ってメールを送ります。保護しなければ、他のサイトからもスクリプトからも呼び出せてしまい、あなたの名前でメールを送られてしまいます。

この例では、ガードに加えて、Cloudflare Turnstile を組み込む [@nuxtjs/turnstile](https://github.com/nuxt-modules/turnstile)（サーバー用の `verifyTurnstileToken` が自動インポートされます）と、レート制限のための nuxt-security を使います。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard', '@nuxtjs/turnstile', 'nuxt-security'],
  bffGuard: { access: 'visitor', verifyVisitor: './server/auth/verify-visitor.ts' },
  turnstile: { siteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY },
  runtimeConfig: {
    turnstile: { secretKey: '' }, // NUXT_TURNSTILE_SECRET_KEY
    mailApiKey: '', // NUXT_MAIL_API_KEY
  },
  routeRules: {
    '/api/contact': {
      security: {
        rateLimiter: { tokensPerInterval: 5, interval: 600_000 }, // IP ごとに10分で5件
        requestSizeLimiter: { maxRequestSizeInBytes: 20_000 },
      },
    },
  },
})
```

```ts [server/auth/verify-visitor.ts]
import type { VerifyVisitor } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const token = event.headers.get('x-turnstile-token')
  if (!token) return false
  return (await verifyTurnstileToken(token, event)).success
}) satisfies VerifyVisitor
```

```ts [server/api/contact.post.ts]
import { defineBffHandler } from '#bff-guard'
import { z } from 'zod'

const contactSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  message: z.string().min(1).max(5000),
})

export default defineBffHandler(async (event) => {
  const contact = await readValidatedBody(event, contactSchema.parse)

  await $fetch('https://api.mail.example/send', {
    method: 'POST',
    headers: { authorization: `Bearer ${useRuntimeConfig(event).mailApiKey}` },
    body: { to: 'info@example.com', replyTo: contact.email, subject: `お問い合わせ：${contact.name}`, text: contact.message },
  })
  return { ok: true }
})
```

```vue [pages/contact.vue]
<script setup lang="ts">
const form = reactive({ name: '', email: '', message: '', token: '' })
const sent = ref(false)

async function submit() {
  const { token, ...body } = form
  await $fetch('/api/contact', {
    method: 'POST',
    headers: { 'X-Turnstile-Token': token },
    body,
  })
  sent.value = true
}
</script>

<template>
  <p v-if="sent">お問い合わせありがとうございます。追ってご連絡します。</p>
  <form v-else @submit.prevent="submit">
    <input v-model="form.name" required>
    <input v-model="form.email" type="email" required>
    <textarea v-model="form.message" required />
    <NuxtTurnstile v-model="form.token" />
    <button type="submit">送信する</button>
  </form>
</template>
```

## それぞれの対策が防ぐもの

Turnstile の確認が通らず `verifyVisitor` が `false` を返すと403になります。キーの設定誤りで上流が400を返すなど、呼び出しが `FetchError` を投げた場合は503です。[検証関数のエラーを記録する](/ja/docs/troubleshooting#検証関数のエラーを記録する)を参照してください。

| 試み | 防ぐもの |
| --- | --- |
| 他のサイトのフォームやスクリプト | ガード（403） |
| ブラウザーのヘッダーを送らない `curl` | ガード（403） |
| 有効なトークンを持たず、ヘッダーを真似るスクリプト | `verifyVisitor` での Turnstile 検証（403） |
| 1つのアドレスからの大量の送信 | nuxt-security（429） |
| 巨大なリクエスト本文 | nuxt-security（413）とスキーマ |

## ログインのあるアプリの公開ルート

ログインのあるアプリでも、会員登録やログインのルートは public です。ユーザーが確定する前に動くので `verifyUser` を通らず、ボットが集まりやすい場所です。同じ Turnstile の確認を加えます。

```ts [server/api/signup.post.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const turnstileToken = event.headers.get('x-turnstile-token')
  if (!turnstileToken) throw createError({ statusCode: 400, statusMessage: 'Challenge failed' })

  const result = await verifyTurnstileToken(turnstileToken, event).catch(() => {
    throw createError({ statusCode: 503, statusMessage: 'Verification service unavailable' })
  })
  if (!result.success) throw createError({ statusCode: 400, statusMessage: 'Challenge failed' })

  const { email } = await readBody<{ email: string }>(event)
  await startSignup(email)
  return { ok: true }
}, { access: 'public' })
```

この POST にも、ガードは同一オリジンチェックを行います。他のサイトからフォームを送ることはできず、自分のサイトからの自動送信は Turnstile が防ぎます。
