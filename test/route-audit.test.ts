import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildNuxt, loadNuxt } from '@nuxt/kit'
import { expect, test } from 'vitest'
import { auditRoutes } from '../src/route-audit'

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
