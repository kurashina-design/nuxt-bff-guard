import { readFile } from 'node:fs/promises'
import { expect, test } from 'vitest'
import module from '../src/module'

test('module compatibility matches the Nuxt peer dependency', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

  expect(module.getMeta).toBeTypeOf('function')
  expect((await module.getMeta!()).compatibility?.nuxt).toBe(packageJson.peerDependencies.nuxt)
})
