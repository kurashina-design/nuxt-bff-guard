import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildNuxt, loadNuxt } from '@nuxt/kit'
import { expect, test } from 'vitest'
import { auditRoutes, findInternalApiFetches } from '../src/route-audit'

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
    await expect(auditRoutes([server], ['server/routes/**'], [], root)).resolves.toBeUndefined()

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
    await expect(auditRoutes([server], ['server/api/**'], [], root, true)).resolves.toBeUndefined()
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
    await expect(auditRoutes([server], ['server/api/**'], [], root)).resolves.toBeUndefined()
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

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
