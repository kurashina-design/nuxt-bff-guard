---
title: コーポレートサイトのお問い合わせ
description: 自分のページからしか呼べない、メール送信のルート。ボット対策とレート制限も加えます。
category: visitor
order: 1
uses: ["access: 'visitor'", '@nuxtjs/turnstile', nuxt-security]
---

コーポレートサイトにアカウントはありませんが、お問い合わせのルートはメール送信サービスの API キーでメールを送ります。守らなければ、どのサイトからでもスクリプトからでも呼べて、あなたの名前でメールを送れてしまいます。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard', '@nuxtjs/turnstile', 'nuxt-security'],
  bffGuard: { access: 'visitor' },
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

```ts [server/api/contact.post.ts]
import { defineBffHandler } from '#bff-guard'
import { z } from 'zod'

const contactSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  message: z.string().min(1).max(5000),
  token: z.string(),
})

export default defineBffHandler(async (event) => {
  const { token, ...contact } = await readValidatedBody(event, contactSchema.parse)

  const check = await verifyTurnstileToken(token, event)
  if (!check.success) throw createError({ statusCode: 400, statusMessage: 'Challenge failed' })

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
  await $fetch('/api/contact', { method: 'POST', body: form })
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

## 何がどれを止めるか

| 試み | 止めるもの |
| --- | --- |
| 他のサイトのフォームやスクリプト | ガード（403） |
| ブラウザーのヘッダーを付けない `curl` | ガード（403） |
| ヘッダーを真似るスクリプト | Turnstile（400） |
| ひとつのアドレスからの大量の送信 | nuxt-security（429） |
| 巨大な本文 | nuxt-security（413）とスキーマ |
