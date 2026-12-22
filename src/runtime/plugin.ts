import { defineNitroPlugin } from 'nitropack/runtime'
import { settings, verifyUser, verifyVisitor } from '#bff-guard-config'

export default defineNitroPlugin(() => {
  if (process.env.NODE_ENV === 'production' && settings.access === 'user' && typeof verifyUser !== 'function') {
    throw new Error('[bffGuard] verifyUser is required in production')
  }
  if (settings.verifyVisitor && typeof verifyVisitor !== 'function') {
    throw new Error('[bffGuard] verifyVisitor must default-export a function')
  }
})
