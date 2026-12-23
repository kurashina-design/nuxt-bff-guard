import { defineBffHandler } from '#bff-guard'

export default defineBffHandler((event) => {
  setResponseHeader(event, 'x-fixture-handler', 'ran')
  return { sent: true }
}, { access: 'visitor', meta: { test: 'contact' } })
