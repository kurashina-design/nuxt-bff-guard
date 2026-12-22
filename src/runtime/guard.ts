import {
  createError,
  defineEventHandler,
  getRequestHost,
  getRequestProtocol,
  setResponseHeader,
} from 'h3'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { settings, verifyUser, verifyVisitor } from '#bff-guard-config'
import { accessValues, failureStatus, hasBearerShape, isOwnPageFetch, isSameOriginRequest, visitorFailureStatus } from './policy'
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
        if (settings.dev) {
          console.warn('[bffGuard] Visitor route refused a request that is not a fetch from this site\'s pages. If a page loads this route during SSR, use access: \'public\'.', { path, method, secFetchSite: site })
        }
        deny(path, method, 403)
      }
      if (settings.verifyVisitor) {
        let status: 403 | 429 | 503 | undefined
        try {
          if (typeof verifyVisitor !== 'function') status = 503
          else if (await verifyVisitor(event) !== true) status = 403
        } catch (error) {
          status = visitorFailureStatus(error)
        }
        if (status !== undefined) deny(path, method, status, settings.dev)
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

function deny(path: string, method: string, statusCode: DenyStatus, log = true): never {
  if (log) console.warn('[bffGuard]', { path, method, statusCode })
  const statusMessage = { 401: 'Unauthorized', 403: 'Forbidden', 429: 'Too Many Requests', 503: 'Service Unavailable' }[statusCode]
  throw createError({ statusCode, statusMessage })
}
