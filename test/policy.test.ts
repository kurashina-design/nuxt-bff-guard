import { expect, test } from 'vitest'
import { failureStatus, hasBearerShape, isOwnPageFetch, isSameOriginRequest, visitorFailureStatus } from '../src/runtime/policy'

test.each([[400, 503], [401, 401], [403, 403], [429, 503], [500, 503]])(
  'maps upstream FetchError %i separately from application denials',
  (statusCode, userStatus) => {
    const error = { name: 'FetchError', statusCode }
    expect(failureStatus(error)).toBe(userStatus)
    expect(visitorFailureStatus(error)).toBe(503)
  },
)

test.each([
  [{ statusCode: 429 }, 429],
  [{ statusCode: 401 }, 403],
  [{ statusCode: 403 }, 403],
  [{ statusCode: 500 }, 503],
  [{ statusCode: '429' }, 503],
  [new Error('offline'), 503],
])('maps visitor verifier error %j to %i', (error, status) => {
  expect(visitorFailureStatus(error)).toBe(status)
})

test.each([
  [{ statusCode: 403 }, 403],
  [{ statusCode: 401 }, 401],
  [{ statusCode: 400 }, 401],
  [{ statusCode: 500 }, 503],
  [{ statusCode: '401' }, 503],
  [new Error('network'), 503],
  [null, 503],
])('maps %j to %i', (error, status) => {
  expect(failureStatus(error)).toBe(status)
})

test('Bearer shape accepts one token only', () => {
  expect(hasBearerShape('Bearer abc')).toBe(true)
  expect(hasBearerShape('bearer\tabc')).toBe(true)
  expect(hasBearerShape('Bearer a b')).toBe(false)
  expect(hasBearerShape('Bearer a,b')).toBe(false)
  expect(hasBearerShape('Basic abc')).toBe(false)
  expect(hasBearerShape(null)).toBe(false)
})

test('Fetch Metadata wins over Origin', () => {
  const here = () => 'https://app.example'
  expect(isSameOriginRequest('same-origin', null, here)).toBe(true)
  expect(isSameOriginRequest('none', null, here)).toBe(true)
  expect(isSameOriginRequest('same-site', 'https://app.example', here)).toBe(false)
  expect(isSameOriginRequest(null, 'https://app.example', here)).toBe(true)
  expect(isSameOriginRequest(null, 'https://evil.example', here)).toBe(false)
  expect(isSameOriginRequest(null, null, here)).toBe(false)
  expect(isSameOriginRequest(null, 'https://app.example', () => { throw new Error('bad host') })).toBe(false)
})

test('visitor fetch check passes same-origin only', () => {
  expect(isOwnPageFetch('same-origin')).toBe(true)
  for (const site of ['none', 'same-site', 'cross-site', '', null]) expect(isOwnPageFetch(site)).toBe(false)
})
