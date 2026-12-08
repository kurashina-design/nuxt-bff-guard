---
title: Roles and per-record authorization
description: The guard says who the user is. Where to check whether they may use the app, a route, or a single record.
category: patterns
order: 1
uses: [verifyUser, event.context, createError, '403']
---

`verifyUser` answers "is this a signed-in user of the app?". Three other questions look similar but belong in different places:

| Question | Where | Answer when not allowed |
| --- | --- | --- |
| May this user use the app at all? (suspended accounts) | `verifyUser` | 403 |
| May this user call this route? (only admins change prices) | the route, through a helper | 403 |
| May this user see this record? (order 42 of another tenant) | the handler, in the query | 404 |

## App-wide rules in verifyUser

A rule in `verifyUser` applies to every user route, including the ones you add next year.

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const { user } = await requireUserSession(event) // nuxt-auth-utils, or your own
  if (user.status === 'suspended') throw createError({ statusCode: 403 })
  event.context.user = user
  return { viaBearer: false }
}) satisfies VerifyUser
```

```ts [server/types/auth.d.ts]
// nuxt-auth-utils: the fields your session stores for each user.
declare module '#auth-utils' {
  interface User {
    id: string
    tenantId: string
    status: 'active' | 'suspended'
    roles: ('admin' | 'editor')[]
  }
}

declare module 'h3' {
  interface H3EventContext {
    user?: import('#auth-utils').User
  }
}
export {}
```

## Roles per route

Check a role in the route itself, where the reviewer of that route sees it.

```ts [server/utils/require-role.ts]
import type { H3Event } from 'h3'

export function requireRole(event: H3Event, role: 'admin' | 'editor') {
  const user = event.context.user
  if (!user?.roles.includes(role)) throw createError({ statusCode: 403 })
  return user
}
```

```ts [server/api/admin/prices.patch.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  requireRole(event, 'admin')
  const body = await readValidatedBody(event, validatePriceChange)
  return await updatePrices(body)
})
```

Keep `defineBffHandler` itself as the default export, and call helpers like `requireRole` inside. A custom wrapper such as `export default defineAdminHandler(...)` would fail the [build-time check](/docs/route-coverage), on purpose: the protection stays visible on the route file.

## Records in the handler

The guard cannot know whether this user may read order 42. Check it right next to the query.

```ts [server/api/orders/[id].get.ts]
import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(async (event) => {
  const user = event.context.user!
  const id = getRouterParam(event, 'id')!

  // Scope the query to the user's tenant instead of loading first and checking after.
  const order = await db.order.findFirst({ where: { id, tenantId: user.tenantId } })

  // 404, not 403: do not reveal that the order exists in another tenant.
  if (!order) throw createError({ statusCode: 404 })
  return order
})
```

Errors that your handler throws pass through the guard unchanged: the 401/403/503 mapping applies only to `verifyUser`.
