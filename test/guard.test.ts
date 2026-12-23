import { fileURLToPath } from 'node:url'
import { setup, url } from '@nuxt/test-utils/e2e'
import { expect, test } from 'vitest'
import { send } from './http'

await setup({ rootDir: fileURLToPath(new URL('./fixture', import.meta.url)), setupTimeout: 120_000 })

const get = (path: string, headers?: import('node:http').OutgoingHttpHeaders) => send(url('/'), path, { headers })
const post = (path: string, headers?: import('node:http').OutgoingHttpHeaders) => send(url('/'), path, { method: 'POST', headers })
const cookie = { cookie: 'session=demo-user' }

test.each([['true', 200], ['false', 403], ['undefined', 403], ['truthy', 403], ['403', 403], ['429', 429], ['500', 503]])(
  'applies verifyVisitor outcome %s before GET and POST handlers',
  async (outcome, status) => {
    for (const call of [get, post]) {
      const response = await call('/api/contact', { 'sec-fetch-site': 'same-origin', 'x-test-visitor': outcome })
      expect(response.status).toBe(status)
      expect(response.headers['x-fixture-visitor-check']).toBe('ran')
      expect(response.headers['x-fixture-visitor-meta']).toBe('visitor:contact')
      expect(response.headers['x-fixture-captured']).toBe(['403', '429', '500'].includes(outcome) ? 'Error' : undefined)
      expect(response.headers['x-fixture-handler']).toBe(status === 200 ? 'ran' : undefined)
      expect(response.headers['cache-control']).toBe('private, no-store')
    }
  },
)

test.each([[400, 503], [401, 401], [403, 403], [429, 503], [500, 503]])(
  'handles and reports upstream FetchError %i without exposing it',
  async (status, expected) => {
    const user = await get('/api/upstream', { 'x-test-user-fetch-status': String(status), 'x-test-error-hook': 'fail' })
    const visitor = await get('/api/contact', { 'sec-fetch-site': 'same-origin', 'x-test-visitor': 'fetch' + status })
    expect(user.status).toBe(expected)
    expect(user.headers['x-fixture-user-meta']).toBe('user:undefined')
    expect(visitor.status).toBe(503)
    for (const response of [user, visitor]) {
      expect(response.headers['x-fixture-captured']).toBe('FetchError')
      expect(response.headers['cache-control']).toBe('private, no-store')
      expect(response.body).not.toContain('synthetic upstream failure')
    }
  },
)

test('skips verifyVisitor after a failed site check and on user and public routes', async () => {
  const headers = { 'x-test-visitor': '429', 'sec-fetch-site': 'cross-site' }
  for (const [path, status] of [['/api/contact', 403], ['/api/upstream', 200], ['/api/health', 200]] as const) {
    const response = await get(path, { ...headers, ...cookie })
    expect(response.status).toBe(status)
    expect(response.headers['x-fixture-visitor-check']).toBeUndefined()
  }
})

test('denies before the wrapped handler and allows authenticated calls', async () => {
  const rejected = await get('/api/upstream')
  expect(rejected.status).toBe(401)
  expect(rejected.headers['x-fixture-middleware']).toBe('ran')
  expect(rejected.headers['x-fixture-handler']).toBeUndefined()
  const accepted = await get('/api/upstream', cookie)
  expect(accepted.status).toBe(200)
  expect(accepted.headers['x-fixture-handler']).toBe('ran')
  expect(accepted.headers['cache-control']).toBe('private, no-store')
  expect((await get('/api/upstream')).status).toBe(401)
})

test('SSR $fetch uses the same authentication policy', async () => {
  const page = await get('/')
  expect(page.status).toBe(200)
  expect(page.body).toContain('SSR status 401')
})

test.each([
  { authorization: 'Bearer invalid' },
  { cookie: 'session=invalid' },
  { 'x-internal-request': 'fake' },
])('rejects invalid identity %j', async (headers) => {
  expect((await get('/api/upstream', headers)).status).toBe(401)
})

