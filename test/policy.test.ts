import { expect, test } from 'vitest'
import { failureStatus, hasBearerShape, isOwnPageFetch, isSameOriginRequest } from '../src/runtime/policy'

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
