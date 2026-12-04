import {
  createError,
  defineEventHandler,
  getRequestHost,
  getRequestProtocol,
  setResponseHeader,
} from 'h3'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { settings, verifyUser } from '#bff-guard-config'

/** Apply the BFF policy to this handler before running application code. */
export function defineBffHandler<Request extends EventHandlerRequest, Response>(
  handler: EventHandler<Request, Response>,
  options: { public?: boolean } = {},
) {
  const isPublic = options.public === true
  return defineEventHandler(async (event: H3Event<Request>) => {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    const path = event.path.split('?', 1)[0] || '/'
    const method = event.method
    let verifiedBearer = false

    if (!isPublic) {
      const bearer = /^Bearer[ \t]+[^\s,]+$/i.test(event.headers.get('authorization') ?? '')
      if (settings.dev && !bearer && !event.headers.has('cookie')) {
        console.warn('[bffGuard] Protected request without Cookie or Bearer', { path, method })
      }
      if (typeof verifyUser !== 'function') deny(path, method, 401)
      try {
        const result = await verifyUser(event)
        if (typeof result?.viaBearer !== 'boolean') throw createError({ statusCode: 401 })
        verifiedBearer = bearer && result.viaBearer
      } catch (error) {
        deny(path, method, (error as { statusCode?: number } | null)?.statusCode === 403 ? 403 : 401)
      }
    }

    if (settings.writeMethods.includes(method) && !verifiedBearer && !isSameOrigin(event)) {
      deny(path, method, 403)
    }
    return await handler(event)
  })
}

function isSameOrigin(event: H3Event) {
  const site = event.headers.get('sec-fetch-site')
  if (site !== null) return site === 'same-origin' || site === 'none'
  const origin = event.headers.get('origin')
  if (!origin) return false

  try {
    const protocol = getRequestProtocol(event)
    const host = getRequestHost(event, { xForwardedHost: true })
    return origin === new URL(protocol + '://' + host).origin
  } catch {
    return false
  }
}

function deny(path: string, method: string, statusCode: 401 | 403): never {
  console.warn('[bffGuard]', { path, method, statusCode })
  const statusMessage = { 401: 'Unauthorized', 403: 'Forbidden' }[statusCode]
  throw createError({ statusCode, statusMessage })
}
