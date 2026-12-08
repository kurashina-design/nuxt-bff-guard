// Facts about the released module, read from its package.json at build time
// so the site never shows a version or Nuxt range that the package does not declare.
import { peerDependencies, version } from '../../../package.json'

const repository = 'https://github.com/kurashina-design/nuxt-bff-guard'

export const projectInfo = {
  version,
  // "^4.7.0" → "4.7"
  nuxt: peerDependencies.nuxt.match(/\d+\.\d+/)?.[0] ?? peerDependencies.nuxt,
  packageName: '@kurashina-design/nuxt-bff-guard',
  repository,
  links: {
    github: repository,
    npm: 'https://www.npmjs.com/package/@kurashina-design/nuxt-bff-guard',
    changelog: `${repository}/blob/main/CHANGELOG.md`,
    issues: `${repository}/issues`,
    security: `${repository}/security/policy`,
    contributing: `${repository}/blob/main/CONTRIBUTING.md`,
    license: `${repository}/blob/main/LICENSE`,
  },
} as const
