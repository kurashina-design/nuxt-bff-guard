import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  // BFF_TEST_DIST=1: the packed module, installed in ./node_modules by test/global-setup.ts.
  modules: [process.env.BFF_TEST_DIST === '1' ? '@kurashina-design/nuxt-bff-guard' : '../../src/module'],
  compatibilityDate: '2026-11-27',
  bffGuard: {
    verifyVisitor: './server/auth/verify-visitor.ts',
    verifyUser: fileURLToPath(new URL('../../playground/server/auth/verify-user.ts', import.meta.url)),
  },
})