test('reports verifier outages as 503 without running the handler or leaking details', async () => {
  const response = await get('/api/upstream', { authorization: 'Bearer demo-outage' })
  expect(response.status).toBe(503)
  expect(response.headers['x-fixture-handler']).toBeUndefined()
  expect(response.body).not.toContain('demo auth backend')
})

test('supports explicit public routes and requires origin for public writes', async () => {
  expect((await get('/api/health')).status).toBe(200)
  expect((await post('/api/session', { 'sec-fetch-site': 'same-origin' })).status).toBe(200)
  expect((await post('/api/session', { authorization: 'Bearer unverified' })).status).toBe(403)
  expect((await get('/api/upstream', { authorization: 'Bearer demo-forbidden' })).status).toBe(403)
})

test('requires same-origin for Cookie-based writes and prioritizes Fetch Metadata', async () => {
  for (const site of ['cross-site', 'same-site']) {
    expect((await post('/api/upstream', { ...cookie, 'sec-fetch-site': site, origin: new URL(url('/')).origin })).status).toBe(403)
  }
  expect((await post('/api/upstream', cookie)).status).toBe(403)
  expect((await post('/api/upstream', { ...cookie, origin: 'https://other.example' })).status).toBe(403)
  expect((await post('/api/upstream', { ...cookie, origin: new URL(url('/')).origin })).status).toBe(200)
  expect((await post('/api/upstream', { ...cookie, origin: 'https://app.example', 'x-forwarded-host': 'app.example', 'x-forwarded-proto': 'https' })).status).toBe(200)
  expect((await post('/api/upstream', { ...cookie, origin: 'https://app.example', 'x-forwarded-host': 'app.example', 'x-forwarded-proto': 'http' })).status).toBe(403)
  for (const site of ['same-origin', 'none']) {
    expect((await post('/api/upstream', { ...cookie, 'sec-fetch-site': site })).status).toBe(200)
  }
  expect((await post('/api/upstream', { authorization: 'Bearer demo-user', 'sec-fetch-site': 'cross-site' })).status).toBe(200)
})

test.each(['/api/upstream', '/api/%75pstream', '/api/upstream/'])(
  'never runs the protected handler without identity at %s',
  async (path) => {
    const response = await get(path)
    expect([401, 404]).toContain(response.status)
    expect(response.headers['x-fixture-handler']).toBeUndefined()
  },
)

test('visitor routes accept only fetches from the site\'s own pages, for every method', async () => {
  const ok = await get('/api/contact', { 'sec-fetch-site': 'same-origin' })
  expect(ok.status).toBe(200)
  expect(ok.headers['x-fixture-handler']).toBe('ran')
  expect(ok.headers['cache-control']).toBe('private, no-store')
  expect((await post('/api/contact', { 'sec-fetch-site': 'same-origin' })).status).toBe(200)

  const rejected = [
    {},
    { 'sec-fetch-site': 'none' },
    { 'sec-fetch-site': 'same-site' },
    { 'sec-fetch-site': 'cross-site' },
    { origin: new URL(url('/')).origin },
    { authorization: 'Bearer demo-user', cookie: 'session=demo-user' },
  ]
  for (const headers of rejected) {
    for (const send of [get, post]) {
      const response = await send('/api/contact', headers)
      expect(response.status, JSON.stringify(headers)).toBe(403)
      expect(response.headers['x-fixture-handler']).toBeUndefined()
    }
  }
})

test('SSR calls to a visitor route depend on how the page was requested', async () => {
  // useFetch forwards the page request's headers, so the result varies by how the visitor arrived.
  for (const [headers, status] of [
    [{}, '403'],
    [{ 'sec-fetch-site': 'none' }, '403'],
    [{ 'sec-fetch-site': 'cross-site' }, '403'],
    [{ 'sec-fetch-site': 'same-origin' }, '200'],
  ] as const) {
    const page = await get('/', headers)
    expect(page.body).toContain(`SSR visitor status ${status}`)
  }
})
