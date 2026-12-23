// Pure decisions of the guard, with no h3 or Nitro imports.
// guard.ts applies them to a request; the website's request simulator imports the same functions.

export type DenyStatus = 401 | 403 | 429 | 503

/**
 * How a route is protected.
 * - user: verifyUser must accept the request; Cookie-based writes must come from this origin.
 * - visitor: no user check; every request, reads included, must be a fetch from this origin's own pages.
 * - public: no user check; writes must come from this origin.
 */
export type Access = 'user' | 'visitor' | 'public'
export const accessValues: readonly Access[] = ['user', 'visitor', 'public']

/** Strict Fetch Metadata check for visitor routes: only fetch() calls made by this origin's own pages pass. */
export function isOwnPageFetch(secFetchSite: string | null) {
  return secFetchSite === 'same-origin'
}

/** True when the Authorization header has the shape of a single Bearer token. */
export function hasBearerShape(authorization: string | null | undefined) {
  return /^Bearer[ \t]+[^\s,]+$/i.test(authorization ?? '')
}

/** Credential failures stay 401/403; unexpected errors become 503 so clients do not sign users out on outages. */
export function failureStatus(error: unknown): DenyStatus {
  const statusCode = (error as { statusCode?: unknown } | null)?.statusCode
  if (statusCode === 403) return 403
  if ((error as { name?: unknown } | null)?.name === 'FetchError') return statusCode === 401 ? 401 : 503
  if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) return 401
  return 503
}

export function visitorFailureStatus(error: unknown): 403 | 429 | 503 {
  if ((error as { name?: unknown } | null)?.name === 'FetchError') return 503
  const statusCode = (error as { statusCode?: unknown } | null)?.statusCode
  if (statusCode === 429) return 429
  if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) return 403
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
