export default defineNuxtConfig({
  modules: ['../src/module'],
  compatibilityDate: '2026-11-27',
  // Fixed port in this project's band (see the shared dev-ports list).
  devServer: { port: 5200 },
  bffGuard: {
    verifyUser: './server/auth/verify-user',
  },
})
