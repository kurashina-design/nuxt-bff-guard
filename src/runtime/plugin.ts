import { verifyUser } from '#bff-guard-config'

export default defineNitroPlugin(() => {
  if (process.env.NODE_ENV === 'production' && typeof verifyUser !== 'function') {
    throw new Error('[bffGuard] verifyUser is required in production')
  }
})
