import { getHeader, setResponseHeader } from 'h3'

// Requests without the test header retain the fixture's existing behavior.
export default async function verifyVisitor(event: import('h3').H3Event) {
  const outcome = getHeader(event, 'x-test-visitor')
  setResponseHeader(event, 'x-fixture-visitor-check', 'ran')
  switch (outcome) {
    case 'false': return false
    case 'undefined': return undefined
    case 'truthy': return 'yes'
    case '403': case '429': case '500': throw { statusCode: Number(outcome) }
    default: return true
  }
}
