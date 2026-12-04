export default defineBffHandler((event) => {
  setResponseHeader(event, 'x-fixture-handler', 'ran')
  return { source: 'mock-upstream' }
})
