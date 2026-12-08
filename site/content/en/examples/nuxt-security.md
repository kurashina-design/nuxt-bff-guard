---
title: Using nuxt-security alongside the guard
description: Rate limits, security headers, CSP and request limits from nuxt-security, next to the guard's access checks.
category: security
order: 1
uses: [nuxt-security, rateLimiter, headers, requestSizeLimiter, allowedMethodsRestricter]
---

The guard decides whether a route handler runs. It does not limit request rates or sizes, and it does not set security headers or a Content Security Policy. [nuxt-security](https://nuxt-security.vercel.app) does, and the two work side by side. This setup keeps nuxt-security's strict defaults for pages and tunes them for a BFF.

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
    rateLimiter: {
      tokensPerInterval: 150,
      interval: 300_000, // 5 minutes
      headers: true, // x-ratelimit-* response headers
      // Behind a proxy, name the header it sets. Otherwise the client's own
      // X-Forwarded-For decides the bucket.
      ipHeader: 'x-real-ip',
      driver: { name: 'redis', options: { url: process.env.REDIS_URL } },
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
    // Public sign-in routes get a much smaller bucket.
    '/api/session': {
      security: { rateLimiter: { tokensPerInterval: 5, interval: 60_000 } },
    },
    '/api/auth/**': {
      security: { rateLimiter: { tokensPerInterval: 10, interval: 60_000 } },
    },
    // A larger limit for the one upload route.
    '/api/files': {
      security: { requestSizeLimiter: { maxUploadFileRequestInBytes: 50_000_000 } },
    },
  },
})
```

## What each layer answers

nuxt-security adds its checks as server middleware. In Nitro 2.14, middleware runs before any route handler, so these answers come before the guard runs (see [Scope and caching](/docs/scope#runs-before-the-guard)).

| Status | Comes from | Before the guard? |
| --- | --- | --- |
| 413 | requestSizeLimiter | yes |
| 405 | allowedMethodsRestricter | yes |
| 429 | rateLimiter | yes |
| 400 | xssValidator | yes |
| 401 / 403 / 503 | Nuxt BFF Guard | – |

## Why rate limits belong in front of the guard

- A flood of invalid tokens is answered with 429 before `verifyUser` makes a single call to your auth provider.
- Public sign-in routes, which skip `verifyUser`, are limited too.
- Upstream calls in your handlers are protected from abuse by signed-in users as well.

The limiter counts per IP and per matched rule, so every path under one rule shares a bucket. Its default storage is an in-memory LRU cache, which is per process; use a shared driver such as Redis when you run more than one instance. The Redis driver in this example needs the `ioredis` package installed in your app.

## Content Security Policy

`connect-src 'self'` fits the BFF idea: the browser only calls your own server, and upstream APIs are called from handlers.
