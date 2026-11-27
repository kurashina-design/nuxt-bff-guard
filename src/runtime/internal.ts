import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { settings } from '#bff-guard-config'

const secret = settings.internalEnabled ? randomBytes(32).toString('hex') : undefined
let markedFetch: typeof $fetch | undefined

export function consumeInternalMarker(event: H3Event) {
  if (!secret) return false

  const name = settings.headerName
  const value = event.headers.get(name)
  event.headers.delete(name)
  delete event.node.req.headers[name]
  const rawHeaders = event.node.req.rawHeaders
  for (let index = rawHeaders.length - 2; index >= 0; index -= 2) {
    if (rawHeaders[index]?.toLowerCase() === name) {
      rawHeaders.splice(index, 2)
    }
  }
  const actual = Buffer.from(value ?? '')
  const expected = Buffer.from(secret)
  const internal = actual.length === expected.length && timingSafeEqual(actual, expected)
  event.context.bffGuard = { internal }
  return internal
}

export function installInternalFetch(fetcher: typeof $fetch, localFetch: typeof fetch) {
  const localOptions = new WeakSet<RequestInit>()
  // Nitro's typed $fetch exposes only the first argument of ofetch.create.
  const createWithTransport = fetcher.create as (
    defaults: Parameters<typeof fetcher.create>[0],
    transport: { fetch: typeof fetch },
  ) => typeof $fetch
  markedFetch = createWithTransport({
    onRequest({ request, options }) {
      if (isLocalPath(request)) localOptions.add(options as RequestInit)
    },
  }, {
    fetch(request, options) {
      if (!secret || !options || !localOptions.has(options) || !isLocalPath(request)) {
        return localFetch(request, options)
      }
      // Build fresh headers at the transport boundary, after ofetch has
      // resolved baseURL and query options. Only local transport sees the mark.
      const headers = new Headers(options.headers)
      headers.set(settings.headerName, secret)
      return localFetch(request, { ...options, headers, redirect: 'manual' })
    },
  })

  if (settings.markFetch === 'auto') globalThis.$fetch = markedFetch
}

export function internalFetch<T>(path: string, options?: Parameters<typeof $fetch>[1]) {
  if (!markedFetch || !isLocalPath(path)) {
    throw new TypeError('[bffGuard] internalFetch requires an enabled local request')
  }
  return markedFetch<T>(path, options)
}

function isLocalPath(input: unknown): input is string {
  return typeof input === 'string' && /^\/(?![/\\])/.test(input)
    && !/[\\\u0000-\u0020\u007f]/.test(input)
}
