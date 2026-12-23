import { addServerPlugin, addServerTemplate, addTypeTemplate, createResolver, defineNuxtModule, getNitroVersion, useLogger } from '@nuxt/kit'
import { isAbsolute, relative, resolve } from 'node:path'
import type { H3Event } from 'h3'
import type { Nitro } from 'nitropack/types'
import { findInternalApiFetches, guardImport, inspectRoutes, publicWriteRoutes, routeAuditFailures } from './route-audit'

type VerifierRoute<Access extends 'user' | 'visitor'> = Readonly<{
  access: Access
  meta: Readonly<Record<string, unknown>> | undefined
}>

export type VerifyUser = (event: H3Event, route: VerifierRoute<'user'>) => { viaBearer: boolean } | Promise<{ viaBearer: boolean }>
export type VerifyVisitor = (event: H3Event, route: VerifierRoute<'visitor'>) => boolean | Promise<boolean>

export interface ModuleOptions {
  /** Default protection of routes: 'user' needs verifyUser; 'visitor' is for sites without user accounts. */
  access?: 'user' | 'visitor'
  /** Positive glob patterns relative to each Nitro server directory, prefixed with server/. */
  routePatterns?: string[]
  /** Require every guarded route to declare a literal access mode. */
  requireExplicitAccess?: boolean
  writeMethods?: string[]
  /** Server module with a default VerifyUser export, relative to rootDir. */
  verifyUser?: string
  /** Server module with a default VerifyVisitor export, relative to rootDir. */
  verifyVisitor?: string
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@kurashina-design/nuxt-bff-guard',
    configKey: 'bffGuard',
    compatibility: { nuxt: '^4.7.0' },
  },
  setup(options, nuxt) {
    if (getNitroVersion(nuxt) !== 2) throw new Error('[bffGuard] Nitro 2 is required')
    const runtime = createResolver(import.meta.url).resolve('./runtime')
    if (['apiPrefix', 'publicPaths', 'internalRequests'].some(key => Object.hasOwn(options, key))) {
      throw new Error('[bffGuard] Legacy configuration detected. Migrate routes to defineBffHandler first.')
    }
    const access = options.access ?? 'user'
    if (access !== 'user' && access !== 'visitor') {
      throw new Error("[bffGuard] access must be 'user' or 'visitor'")
    }
    if (options.requireExplicitAccess !== undefined && typeof options.requireExplicitAccess !== 'boolean') {
      throw new Error('[bffGuard] requireExplicitAccess must be a boolean')
    }
    if (access === 'user' && !options.verifyUser && process.env.NODE_ENV === 'production') {
      throw new Error('[bffGuard] verifyUser is required in production')
    }

    const routePatterns = options.routePatterns ?? ['server/api/**']
    if (!Array.isArray(routePatterns) || !routePatterns.length || routePatterns.some(pattern =>
      typeof pattern !== 'string' || !pattern.startsWith('server/') || pattern === 'server/'
      || pattern.includes('\\') || pattern.split('/').includes('..') || pattern.slice(7).startsWith('!'))) {
      throw new Error('[bffGuard] routePatterns must contain positive server/ glob patterns')
    }
    const settings = {
      access,
      writeMethods: (options.writeMethods ?? ['POST', 'PUT', 'PATCH', 'DELETE']).map(method => method.toUpperCase()),
      dev: nuxt.options.dev,
      verifyVisitor: Boolean(options.verifyVisitor),
    }
    const rootDir = nuxt.options.rootDir
    let scanRevision = 0
    let previousWarnings = new Set<string>()
    const checkRoutes = async (nitro: Nitro, initial: boolean) => {
      const revision = ++scanRevision
      const apiDir = nitro.options.apiDir || 'api'
      const patterns = routePatterns.map(pattern => pattern === 'server/api/**'
        ? 'server/' + apiDir + '/**'
        : pattern)
      const result = await inspectRoutes(
        nitro.options.scanDirs,
        patterns,
        nitro.options.ignore,
        rootDir,
      )
      if (revision !== scanRevision) return
      const logger = useLogger('bffGuard')
      const { routes, unguarded } = result
      const missingVerifier = access === 'visitor' && !options.verifyUser
        ? routes.filter(route => route.access === 'user').map(route => route.file)
        : []
      const emptyPatterns = options.routePatterns
        ? routePatterns.filter((_, index) => result.unmatchedPatterns.includes(patterns[index]!))
        : []
      const failures = routeAuditFailures(result, options.requireExplicitAccess ?? false)
      if (!settings.dev) {
        for (const pattern of emptyPatterns) logger.warn('No route files matched routePatterns entry: ' + pattern)
        if (failures.length) throw new Error('[bffGuard] Route coverage check failed.\n' + failures.join('\n'))
        if (missingVerifier.length) throw new Error('[bffGuard] verifyUser is required for these user routes:\n' + missingVerifier.map(file => '  - ' + file).join('\n'))
      } else {
        const warnings = new Set([
          ...emptyPatterns.map(pattern => 'No route files matched routePatterns entry: ' + pattern),
          ...unguarded.map(file => 'Route needs defineBffHandler in its default export: ' + file),
          ...routes.filter(route => options.requireExplicitAccess && route.access !== 'user'
            && route.access !== 'visitor' && route.access !== 'public').map(route => 'Route needs an explicit access mode: ' + route.file),
          ...missingVerifier.map(file => 'verifyUser is required for user route: ' + file),
        ])
        for (const warning of warnings) if (!previousWarnings.has(warning)) logger.warn(warning)
        previousWarnings = warnings
      }
      if (!initial) return
      const audited = new Set(routes.map(route => route.file))
      const unchecked = nitro.scannedHandlers.filter(handler =>
        handler.route && !handler.middleware && !audited.has(relative(rootDir, handler.handler))).length
      const report = [
        'Audited file routes: ' + routes.length,
        'Unchecked file routes: ' + unchecked,
      ]
      for (const [mode, heading] of [
        ['public', 'Public routes:'],
        ['visitor', 'Visitor routes:'],
        ['unknown', 'Unknown route access. Check these routes manually because access is not a literal:'],
      ] as const) {
        const files = routes.filter(route => route.access === mode).map(route => route.file)
        if (files.length) report.push(heading, ...files.map(file => '  - ' + file))
      }
      const defaults = routes.filter(route => route.access === 'default').length
      if (access === 'visitor' && defaults) report.push(`${defaults} routes use the default access 'visitor'`)
      const writes = publicWriteRoutes(routes, settings.writeMethods)
      if (writes.length) report.push('Public routes that accept writes:', ...writes.map(file => '  - ' + file))
      logger.info(report.join('\n'))
    }

    nuxt.hook('nitro:init', nitro => {
      if (!settings.dev) return
      nitro.hooks.hook('compiled', () => checkRoutes(nitro, false).catch(() => {
        useLogger('bffGuard').warn('Could not recheck routes after compilation.')
      }))
    })
    nuxt.hook('nitro:build:before', async nitro => {
      await checkRoutes(nitro, true)

      const internalFetches = await findInternalApiFetches(
        nitro.options.scanDirs,
        nitro.options.ignore,
        nuxt.options.rootDir,
      )
      if (internalFetches.length) {
        useLogger('bffGuard').warn([
          'Server-side HTTP calls to your own API pass through the guard. Replace them with direct calls to server functions:',
          ...internalFetches.map(location => `  - ${location.file}:${location.line}`),
        ].join('\n'))
      }
    })

    const verifierExport = (name: 'verifyUser' | 'verifyVisitor') => {
      const path = options[name]
      if (!path) return 'export const ' + name + ' = undefined'
      const file = isAbsolute(path) ? path : resolve(nuxt.options.rootDir, path)
      return 'export { default as ' + name + ' } from ' + JSON.stringify(file)
    }

    addServerTemplate({
      filename: '#bff-guard-config',
      getContents: () => [
        'export const settings = ' + JSON.stringify(settings),
        verifierExport('verifyUser'),
        verifierExport('verifyVisitor'),
      ].join('\n'),
    })
    addServerTemplate({
      filename: guardImport,
      getContents: () => 'export { defineBffHandler } from ' + JSON.stringify(resolve(runtime, 'guard')),
    })
    addTypeTemplate({
      filename: 'types/bff-guard.d.ts',
      getContents: () => [
        "declare module '#bff-guard' {",
        '  export const defineBffHandler: typeof import(' + JSON.stringify(resolve(runtime, 'guard')) + ').defineBffHandler',
        '}',
      ].join('\n'),
    }, { nitro: true, nuxt: true })
    addServerPlugin(resolve(runtime, 'plugin'))
  },
})
