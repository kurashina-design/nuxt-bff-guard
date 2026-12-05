---
title: Roles and app-wide access
description: Reject whole groups of users in verifyUser, and check roles per route.
category: patterns
order: 2
uses: [verifyUser, '403']
---

Two kinds of rules look alike but live in different places.

- **App-wide**: "suspended accounts may not use the app at all." Put it in `verifyUser` and throw 403. Every protected route enforces it, including the ones you add next year.
- **Per route**: "only admins may change prices." Check it in the route, where the reviewer of that route sees it.

```ts [server/auth/verify-user.ts]
import { createError } from 'h3'
import type { VerifyUser } from '@kurashina-design/nuxt-bff-guard'

export default (async (event) => {
  const { user } = await requireUserSession(event)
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
