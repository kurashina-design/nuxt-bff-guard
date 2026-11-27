import { fileURLToPath } from 'node:url'
import { setup, url } from '@nuxt/test-utils/e2e'
import { expect, test } from 'vitest'
import { send, upstream } from './http'

await setup({ rootDir: fileURLToPath(new URL('./fixture', import.meta.url)), setupTimeout: 120_000 })

const get = (path: string, headers?: import('node:http').OutgoingHttpHeaders) => send(url('/'), path, { headers })
const post = (path: string, headers?: import('node:http').OutgoingHttpHeaders) => send(url('/'), path, { method: 'POST', headers })
const cookie = { cookie: 'session=demo-user' }

test('protects by default, before consumer middleware', async () => {
  const rejected = await get('/api/upstream')
  expect(rejected.status).toBe(401)
  expect(rejected.headers['x-fixture-middleware']).toBeUndefined()
  const accepted = await get('/api/upstream', cookie)
  expect(accepted.status).toBe(200)
  expect(accepted.headers['x-fixture-middleware']).toBe('ran')
  expect((await get('/')).status).toBe(200)
})

test.each([
  '/api/internal/echo', '//api//internal//echo', '/api/internal/',
  '/API/INTERNAL/echo', '/api/%69nternal/echo', '/api%2finternal%2Fecho',
  '/api/x/../internal/echo', '/api/x/%2e%2e/internal/echo',
  '/api/x%2f%2e%2e%2finternal/echo', '/api%252finternal/echo',
])('hides an internal route at %s', async (path) => {
  expect((await get(path, { ...cookie, 'x-internal-request': 'fake' })).status).toBe(404)
})

test.each([
  { authorization: 'Bearer invalid' },
  { cookie: 'session=invalid' },
  { 'x-internal-request': 'fake' },
])('rejects invalid identity %j', async (headers) => {
  expect((await get('/api/upstream', headers)).status).toBe(401)
})

test('supports public routes and protects ambiguous public paths', async () => {
  expect((await get('/api/health')).status).toBe(200)
  expect((await post('/api/session', { 'sec-fetch-site': 'same-origin' })).status).toBe(200)
  expect((await post('/api/session', { authorization: 'Bearer unverified' })).status).toBe(403)
  expect((await get('/api/health/../upstream')).status).toBe(401)
  expect((await get('/api/upstream/../health')).status).toBe(401)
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
  for (const site of ['same-origin', 'none']) {
    expect((await post('/api/upstream', { ...cookie, 'sec-fetch-site': site })).status).toBe(200)
  }
  expect((await post('/api/upstream', { authorization: 'Bearer demo-user', 'sec-fetch-site': 'cross-site' })).status).toBe(200)
})

test('marks explicit local calls and removes the marker before forwarding', async () => {
  const target = await upstream()
  try {
    const response = await get('/api/health/check', { 'x-fixture-upstream': target.url })
    expect(response.status).toBe(200)
    expect(JSON.parse(response.body)).toEqual({
      automatic: 404,
      marked: { internal: true, visible: false, nodeVisible: false, rawVisible: false, forwarded: { marked: false } },
      external: { marked: false },
      withExternalBase: { marked: false },
    })
    expect((await get('/')).body).toContain('SSR status 404')
  } finally {
    target.server.close()
  }
})

test.each([
  ['/probe//case/', '/probe//case/', '/probe//case/'],
  ['/probe/%2e%2E/Q', '/probe/../Q', '/Q'],
  ['/probe/%2fQ', '/probe/%2FQ', '/probe/%2fQ'],
  ['/probe/%41', '/probe/A', '/probe/%41'],
])('observes actual Nitro/h3 path handling for %s', async (raw, h3, parsed) => {
  const response = await get(raw)
  expect(JSON.parse(response.body)).toEqual({ raw, h3, url: parsed })
})
