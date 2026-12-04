// Pure decisions of the guard, with no h3 or Nitro imports.
// guard.ts applies them to a request; the website's request simulator imports the same functions.

export type DenyStatus = 401 | 403 | 503

/** True when the Authorization header has the shape of a single Bearer token. */
export function hasBearerShape(authorization: string | null | undefined) {
  return /^Bearer[ \t]+[^\s,]+$/i.test(authorization ?? '')
}

/** Credential failures stay 401/403; unexpected errors become 503 so clients do not sign users out on outages. */
export function failureStatus(error: unknown): DenyStatus {
  const statusCode = (error as { statusCode?: unknown } | null)?.statusCode
  if (statusCode === 403) return 403
  if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) return 401
  return 503
}

/**
 * Fetch Metadata wins when present. Without it, the Origin header must equal the request origin.
 * requestOrigin is read lazily because it depends on forwarded headers.
 */
export function isSameOriginRequest(
  secFetchSite: string | null,
  origin: string | null,
  requestOrigin: () => string,
) {
  if (secFetchSite !== null) return secFetchSite === 'same-origin' || secFetchSite === 'none'
  if (!origin) return false
  try {
    return origin === requestOrigin()
  } catch {
    return false
  }
}
