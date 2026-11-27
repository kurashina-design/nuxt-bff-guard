import { createError, defineEventHandler, getRequestHost, getRequestProtocol, getRequestURL } from 'h3'
import type { H3Event } from 'h3'
import { settings, verifyUser } from '#bff-guard-config'
import { consumeInternalMarker } from './internal'
import { inspectPath, matches, pathname } from './path'

let base = ''

export function setMountPath(route: string) {
  base = route.toLowerCase().replace(/\/+$/, '')
}

export default defineEventHandler(async (event) => {
  const internal = consumeInternalMarker(event)
  if (internal) return
  const target = event.node.req.originalUrl || event.node.req.url || '/'
  const pathTarget = target.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, '')
  const raw = pathname(pathTarget)
  const paths = new Set([...inspectPath(raw), ...inspectPath(pathname(event.path))])
  try {
    for (const path of inspectPath(getRequestURL(event).pathname)) paths.add(path)
  } catch {
    // A malformed Host can make getRequestURL fail. The raw and h3 paths
    // still participate in the decision.
  }
  if (![...paths].some(path => matches(path, base + settings.apiPrefix))) return

  if (settings.internalEnabled && [...paths].some(path => settings.internalOnlyPaths.some(prefix => matches(path, base + prefix)))) {
    deny(raw, event.method, 404)
  }

  // A public prefix is valid only when all interpretations agree with the
  // raw path. Normalizing a protected route must not grant an exception.
  const isPublic = pathTarget === target && paths.size === 1 && paths.has(raw)
    && settings.publicPaths.some(prefix => matches(raw, base + prefix))
  const bearer = /^Bearer[ \t]+[^\s,]+$/i.test(event.headers.get('authorization') ?? '')
  let verifiedBearer = false
  if (!isPublic) {
    if (settings.dev && !bearer && !event.headers.has('cookie')) {
      console.warn('[bffGuard] Protected request without Cookie or Bearer', { path: raw, method: event.method })
    }
    if (!verifyUser) deny(raw, event.method, 401)
    try {
      const result = await verifyUser(event)
      if (typeof result?.viaBearer !== 'boolean') throw createError({ statusCode: 401 })
      verifiedBearer = bearer && result.viaBearer
    } catch (error) {
      deny(raw, event.method, (error as { statusCode?: number } | null)?.statusCode === 403 ? 403 : 401)
    }
  }

  if (settings.writeMethods.includes(event.method) && !verifiedBearer && !isSameOrigin(event)) {
    deny(raw, event.method, 403)
  }
})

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

function deny(path: string, method: string, statusCode: 401 | 403 | 404): never {
  console.warn('[bffGuard]', { path, method, statusCode })
  const statusMessage = { 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found' }[statusCode]
  throw createError({ statusCode, statusMessage })
}
