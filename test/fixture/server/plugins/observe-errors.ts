import { setResponseHeader } from 'h3'
import { defineNitroPlugin } from 'nitropack/runtime'

export default defineNitroPlugin(app => {
  app.hooks.hook('error', (error, { event, tags }) => {
    if (!event || !tags?.includes('bff-guard')) return
    setResponseHeader(event, 'x-fixture-captured', error.name)
    if (event.headers.get('x-test-error-hook') === 'fail') throw new Error('synthetic observer error')
  })
})
