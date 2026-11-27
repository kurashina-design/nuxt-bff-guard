import { fileURLToPath } from 'node:url'
import { setup, url } from '@nuxt/test-utils/e2e'
import { expect, test } from 'vitest'
import { send, upstream } from './http'

await setup({
  rootDir: fileURLToPath(new URL('./fixture', import.meta.url)),
  setupTimeout: 120_000,
  nuxtConfig: {
    app: { baseURL: '/demo/' },
    bffGuard: { internalRequests: { markFetch: 'auto' } },
  },
})

test('auto marks Nitro and SSR calls but leaves external URLs and external baseURL unmarked', async () => {
  const target = await upstream()
  try {
    const response = await send(url('/'), '/demo/api/health/check', { headers: { 'x-fixture-upstream': target.url } })
    expect(response.status).toBe(200)
    expect(JSON.parse(response.body)).toMatchObject({
      automatic: 200,
      external: { marked: false },
      withExternalBase: { marked: false },
    })
    expect((await send(url('/'), '/demo/')).body).toContain('SSR status 200')
  } finally {
    target.server.close()
  }
})
