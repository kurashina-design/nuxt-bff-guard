export default defineEventHandler((event) => {
  setResponseHeader(event, 'x-fixture-middleware', 'ran')
  if (event.node.req.url?.startsWith('/probe')) {
    return { raw: event.node.req.url, h3: event.path, url: getRequestURL(event).pathname }
  }
})
