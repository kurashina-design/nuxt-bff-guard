import {
  createError,
  defineEventHandler,
  getRequestHost,
  getRequestProtocol,
  setResponseHeader,
} from 'h3'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { settings, verifyUser } from '#bff-guard-config'
import { accessValues, failureStatus, hasBearerShape, isOwnPageFetch, isSameOriginRequest } from './policy'
import type { Access, DenyStatus } from './policy'

/** Apply the BFF policy to this handler before running application code. */
export function defineBffHandler<Request extends EventHandlerRequest, Response>(
  handler: EventHandler<Request, Response>,
  options: { access?: Access } = {},
) {
  const access = options.access ?? settings.access
  if (!accessValues.includes(access)) {
    throw new Error('[bffGuard] access must be one of: ' + accessValues.join(', '))
  }
  return defineEventHandler(async (event: H3Event<Request>) => {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    const path = event.path.split('?', 1)[0] || '/'
    const method = event.method

    if (access === 'visitor') {
      const site = event.headers.get('sec-fetch-site')
      if (!isOwnPageFetch(site)) {
        if (settings.dev && site === null) {
          console.warn('[bffGuard] Visitor route called without Sec-Fetch-Site. Calls made during SSR are not page fetches; use access: \'public\' for data that pages load on the server.', { path, method })
        }
        deny(path, method, 403)
      }
      return await handler(event)
    }

    let verifiedBearer = false
    if (access === 'user') {
      const bearer = hasBearerShape(event.headers.get('authorization'))
      if (settings.dev && !bearer && !event.headers.has('cookie')) {
        console.warn('[bffGuard] Protected request without Cookie or Bearer', { path, method })
      }
      if (typeof verifyUser !== 'function') deny(path, method, 401)
      try {
        const result = await verifyUser(event)
        if (typeof result?.viaBearer !== 'boolean') throw createError({ statusCode: 401 })
        verifiedBearer = bearer && result.viaBearer
      } catch (error) {
        deny(path, method, failureStatus(error))
      }
    }

    if (settings.writeMethods.includes(method) && !verifiedBearer && !isSameOrigin(event)) {
      deny(path, method, 403)
    }
    return await handler(event)
  })
}

function isSameOrigin(event: H3Event) {
  return isSameOriginRequest(event.headers.get('sec-fetch-site'), event.headers.get('origin'), () =>
    new URL(getRequestProtocol(event) + '://' + getRequestHost(event, { xForwardedHost: true })).origin)
}

function deny(path: string, method: string, statusCode: DenyStatus): never {
  console.warn('[bffGuard]', { path, method, statusCode })
  const statusMessage = { 401: 'Unauthorized', 403: 'Forbidden', 503: 'Service Unavailable' }[statusCode]
  throw createError({ statusCode, statusMessage })
}
