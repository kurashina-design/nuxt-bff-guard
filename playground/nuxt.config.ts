export default defineNuxtConfig({
  modules: ['../src/module'],
  compatibilityDate: '2026-11-27',
  bffGuard: {
    verifyUser: './server/auth/verify-user',
    publicPaths: ['/api/health', '/api/session'],
  },
})
