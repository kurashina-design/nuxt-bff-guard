export default defineEventHandler(async (event) => {
  const upstream = getRequestHeader(event, 'x-fixture-upstream')
  return {
    internal: event.context.bffGuard?.internal,
    visible: event.headers.has('x-internal-request'),
    nodeVisible: Object.hasOwn(event.node.req.headers, 'x-internal-request'),
    rawVisible: event.node.req.rawHeaders.some(name => name.toLowerCase() === 'x-internal-request'),
    forwarded: upstream ? await $fetch(upstream, { headers: new Headers(event.headers) }) : null,
  }
})
