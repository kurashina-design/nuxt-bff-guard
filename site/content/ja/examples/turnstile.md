---
title: Turnstile で公開ルートのボット対策
description: 公開のサインインや登録のルートは verifyUser を呼ばないので、独自の確認を加えます。
category: security
order: 4
uses: ['@nuxtjs/turnstile', verifyTurnstileToken]
---

ボットがやって来るのは公開ルートです。[@nuxtjs/turnstile](https://github.com/nuxt-modules/turnstile) は Cloudflare Turnstile を追加し、サーバー用の `verifyTurnstileToken` は自動インポートされます。

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@nuxtjs/turnstile', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  turnstile: {
    siteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY,
  },
  runtimeConfig: {
    turnstile: { secretKey: '' }, // NUXT_TURNSTILE_SECRET_KEY
  },
})
```

```ts [server/api/signup.post.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const { email, turnstileToken } = await readBody<{ email: string, turnstileToken: string }>(event)

  // 通信の失敗はここで例外になる → 5xx。確認に失敗したら success: false が返る
  const result = await verifyTurnstileToken(turnstileToken, event)
  if (!result.success) throw createError({ statusCode: 400, statusMessage: 'Challenge failed' })

  await startSignup(email)
  return { ok: true }
}, { access: 'public' })
```

```vue [pages/signup.vue]
<script setup lang="ts">
const email = ref('')
const turnstileToken = ref('')

async function submit() {
  await $fetch('/api/signup', { method: 'POST', body: { email: email.value, turnstileToken: turnstileToken.value } })
}
</script>

<template>
  <form @submit.prevent="submit">
    <input v-model="email" type="email" required>
    <NuxtTurnstile v-model="turnstileToken" />
    <button type="submit">登録する</button>
  </form>
</template>
```

この POST にもガードの同一オリジンの確認がかかるので、他のサイトからフォームは送れません。自分のサイトからの自動送信は Turnstile がふるい落とします。
