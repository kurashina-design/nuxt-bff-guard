---
title: Contact form on a corporate site
description: A mail-sending route that only your own pages can call, with a bot check and a rate limit. The same bot check also protects public sign-up routes.
category: visitor
order: 1
uses: ["access: 'visitor'", '@nuxtjs/turnstile', verifyTurnstileToken, nuxt-security]
---

A corporate site has no accounts, but its contact form route sends mail with your mail service's API key. Without protection, anyone can call it from any website or script and send mail in your name.

This example combines the guard with [@nuxtjs/turnstile](https://github.com/nuxt-modules/turnstile), which adds Cloudflare Turnstile and auto-imports its server helper `verifyTurnstileToken`, and with nuxt-security for the rate limit.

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
        rateLimiter: { tokensPerInterval: 5, interval: 600_000 }, // 5 per 10 minutes per IP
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
    body: { to: 'info@example.com', replyTo: contact.email, subject: `Contact from ${contact.name}`, text: contact.message },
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
  <p v-if="sent">Thank you. We will reply soon.</p>
  <form v-else @submit.prevent="submit">
    <input v-model="form.name" required>
    <input v-model="form.email" type="email" required>
    <textarea v-model="form.message" required />
    <NuxtTurnstile v-model="form.token" />
    <button type="submit">Send</button>
  </form>
</template>
```

## Who stops what

A rejected Turnstile challenge returns `false` from `verifyVisitor` and produces 403. If the provider request throws a `FetchError` (for example, a misconfigured key produces an upstream 400), the guard returns 503. See [Recording verifier errors](/docs/troubleshooting#recording-verifier-errors).

| Attempt | Stopped by |
| --- | --- |
| A form or script on another website | the guard (403) |
| `curl` without browser headers | the guard (403) |
| A script that copies the headers without a valid token | Turnstile via `verifyVisitor` (403) |
| Many messages from one address | nuxt-security (429) |
| Huge payloads | nuxt-security (413) and the schema |

## Public sign-up routes in an app with accounts

In an app with sign-in, sign-up and sign-in routes are `public`: they run before there is a user, so they skip `verifyUser`, and bots arrive there. Give them the same Turnstile check:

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

The guard still applies the same-origin check to this POST, so the form cannot be submitted from another site, and Turnstile filters automated submissions from your own.
