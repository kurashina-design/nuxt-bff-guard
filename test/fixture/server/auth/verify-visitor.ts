import { getHeader, setResponseHeader } from 'h3'

// Requests without the test header retain the fixture's existing behavior.
export default async function verifyVisitor(event: import('h3').H3Event, route: Parameters<import('../../../../src/module').VerifyVisitor>[1]) {
  const outcome = getHeader(event, 'x-test-visitor')
  setResponseHeader(event, 'x-fixture-visitor-check', 'ran')
  setResponseHeader(event, 'x-fixture-visitor-meta', route.access + ':' + String(route.meta?.test))
  switch (outcome) {
    case 'false': return false
    case 'undefined': return undefined
    case 'truthy': return 'yes'
    case '403': case '429': case '500':
      throw Object.assign(new Error('synthetic visitor failure'), { statusCode: Number(outcome) })
    case 'fetch400': case 'fetch401': case 'fetch403': case 'fetch429': case 'fetch500':
      throw Object.assign(new Error('synthetic upstream failure'), { name: 'FetchError', statusCode: Number(outcome.slice(5)) })
    default: return true
  }
}
