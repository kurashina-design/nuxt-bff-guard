import { settings, verifyUser } from '#bff-guard-config'
import guard, { setMountPath } from './guard'
import { installInternalFetch } from './internal'

// Nitro's generated handler list places scanned middleware before handlers
// registered through Nuxt Kit. Move the very same layer after registration.
export default defineNitroPlugin((nitro) => {
  if (process.env.NODE_ENV === 'production' && typeof verifyUser !== 'function') {
    throw new Error('[bffGuard] verifyUser is required in production')
  }
  const stack = nitro.h3App.stack
  const index = stack.findIndex(layer => layer.handler === guard)
  if (index === -1) throw new Error('[bffGuard] Could not install guard before middleware')
  const [layer] = stack.splice(index, 1)
  if (!layer) throw new Error('[bffGuard] Guard layer is missing')
  setMountPath(layer.route)
  layer.route = '/'
  stack.unshift(layer)

  if (settings.internalEnabled) installInternalFetch(globalThis.$fetch, nitro.localFetch)
})
