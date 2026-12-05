import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = fileURLToPath(new URL('..', import.meta.url))
const installed = fileURLToPath(new URL('./fixture/node_modules/@kurashina-design/nuxt-bff-guard', import.meta.url))

// With BFF_TEST_DIST=1 the fixture loads the module by its package name, the
// way an app does after `npm install`. Pack the built module and unpack it
// into the fixture's node_modules so the test sees exactly the published
// files, and Nitro treats the runtime as a dependency (no auto-imports).
export default async function () {
  if (process.env.BFF_TEST_DIST !== '1') return
  const temp = await mkdtemp(join(tmpdir(), 'bff-guard-pack-'))
  try {
    const { stdout } = await run('npm', ['pack', '--json', '--pack-destination', temp], { cwd: root })
    const [{ filename }] = JSON.parse(stdout) as [{ filename: string }]
    await rm(installed, { recursive: true, force: true })
    await mkdir(installed, { recursive: true })
    await run('tar', ['-xzf', join(temp, filename), '--strip-components=1', '-C', installed])
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}
