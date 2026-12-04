import { createError, getCookie } from 'h3'
import type { VerifyUser } from '../../../src/module'

export default (event => {
  const authorization = event.headers.get('authorization')
  if (authorization === 'Bearer demo-forbidden') throw createError({ statusCode: 403 })
  if (authorization === 'Bearer demo-outage') throw new Error('demo auth backend is unavailable')
  if (authorization === 'Bearer demo-user') return { viaBearer: true }
  if (authorization === null && getCookie(event, 'session') === 'demo-user') return { viaBearer: false }
  throw createError({ statusCode: 401 })
}) satisfies VerifyUser
