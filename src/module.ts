import { addServerHandler, addServerImports, addServerPlugin, createResolver, defineNuxtModule, getNitroVersion } from '@nuxt/kit'
import { isAbsolute, resolve } from 'node:path'
import type { H3Event } from 'h3'

export type VerifyUser = (event: H3Event) => { viaBearer: boolean } | Promise<{ viaBearer: boolean }>

export interface ModuleOptions {
  apiPrefix?: string
  publicPaths?: string[]
  writeMethods?: string[]
  /** Server module with a default VerifyUser export, relative to rootDir. */
  verifyUser?: string
  internalRequests?: {
    enabled?: boolean
    headerName?: string
    internalOnlyPaths?: string[]
    markFetch?: 'auto' | 'explicit'
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-safe-bff',
    configKey: 'bffGuard',
  },
  setup(options, nuxt) {
    if (getNitroVersion(nuxt) !== 2) throw new Error('[bffGuard] Nitro 2 is required')
    const runtime = createResolver(import.meta.url).resolve('./runtime')
    const apiPrefix = configPath(options.apiPrefix ?? '/api')
    const paths = (entries: string[] = []) => entries.map((entry) => {
      const path = configPath(entry)
      if (path !== apiPrefix && !path.startsWith(apiPrefix + '/')) {
        throw new Error('[bffGuard] Exception paths must be under apiPrefix')
      }
      return path
    })
    const internal = options.internalRequests
    const headerName = (internal?.headerName ?? 'x-internal-request').toLowerCase()
    if (internal?.enabled && (!/^x-[a-z0-9-]+$/.test(headerName) || headerName.startsWith('x-forwarded-'))) {
      throw new Error('[bffGuard] headerName must be a dedicated X- header')
    }
    if (!options.verifyUser && process.env.NODE_ENV === 'production') {
      throw new Error('[bffGuard] verifyUser is required in production')
    }

    const verifier = options.verifyUser
      ? (isAbsolute(options.verifyUser) ? options.verifyUser : resolve(nuxt.options.rootDir, options.verifyUser))
      : undefined
    const settings = {
      apiPrefix,
      publicPaths: paths(options.publicPaths),
      writeMethods: (options.writeMethods ?? ['POST', 'PUT', 'PATCH', 'DELETE']).map(method => method.toUpperCase()),
      internalEnabled: internal?.enabled ?? false,
      headerName,
      internalOnlyPaths: paths(internal?.internalOnlyPaths),
      markFetch: internal?.markFetch ?? 'explicit',
      dev: nuxt.options.dev,
    }

    nuxt.hook('nitro:config', (config) => {
      config.virtual ||= {}
      config.virtual['#bff-guard-config'] = [
        'export const settings = ' + JSON.stringify(settings),
        verifier
          ? 'export { default as verifyUser } from ' + JSON.stringify(verifier)
          : 'export const verifyUser = undefined',
      ].join('\n')
    })
    addServerHandler({ middleware: true, handler: resolve(runtime, 'guard') })
    addServerPlugin(resolve(runtime, 'plugin'))
    if (settings.internalEnabled) {
      addServerImports({ name: 'internalFetch', from: resolve(runtime, 'internal') })
    }
  },
})

function configPath(value: string) {
  const path = value.toLowerCase().replace(/\/+$/, '')
  if (!/^\/(?:[a-z0-9_.~-]+\/)*[a-z0-9_.~-]+$/.test(path)
    || path.split('/').some(segment => segment === '.' || segment === '..')) {
    throw new Error('[bffGuard] Expected a canonical absolute path prefix')
  }
  return path
}
