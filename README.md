# Nuxt BFF Guard

Out of the box, every Nuxt server route can be called by anyone. Nuxt BFF Guard closes that gap with one wrapper, `defineBffHandler`, and a build that fails when a route forgets it.

BFF stands for Backend for Frontend: the server-side API that your own pages call. In a Nuxt app, that is `server/api`. See [What is a BFF?](https://nuxt-bff-guard.kurashina.jp/docs/what-is-a-bff)

- **Apps with user accounts:** the handler runs only after your existing user check passes, and Cookie-based writes must come from your own origin.
- **Sites without user accounts** (a corporate site's contact form, a search box that calls a paid API): only `fetch()` calls from your own pages reach the handler.

Documentation and examples: https://nuxt-bff-guard.kurashina.jp. The website is the complete reference; this README covers installation and the essentials.

## Install

Supports Nuxt ^4.7.0 (Nuxt 4.7 and later, below 5) with Nitro 2. Nuxt 5, which uses Nitro 3, is not supported yet. Support is planned for version 2.0, after Nuxt 5 reaches beta or a release candidate. Tested with Node.js 24, Nuxt 4.7.0, Nitro 2.14.0, h3 1.15.11 and ofetch 1.5.1; CI also tests the latest Nuxt 4 every week. The module targets Node.js servers.

```bash
npm install @kurashina-design/nuxt-bff-guard
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: {
    verifyUser: './server/auth/verify-user.ts',
  },
})
```

Define the routes that need authentication with `defineBffHandler`, imported from `#bff-guard`, which the module provides.

```ts
// server/api/orders.get.ts
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  return await listOrdersForUser(event)
})
```

| Option | Default | Description |
| --- | --- | --- |
| `access` | `'user'` | Default protection of routes: `'user'` needs `verifyUser`; `'visitor'` is for sites without user accounts. |
| `routePatterns` | `['server/api/**']` | Globs of route files that must declare the guard. Checked at build time. |
| `requireExplicitAccess` | `false` | When `true`, every checked route must set a literal `access: 'user'`, `'visitor'`, or `'public'`. |
| `verifyUser` | none | Server file whose default export is the verification function. Relative to the project root, or absolute. Required in production when `access` is `'user'`. |
| `verifyVisitor` | none | Server file that default-exports a `VerifyVisitor` function. Relative to the project root, or absolute. |
| `writeMethods` | `['POST', 'PUT', 'PATCH', 'DELETE']` | Methods that need the same-origin check. Do not change state in GET. |

## Sites without user accounts

If your site has no sign-in at all, set `access: 'visitor'` and skip `verifyUser`.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@kurashina-design/nuxt-bff-guard'],
  bffGuard: { access: 'visitor' },
})
```

```ts
// server/api/contact.post.ts
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  await sendMail(await readValidatedBody(event, contactSchema))
  return { ok: true }
})
```

A visitor route accepts a request only when the browser marks it as a fetch from your own pages (`Sec-Fetch-Site: same-origin`), for every method, reads included. Other websites cannot call it through their visitors' browsers, opening the URL directly is refused, and plain `curl` without that header gets 403. All current browsers send the header.

A script can still copy the header, so this is not a lock against determined automation. Add a bot check such as Cloudflare Turnstile and rate limits to routes that send mail or spend money.

Set `verifyVisitor: './server/auth/verify-visitor.ts'` for a bot check on all visitor routes. The default export has type `VerifyVisitor = (event: H3Event, route: { access: 'visitor', meta }) => boolean | Promise<boolean>`. It runs after the Fetch Metadata check and before the handler on every method. User and public routes skip it. Only `true` allows the request. Other results return 403. Errors you throw with `statusCode` 429 stay 429, other 4xx errors become 403, and other exceptions become 503. A failed `$fetch` to an upstream service (`FetchError`) always becomes 503, so a wrong server key does not look like a refused visitor. Make any per-path or per-method decisions in the hook and pass tokens in a header such as `X-Turnstile-Token` so the handler can read the body. See [verifyVisitor](https://nuxt-bff-guard.kurashina.jp/docs/sites-without-users#verifyvisitor) and the [contact form example](https://nuxt-bff-guard.kurashina.jp/examples/contact-form).

> [!IMPORTANT]
> Mark routes that pages load during server-side rendering `access: 'public'`, not `'visitor'`. `useFetch` forwards the page request's `Sec-Fetch-Site`, so a visitor route passes the SSR call when the visitor reloaded a page of your site and returns 403 when they arrived from a search engine or typed the URL. It works while you click around your site in development and fails for real visitors in production. That data is not something to protect anyway: anyone can open the page and read it.

Routes choose their own protection with `defineBffHandler(handler, { access: 'user' | 'visitor' | 'public' })`, so a member app can also have a visitor contact form.

## Catch missing guards at build time

By default the module reads every route file under `server/api/**`. If a file does not `export default` a direct call of `defineBffHandler` imported from `#bff-guard`, the build fails and lists the file. Renamed named imports are fine, and so are options such as `{ access: 'public' }`. Re-exports from another file, variables, and custom wrappers are rejected; wrap the handler directly in the route file instead.

Event handler helpers from other modules go inside the guard, never outside it: `defineBffHandler(defineOtherEventHandler(handler), { access: 'public' })`. Check what a helper does before you replace it with `defineBffHandler`, because it may do more than `defineEventHandler`. Never nest a caching helper such as `defineCachedEventHandler` in a user or visitor route. See [Combining with other handler helpers](https://nuxt-bff-guard.kurashina.jp/docs/route-coverage#combining-with-other-handler-helpers), and [Sitemap sources](https://nuxt-bff-guard.kurashina.jp/examples/sitemap-sources) for `@nuxtjs/sitemap`.

To also check `server/routes/private/**`, for example, list it in `nuxt.config.ts`. Your array replaces the default, so keep `server/api/**` to go on protecting the API.

```ts
bffGuard: {
  verifyUser: './server/auth/verify-user.ts',
  routePatterns: ['server/api/**', 'server/routes/private/**'],
}
```

The `server/` prefix covers all Nitro scan directories, including layers. The default `server/api/**` follows Nitro's `apiDir` option. The build counts audited files and unchecked file routes and warns if an explicitly configured pattern matches no files. Development warns at startup and after server compilations. Production rejects coverage failures and requires `verifyUser` for audited routes with a known user mode, including with a visitor default.

Set `requireExplicitAccess: true` when every route should state its protection mode for review. The second argument must be an object literal whose `access` property is the string literal `'user'`, `'visitor'`, or `'public'`. `as const` and `satisfies` are fine. Missing options, shorthand or computed values, and spread-only objects fail the build, and so does a spread, a computed key or another `access` after the literal, because the last one decides the mode at runtime. These routes are listed separately from routes that omitted `defineBffHandler`. The default is `false`, so existing apps keep the current behavior.

At the same build stage, the module scans every JavaScript and TypeScript file in Nitro's server scan directories and warns once about `$fetch('/api/...')`, `event.$fetch('/api/...')`, and `event.fetch('/api/...')` calls. Each match is listed as `file:line`; the warning does not fail the build. Server-side HTTP calls still pass through the guard, so call the underlying server function directly instead. This is intentionally narrow: it only recognizes string literals and template literals whose fixed prefix is `/api` followed by `/`, `?`, `#` or nothing. URLs assembled in variables and apps that expose their API under another path are not detected. Nitro's `ignore` patterns are respected.

## Implement verifyUser

Both verifiers receive `{ access, meta }` as their second argument. Set application-defined information in the handler options, for example `{ access: 'user', meta: { allowBearer: true } }`. In the verifier, require an explicit `meta?.allowBearer === true` before permitting that credential type, then verify the token. Existing one-argument implementations still work. Metadata does not affect the guard's own decisions or build report.

An upstream `FetchError` becomes 503. For `verifyUser`, an upstream 401 or 403 keeps its status. Deliberate application errors keep their existing mapping. Thrown verifier errors reach the Nitro `error` hook tagged `bff-guard`. For safe diagnostic logging, see [Troubleshooting](https://nuxt-bff-guard.kurashina.jp/docs/troubleshooting/#recording-verifier-errors).

Write `verifyUser` for the auth provider you use: Auth0, Supabase, Keycloak, Firebase, your own sessions, and so on. Call the server-side session or token check your app already has. The provider's SDK and configuration stay in your app.

The function receives the `H3Event` and, when the user is verified, returns `{ viaBearer: boolean }`. Return `true` only when you actually verified the user's own Bearer token.

How the function fails decides the guard's response. The guard does not reveal the error details.

| `verifyUser` throws | The guard answers |
| --- | --- |
| an error with `statusCode: 403` (a verified user who is not allowed) | 403 |
| an application error with a 4xx `statusCode` such as 401 (missing, invalid or expired Cookie or token) | 401 |
| an error without `statusCode`, or with a 5xx one (for example, the auth backend cannot be reached) | 503 |

Throw `createError({ statusCode: 401 })` for invalid credentials, and let auth backend failures through. If you turned outages into 401, a client that signs out on 401 would sign users out on every outage. In production the app cannot be built or started without `verifyUser`. In development, protected routes answer 401 until it is set.

### Example with Firebase Admin

An example for an app that already uses Firebase Admin. Initialize the Auth instance the way your app does.

```ts
// server/auth/verify-user.ts
import { createError, getCookie, getRequestHeader } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'
import { auth } from './firebase-admin'

const infrastructure = new Set(['auth/internal-error', 'auth/invalid-credential', 'auth/project-not-found'])

export default (async (event) => {
  const authorization = getRequestHeader(event, 'authorization')
  const bearer = /^Bearer[ \t]+([^\s,]+)$/i.exec(authorization ?? '')?.[1]
  const session = getCookie(event, '__session')

  if (!bearer && (authorization !== undefined || !session)) {
    throw createError({ statusCode: 401 })
  }

  try {
    if (bearer) await auth.verifyIdToken(bearer)
    else if (session) await auth.verifySessionCookie(session, true)
  } catch (error) {
    // Credential errors (auth/…) become 401. Network failures (app/network-error and others)
    // and configuration errors are rethrown and become 503.
    const code = (error as { code?: string }).code ?? ''
    if (code.startsWith('auth/') && !infrastructure.has(code)) throw createError({ statusCode: 401 })
    throw error
  }

  return { viaBearer: Boolean(bearer) }
}) satisfies VerifyUser
```

If your app decides app-wide access from claims, use the verified result to throw your 403 in this function. Authorization for individual records and operations belongs in each route.

## Public routes and server-only logic

Health checks, sign-in entry points, data that pages load during SSR, and similar routes are made public explicitly in the route definition.

```ts
// server/api/health.get.ts
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(() => ({ ok: true }), { access: 'public' })
```

A public route skips the user check, but writes to it still need the same-origin check. Do the token verification a sign-in route needs in the route itself, and return only data that may be public. The access setting is bound to the handler, so a change in path normalization cannot move it to another handler. Do not dispatch from a public catch-all route to protected logic.

Because public writes are also checked for the same origin, server-to-server POSTs that send no `Origin`, such as webhooks, get 403 from a wrapped route. Put them outside `routePatterns`, for example in `server/routes/webhooks/`, and verify the sender's signature in that handler.

Logic that only the server needs goes into functions in `server/utils/` or similar, called directly from server code. If you go through your own HTTP API instead, SSR and server-side `$fetch` calls need normal authentication too.

## Same-origin check and scope

If `Sec-Fetch-Site` is present, `same-origin` and `none` pass. Otherwise `Origin` must match the request's protocol, host and port. The guard expects a trusted reverse proxy to set `X-Forwarded-Host` and `X-Forwarded-Proto`; overwrite any client-supplied forwarding headers at your public entry point. Requests whose own Bearer token was verified skip the same-origin check.

Runtime protection applies to routes that use `defineBffHandler`, and the declaration is required in the file-based routes the build checks. If a route outside the checked patterns needs protection, add it to the patterns. The build only checks file-based routes in Nitro's scan directories: handlers registered with `nitro.handlers` in `nuxt.config.ts`, or added by other modules with `addServerHandler`, are not checked. Wrap any of those that need protection in `defineBffHandler` and check them in review.

Attach upstream tokens and send upstream requests inside the handler, after the guard. Setups that forward earlier, in Nitro middleware, hooks or `routeRules.proxy`, need their own protection at that entry point.

Do not combine protected APIs with Nitro's `cache` or `swr` route rules, `defineCachedEventHandler`, or a CDN cache. A cache that answers before the handler skips the user check, and inside Nitro's cache wrapper the handler sees only the request headers listed in `varies`. The guard sets `Cache-Control: private, no-store` on every response.

In development the guard logs protected requests that carried neither a Cookie nor a Bearer token. Denial logs record path, method and status code, never query strings or header values. Do not put credentials in URL paths either.

## What the guard does not prevent

The guard stops people who are not signed in from calling your BFF, and stops other websites from using a signed-in user's browser to call it. It does not stop a signed-in user from calling the BFF directly with their own Cookie or token, for example with curl: outside a browser, `Origin` and `Sec-Fetch-Site` can be set to anything, and Bearer clients are allowed on purpose. On a site without user accounts, the same holds for scripts that copy the `Sec-Fetch-Site` header your pages send. To make that harder, verify an app attestation or bot-check token (such as Firebase App Check or Cloudflare Turnstile) in `verifyUser`, and limit the damage with rate limits and per-record authorization.

## Migrating from an existing BFF guard

1. Move the identity check into `verifyUser`, including the Cookie name, the token verification rules and the app-wide 403 rule.
2. Move each protected route's handler into `defineBffHandler`. If middleware attached credentials or forwarded requests upstream, move that into a function the handler calls after the guard. Route rules, middleware, and caches in front of the handler can run before the guard, including for requests from users who are signed out.
3. Walk through the auth flow and add `{ access: 'public' }` to the routes needed when the Cookie has not been issued, was deleted, or has expired. Replace internal-only HTTP routes with direct calls to server functions. The build warning finds literal `/api` calls made with `$fetch`, `event.$fetch`, or `event.fetch`; still review variable-built URLs and other API prefixes yourself.
4. Remove `apiPrefix`, `publicPaths` and `internalRequests` from older versions; if they remain, startup fails with an error. Also remove any internal request marker and any replaced global `$fetch`.
5. Call the BFF without credentials and confirm that the protected routes answer 401. Then check the public routes and the manual items below.

## Development

`npm ci`, `npm run prepare:types`, `npm test`, `npm run build`. `npm run dev` starts the playground. `/api/upstream` returns a mock upstream response and accepts the dummy `Authorization: Bearer demo-user`.

[CONTRIBUTING.md](CONTRIBUTING.md) describes how to verify a change and what to include in a compatibility report.

- [ ] In a fresh browser profile without Cookies, you can sign in and sign out.
- [ ] In a signed-in browser, normal screens work and API calls during token refresh succeed.
- [ ] After updating Nitro or ofetch, rerun the integration tests. Behavior beyond the versions listed above has not been verified.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md). Do not open a public issue for them.

## License

[MIT](LICENSE)
