---
title: reCAPTCHA によるボット対策
description: Google Cloud Fraud Defense（旧 reCAPTCHA Enterprise）を、verifyVisitor でのボット対策に使います。
category: visitor
order: 3
uses: ["access: 'visitor'", verifyVisitor, Google Cloud Fraud Defense]
---

[お問い合わせの使用例](/ja/examples/contact-form)では Cloudflare Turnstile を使っています。`verifyVisitor` ではどのボット対策も使えるので、[Google Cloud Fraud Defense](https://docs.cloud.google.com/recaptcha/docs/overview) の一部になった reCAPTCHA も、同じ場所に組み込めます。この例ではスコアベースのキーを使います。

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

export default (async (event, { meta }) => {
  const token = event.headers.get('x-recaptcha-token')
  if (!token || typeof meta?.action !== 'string') return false

  const { recaptcha, public: { recaptchaSiteKey: siteKey } } = useRuntimeConfig(event)
  const { tokenProperties, riskAnalysis } = await $fetch<Assessment>(
    `https://recaptchaenterprise.googleapis.com/v1/projects/${recaptcha.projectId}/assessments`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': recaptcha.apiKey },
      body: { event: { token, siteKey, expectedAction: meta.action } },
    },
  )

  return tokenProperties?.valid === true
    && tokenProperties.action === meta.action
    && (riskAnalysis?.score ?? 0) >= 0.5
}) satisfies VerifyVisitor
```

API キーやプロジェクトの設定を誤ると、Google が 4xx を返し、`$fetch` がエラーを投げます。訪問者の問題ではないので、ガードは 403 ではなく 503 を返します（0.5.0 以降）。原因の調べ方は[検証関数のエラーを記録する](/ja/docs/troubleshooting#検証関数のエラーを記録する)を参照してください。

visitor の各ルートには、reCAPTCHA の action を `meta` で書きます。書かないルートはすべてのリクエストを拒否するので、書き忘れに気づけます。

```ts [server/api/contact.post.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  await sendMail(await readValidatedBody(event, contactSchema.parse))
  return { ok: true }
}, { access: 'visitor', meta: { action: 'contact' } })
```

ページでは [reCAPTCHA のスクリプトを読み込み](https://docs.cloud.google.com/recaptcha/docs/instrument-web-pages)、送信の直前にトークンを取得します。トークンは1回だけ使え、2分で期限が切れます。

```ts
const token = await grecaptcha.enterprise.execute(siteKey, { action: 'contact' })
await $fetch('/api/contact', { method: 'POST', headers: { 'X-Recaptcha-Token': token }, body })
```

Google は、すべてのサイトに共通のしきい値を示していません。0.5 などの値から始め、自分のサイトのスコアを見て調整してください。API キーは、reCAPTCHA Enterprise API だけに使えるように制限します。
