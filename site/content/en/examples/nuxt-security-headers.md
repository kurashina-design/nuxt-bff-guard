---
title: Headers, CSP and request limits with nuxt-security
description: A baseline nuxt-security setup next to the guard, tuned for a BFF.
category: security
order: 2
uses: [nuxt-security, headers, requestSizeLimiter, allowedMethodsRestricter]
---

The guard does not set security headers or a Content Security Policy. nuxt-security does, with strict defaults. This setup keeps those defaults for pages and adjusts the API.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['nuxt-security', '@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
  security: {
    // Pages: strict CSP with a nonce, HSTS and the rest of the defaults.
    nonce: true,
    headers: {
      contentSecurityPolicy: {
        'script-src': ["'self'", "'nonce-{{nonce}}'", "'strict-dynamic'"],
        'connect-src': ["'self'"], // the browser talks only to your BFF
      },
    },
    requestSizeLimiter: {
      maxRequestSizeInBytes: 200_000,
      maxUploadFileRequestInBytes: 8_000_000,
    },
  },
  routeRules: {
    // Allow only the methods the API uses.
    '/api/**': {
      security: { allowedMethodsRestricter: { methods: ['GET', 'POST', 'PATCH', 'DELETE'] } },
    },
    // A larger limit for the one upload route.
    '/api/files': {
      security: { requestSizeLimiter: { maxUploadFileRequestInBytes: 50_000_000 } },
    },
  },
})
```

## What each layer answers

| Status | Comes from | Before the guard? |
| --- | --- | --- |
| 413 | requestSizeLimiter | yes |
| 405 | allowedMethodsRestricter | yes |
| 429 | rateLimiter | yes |
| 400 | xssValidator | yes |
| 401 / 403 / 503 | Nuxt BFF Guard | – |

`connect-src 'self'` fits the BFF idea: the browser only calls your own server, and upstream APIs are called from handlers.

