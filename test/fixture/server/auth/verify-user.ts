import { setResponseHeader } from 'h3'
import type { VerifyUser } from '../../../../src/module'
import verify from '../../../../playground/server/auth/verify-user'

export default ((event, route) => {
  setResponseHeader(event, 'x-fixture-user-meta', route.access + ':' + String(route.meta?.test))
  const status = event.headers.get('x-test-user-fetch-status')
  if (status) throw Object.assign(new Error('synthetic upstream failure'), { name: 'FetchError', statusCode: Number(status) })
  return verify(event)
}) satisfies VerifyUser
