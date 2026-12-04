export default defineEventHandler((event) => {
  setResponseHeader(event, 'x-fixture-middleware', 'ran')
})
