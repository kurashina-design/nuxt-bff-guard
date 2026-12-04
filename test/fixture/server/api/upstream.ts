import { defineBffHandler } from '#bff-guard'

export default defineBffHandler((event) => {
  setResponseHeader(event, 'x-fixture-handler', 'ran')
  return { source: 'mock-upstream' }
})
