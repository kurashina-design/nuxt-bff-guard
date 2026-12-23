---
title: Bot check with reCAPTCHA
description: Use Google Cloud Fraud Defense, formerly reCAPTCHA Enterprise, as the bot check in verifyVisitor.
category: visitor
order: 3
uses: ["access: 'visitor'", verifyVisitor, Google Cloud Fraud Defense]
---

The [contact form example](/examples/contact-form) uses Cloudflare Turnstile. `verifyVisitor` works with any bot check, so you can use reCAPTCHA, now part of [Google Cloud Fraud Defense](https://docs.cloud.google.com/recaptcha/docs/overview), in the same place. This example uses a score-based key.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: { access: 'visitor', verifyVisitor: './server/auth/verify-visitor.ts' },
  runtimeConfig: {
    recaptcha: { projectId: '', apiKey: '' }, // NUXT_RECAPTCHA_PROJECT_ID, NUXT_RECAPTCHA_API_KEY
    public: { recaptchaSiteKey: '' }, // NUXT_PUBLIC_RECAPTCHA_SITE_KEY
  },
})
```

```ts [server/auth/verify-visitor.ts]
import type { VerifyVisitor } from '@kurashina-design/nuxt-bff-guard'

interface Assessment {
  tokenProperties?: { valid?: boolean, action?: string }
  riskAnalysis?: { score?: number }
}

export default (async (event) => {
  const token = event.headers.get('x-recaptcha-token')
  if (!token) return false

  const { recaptcha, public: { recaptchaSiteKey: siteKey } } = useRuntimeConfig(event)
  const { tokenProperties, riskAnalysis } = await $fetch<Assessment>(
    `https://recaptchaenterprise.googleapis.com/v1/projects/${recaptcha.projectId}/assessments`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': recaptcha.apiKey },
      body: { event: { token, siteKey, expectedAction: 'contact' } },
    },
  ).catch(() => {
    // A wrong key or project answers 4xx. That is not the visitor's fault, so answer 503.
    throw createError({ statusCode: 503 })
  })

  return tokenProperties?.valid === true
    && tokenProperties.action === 'contact'
    && (riskAnalysis?.score ?? 0) >= 0.5
}) satisfies VerifyVisitor
```

On the page, [load the reCAPTCHA script](https://docs.cloud.google.com/recaptcha/docs/instrument-web-pages) and get a token just before sending. A token works once and expires after two minutes.

```ts
const token = await grecaptcha.enterprise.execute(siteKey, { action: 'contact' })
await $fetch('/api/contact', { method: 'POST', headers: { 'X-Recaptcha-Token': token }, body })
```

Google does not give one threshold for every site. Start with a value such as 0.5 and adjust it to the scores of your own traffic. Restrict the API key to the reCAPTCHA Enterprise API.
