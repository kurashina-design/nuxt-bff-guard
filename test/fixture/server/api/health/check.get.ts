export default defineEventHandler(async (event) => {
  const route = '/api/internal/echo'
  const probe = getRequestHeader(event, 'x-fixture-upstream') || ''
  if (!/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(probe)) throw createError({ statusCode: 400 })
  const unmarked = await $fetch.raw(route, { ignoreResponseError: true })
  const marked = await internalFetch(route, { headers: { 'x-fixture-upstream': probe } })
  const external = await $fetch(probe)
  const withExternalBase = await $fetch('/echo', { baseURL: probe })
  return { automatic: unmarked.status, marked, external, withExternalBase }
})
