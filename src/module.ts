import { addServerImports, addServerPlugin, addServerTemplate, createResolver, defineNuxtModule, getNitroVersion } from '@nuxt/kit'
import { isAbsolute, resolve } from 'node:path'
import type { H3Event } from 'h3'

export type VerifyUser = (event: H3Event) => { viaBearer: boolean } | Promise<{ viaBearer: boolean }>

export interface ModuleOptions {
  writeMethods?: string[]
  /** Server module with a default VerifyUser export, relative to rootDir. */
  verifyUser?: string
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-safe-bff',
    configKey: 'bffGuard',
  },
  setup(options, nuxt) {
    if (getNitroVersion(nuxt) !== 2) throw new Error('[bffGuard] Nitro 2 is required')
    const runtime = createResolver(import.meta.url).resolve('./runtime')
    if (['apiPrefix', 'publicPaths', 'internalRequests'].some(key => Object.hasOwn(options, key))) {
      throw new Error('[bffGuard] Legacy configuration detected. Migrate routes to defineBffHandler first.')
    }
    if (!options.verifyUser && process.env.NODE_ENV === 'production') {
      throw new Error('[bffGuard] verifyUser is required in production')
    }

    const verifier = options.verifyUser
      ? (isAbsolute(options.verifyUser) ? options.verifyUser : resolve(nuxt.options.rootDir, options.verifyUser))
      : undefined
    const settings = {
      writeMethods: (options.writeMethods ?? ['POST', 'PUT', 'PATCH', 'DELETE']).map(method => method.toUpperCase()),
      dev: nuxt.options.dev,
    }

    addServerTemplate({
      filename: '#bff-guard-config',
      getContents: () => [
        'export const settings = ' + JSON.stringify(settings),
        verifier
          ? 'export { default as verifyUser } from ' + JSON.stringify(verifier)
          : 'export const verifyUser = undefined',
      ].join('\n'),
    })
    addServerImports({ name: 'defineBffHandler', from: resolve(runtime, 'guard') })
    addServerPlugin(resolve(runtime, 'plugin'))
  },
})
