import { fileURLToPath } from 'node:url'
import { loadNuxt } from '@nuxt/kit'
import { expect, test, vi } from 'vitest'

test('production Nuxt initialization fails when verifyUser is missing', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  try {
    await expect(loadNuxt({
      cwd: fileURLToPath(new URL('../playground', import.meta.url)),
      dev: false,
      overrides: { bffGuard: { verifyUser: '' } },
    })).rejects.toThrow('verifyUser is required in production')
  } finally {
    vi.unstubAllEnvs()
  }
})

test.each([
  { apiPrefix: '/api' },
  { publicPaths: ['/api/health'] },
  { internalRequests: { enabled: true } },
])('rejects old configuration instead of silently dropping route coverage: %j', async (legacy) => {
  await expect(loadNuxt({
    cwd: fileURLToPath(new URL('../playground', import.meta.url)),
    dev: false,
    overrides: { bffGuard: { verifyUser: './server/auth/verify-user.ts', ...legacy } },
  })).rejects.toThrow('Legacy configuration detected')
})

test('visitor access needs no verifyUser in production', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  try {
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('../playground', import.meta.url)),
      dev: false,
      overrides: { bffGuard: { access: 'visitor', verifyUser: '' } },
    })
    await nuxt.close()
  } finally {
    vi.unstubAllEnvs()
  }
})

test('rejects an unknown access value', async () => {
  await expect(loadNuxt({
    cwd: fileURLToPath(new URL('../playground', import.meta.url)),
    dev: false,
    overrides: { bffGuard: { verifyUser: './server/auth/verify-user.ts', access: 'anyone' as never } },
  })).rejects.toThrow("access must be 'user' or 'visitor'")
})
