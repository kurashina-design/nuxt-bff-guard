---
title: Bot checks on public routes with Turnstile
description: Public sign-in and sign-up routes skip verifyUser, so give them their own check.
category: security
order: 4
uses: ['@nuxtjs/turnstile', verifyTurnstileToken]
---

Public routes are where bots arrive. [@nuxtjs/turnstile](https://github.com/nuxt-modules/turnstile) adds Cloudflare Turnstile, and its server helper `verifyTurnstileToken` is auto-imported.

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

  // A network failure throws here → 5xx. A failed challenge returns success: false.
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
    <button type="submit">Sign up</button>
  </form>
</template>
```

The guard still applies the same-origin check to this POST, so the form cannot be submitted from another site, and Turnstile filters automated submissions from your own.
