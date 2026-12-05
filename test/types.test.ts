import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { expect, test } from 'vitest'

const fixture = fileURLToPath(new URL('./fixture', import.meta.url))

// Typed $fetch makes the app project import server route files, so the
// #bff-guard declaration must reach the app types as well as the server types.
test('nuxt prepare references the #bff-guard declaration from the app and server types', async () => {
  await promisify(execFile)('npx', ['nuxt', 'prepare', fixture], { env: process.env })
  for (const file of ['nuxt.d.ts', 'types/nitro-nuxt.d.ts']) {
    expect(await readFile(`${fixture}/.nuxt/${file}`, 'utf8'), file).toContain('bff-guard.d.ts')
  }
}, 120_000)
