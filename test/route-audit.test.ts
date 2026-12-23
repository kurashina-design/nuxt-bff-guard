import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildNuxt, loadNuxt, useLogger } from '@nuxt/kit'
import { expect, test } from 'vitest'
import { auditRoutes, findInternalApiFetches, inspectRoutes, publicWriteRoutes } from '../src/route-audit'

test('checks each pattern across all scan directories and treats spread arguments as unknown', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-scan-'))
  try {
    const layer = join(root, 'layer/server')
    const server = join(root, 'server')
    await mkdir(join(layer, 'api'), { recursive: true })
    await mkdir(server)
    await writeFile(join(layer, 'api/item.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      "const args = [() => 200] as const",
      "export default defineBffHandler(...args, { access: 'user' })",
    ].join('\n'))
    const patterns = ['server/api/**', 'server/absent/**']
    const result = await inspectRoutes([server, layer], patterns, [], root)
    expect(result.unmatchedPatterns).toEqual(['server/absent/**'])
    expect(result.routes).toEqual([{ file: 'layer/server/api/item.ts', access: 'unknown' }])
    await expect(auditRoutes([server, layer], patterns, [], root, true)).rejects.toThrow(/Set access/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('reports public write routes using Nitro method suffixes and configured methods', () => {
  const routes = [
    'contact.post.ts', '[id].delete.ts', 'health.get.ts', 'index.ts', 'entry.put.prod.mts',
    'index.prerender.ts', 'ping.options.ts',
  ].map(file => ({ file, access: 'public' as const }))
  const all = [...routes, { file: 'unknown.post.ts', access: 'unknown' as const }]
  expect(publicWriteRoutes(all, ['POST', 'DELETE', 'PUT'])).toEqual([
    'contact.post.ts', '[id].delete.ts', 'index.ts (any method)', 'entry.put.prod.mts', 'index.prerender.ts (any method)',
  ])
  expect(publicWriteRoutes(all, ['get', 'OPTIONS'])).toEqual([
    'health.get.ts', 'index.ts (any method)', 'index.prerender.ts (any method)', 'ping.options.ts',
  ])
})

test.each([
  { directory: 'api', bffGuard: {} },
  { directory: 'routes', bffGuard: { routePatterns: ['server/routes/**'] } },
])('a Nuxt build rejects an unwrapped route in server/$directory', async ({ directory, bffGuard }) => {
  const root = await mkdtemp(join(tmpdir(), 'bff-build-'))
  try {
    const server = join(root, 'server')
    await mkdir(join(server, directory), { recursive: true })
    await writeFile(join(server, directory, 'forgotten.get.ts'), 'export default defineEventHandler(() => "unprotected")')
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
      dev: false,
      overrides: {
        buildDir: join(root, 'build'),
        nitro: { scanDirs: [server] },
        bffGuard,
      },
    })
    try {
      await expect(buildNuxt(nuxt)).rejects.toThrow(/Route coverage check failed[\s\S]*forgotten\.get\.ts/)
    } finally {
      await nuxt.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test('custom patterns accept explicit aliases and reject fake wrappers and re-exports', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-audit-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await mkdir(join(server, 'routes'), { recursive: true })
    await writeFile(join(server, 'api', 'out-of-scope.get.ts'), 'export default () => 200')
    await writeFile(join(server, 'routes', 'health.get.ts'), [
      "import { defineBffHandler as guard } from '#bff-guard'",
      "export default guard(() => 200, { access: 'public' })",
    ].join('\n'))
    await expect(auditRoutes([server], ['server/routes/**'], [], root)).resolves.toEqual([
      { file: 'server/routes/health.get.ts', access: 'public' },
    ])

    await writeFile(join(server, 'routes', 'fake.get.ts'), [
      "import { defineBffHandler } from './local'",
      'export default defineBffHandler(() => 200)',
    ].join('\n'))
    await writeFile(join(server, 'routes', 'forward.get.ts'), "export { default } from './other'")
    await expect(auditRoutes([server], ['server/routes/**'], [], root))
      .rejects.toThrow(/server\/routes\/fake\.get\.ts[\s\S]*server\/routes\/forward\.get\.ts/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.each([
  "{ access: 'user' }",
  "{ access: 'visitor' }",
  "{ access: 'public' }",
  "{ 'access': 'public' }",
  "{ ...options, access: 'public' }",
  "{ access: 'public' } as const",
  "({ access: 'public' as const })",
  "{ access: 'public' } satisfies { access: 'public' }",
])('explicit access passes the route audit: %s', async (literal) => {
  const root = await mkdtemp(join(tmpdir(), 'bff-audit-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api', 'route.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      "const options = { access: 'user' as const }",
      `export default defineBffHandler(() => 200, ${literal})`,
    ].join('\n'))
    await expect(auditRoutes([server], ['server/api/**'], [], root, true)).resolves.toHaveLength(1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test.each([
  { name: 'missing access', options: '{}' },
  { name: 'a variable', options: '{ access }' },
  { name: 'no options argument', options: '' },
  { name: 'a spread only', options: '{ ...options }' },
  { name: 'a spread after the literal', options: "{ access: 'public', ...options }" },
  { name: 'a later access property', options: "{ access: 'public', access }" },
  { name: 'a computed key after the literal', options: "{ access: 'public', [key]: access }" },
  { name: 'an unknown mode', options: "{ access: 'admin' }" },
])('explicit access rejects $name', async ({ options }) => {
  const root = await mkdtemp(join(tmpdir(), 'bff-audit-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api', 'implicit.get.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      "const access = 'user'",
      "const key = 'access'",
      'const options = { access }',
      `export default defineBffHandler(() => 200${options ? `, ${options}` : ''})`,
    ].join('\n'))
    await expect(auditRoutes([server], ['server/api/**'], [], root, true))
      .rejects.toThrow(/Set access[\s\S]*server\/api\/implicit\.get\.ts/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('explicit access is optional by default', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-audit-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api', 'implicit.get.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      'export default defineBffHandler(() => 200)',
    ].join('\n'))
    await expect(auditRoutes([server], ['server/api/**'], [], root)).resolves.toEqual([
      { file: 'server/api/implicit.get.ts', access: 'default' },
    ])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

const reportRoutes = {
  'a-user': "{ access: 'user' }",
  'b-visitor': "{ access: 'visitor' }",
  'c-public': "({ access: 'public' } as const)",
  'd-default': '{}',
  'e-unknown': "{ access: 'public', ...options }",
}

test('reports route access without failing a visitor-default Nuxt build', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-report-'))
  const server = join(root, 'server')
  const logger = useLogger()
  const level = logger.level
  const messages: unknown[] = []
  const warnings: unknown[] = []
  const reporter: Parameters<typeof logger.addReporter>[0] = {
    log(entry) {
      if (entry.tag === 'bffGuard' && entry.type === 'info') messages.push(entry.args[0])
      if (entry.tag === 'bffGuard' && entry.type === 'warn') warnings.push(entry.args[0])
    },
  }
  logger.addReporter(reporter)
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await Promise.all(Object.entries(reportRoutes).map(([name, options]) =>
      writeFile(join(server, 'api', name + '.get.ts'), [
        "import { defineBffHandler } from '#bff-guard'",
        "const options = { access: 'visitor' as const }",
        `export default defineBffHandler(() => 200, ${options})`,
      ].join('\n'))))

    const routes = await auditRoutes([server], ['server/api/**'], [], root)
    expect(routes.map(route => route.access)).toEqual(['user', 'visitor', 'public', 'default', 'unknown'])
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
      dev: false,
      overrides: {
        buildDir: join(root, 'build'),
        nitro: { scanDirs: [server] },
        bffGuard: { access: 'visitor', routePatterns: ['server/api/[a-e]-*.get.ts', 'server/absent/**'] },
      },
    })
    try {
      logger.level = 3
      await expect(buildNuxt(nuxt)).resolves.toBeUndefined()
      expect(messages).toHaveLength(1)
      const message = messages[0]
      expect(message).toMatch(/Public routes:[\s\S]*c-public\.get\.ts/)
      expect(message).toMatch(/Visitor routes:[\s\S]*b-visitor\.get\.ts/)
      expect(message).toMatch(/Unknown route access[\s\S]*e-unknown\.get\.ts/)
      expect(message).toContain("1 routes use the default access 'visitor'")
      expect(message).toContain('Audited file routes: 5')
      expect(message).toContain('Unchecked file routes: 4')
      expect(warnings.filter(warning => String(warning).includes('server/absent/**'))).toHaveLength(1)
      expect(message).not.toMatch(/a-user|d-default/)
    } finally {
      await nuxt.close()
    }
  } finally {
    logger.removeReporter(reporter)
    logger.level = level
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test('rejects an audited user route without a verifier under a visitor default', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-mixed-'))
  try {
    const server = join(root, 'server')
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api/member.get.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      "export default defineBffHandler(() => 200, { access: 'user' })",
    ].join('\n'))
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
      dev: false,
      overrides: {
        buildDir: join(root, 'build'),
        nitro: { scanDirs: [server] },
        bffGuard: { access: 'visitor', verifyUser: '' },
      },
    })
    try {
      await expect(buildNuxt(nuxt)).rejects.toThrow(/verifyUser[\s\S]*member\.get\.ts/)
    } finally {
      await nuxt.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test('reports missing guards and explicit access in separate lists', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-audit-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api', 'unguarded.get.ts'), 'export default defineEventHandler(() => 200)')
    await expect(auditRoutes([server], ['server/api/**'], [], root, true)).rejects.toThrow(
      /Import defineBffHandler[\s\S]*unguarded\.get\.ts[\s\S]*Set access[\s\S]*unguarded\.get\.ts/,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a Nuxt build enforces explicit access and lists the route', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-build-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'api'), { recursive: true })
    await writeFile(join(server, 'api', 'implicit.get.ts'), [
      "import { defineBffHandler } from '#bff-guard'",
      'export default defineBffHandler(() => 200)',
    ].join('\n'))
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
      dev: false,
      overrides: {
        buildDir: join(root, 'build'),
        nitro: { scanDirs: [server] },
        bffGuard: { requireExplicitAccess: true },
      },
    })
    try {
      await expect(buildNuxt(nuxt)).rejects.toThrow(/Set access[\s\S]*implicit\.get\.ts/)
    } finally {
      await nuxt.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test('a Nuxt build rejects a non-boolean requireExplicitAccess', async () => {
  await expect(loadNuxt({
    cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
    dev: false,
    overrides: { bffGuard: { requireExplicitAccess: 'yes' } as never },
  })).rejects.toThrow(/requireExplicitAccess must be a boolean/)
})

test('finds literal internal API fetches with file and line and ignores dynamic or external URLs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-fetch-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'utils'), { recursive: true })
    await writeFile(join(server, 'utils', 'calls.ts'), [
      "await $fetch('/api/x')",
      'await event.$fetch(`/api/${id}`)',
      "await event.fetch('/api')",
      "await $fetch('https://example.com/api/x')",
      'await $fetch(url)',
      "await $fetch('/api?page=2')",
      "await $fetch('/apiary')",
      "await $fetch('/api/x' as string)",
    ].join('\n'))
    await writeFile(join(server, 'utils', 'ignored.ts'), "await $fetch('/api/ignored')")
    await expect(findInternalApiFetches([server], ['utils/ignored.ts'], root)).resolves.toEqual([
      { file: 'server/utils/calls.ts', line: 1 },
      { file: 'server/utils/calls.ts', line: 2 },
      { file: 'server/utils/calls.ts', line: 3 },
      { file: 'server/utils/calls.ts', line: 6 },
      { file: 'server/utils/calls.ts', line: 8 },
    ])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('an internal API fetch warning does not fail the Nuxt build', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bff-build-'))
  const server = join(root, 'server')
  try {
    await mkdir(join(server, 'utils'), { recursive: true })
    await writeFile(join(server, 'utils', 'internal.ts'), "export const call = () => $fetch('/api/x')")
    const nuxt = await loadNuxt({
      cwd: fileURLToPath(new URL('./fixture', import.meta.url)),
      dev: false,
      overrides: { buildDir: join(root, 'build'), nitro: { scanDirs: [server] } },
    })
    try {
      await expect(buildNuxt(nuxt)).resolves.toBeUndefined()
    } finally {
      await nuxt.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)
