import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  modules: [process.env.BFF_TEST_DIST === '1' ? '../../dist/module.mjs' : '../../src/module'],
  compatibilityDate: '2026-11-27',
  bffGuard: {
    verifyUser: fileURLToPath(new URL('../../playground/server/auth/verify-user.ts', import.meta.url)),
    publicPaths: ['/api/health', '/api/session'],
    internalRequests: {
      enabled: true,
      internalOnlyPaths: ['/api/internal'],
      markFetch: 'explicit',
    },
  },
})
