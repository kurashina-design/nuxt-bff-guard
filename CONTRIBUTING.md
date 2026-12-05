# Contributing

Nuxt BFF Guard is a module that applies your existing user verification to Nuxt server APIs in one place. Integrations with auth providers are welcome as `verifyUser` examples. Make it clear where the existing session or Bearer verification is called, and when `viaBearer` is returned as `true`.

## Verify locally

```sh
npm ci
npm run prepare:types
npx tsc --noEmit
npm test
npm run build
BFF_TEST_DIST=1 npm test
```

`BFF_TEST_DIST=1 npm test` packs the built module and installs it in `test/fixture/node_modules`, so the tests load it the way an app does after `npm install`. Nitro does not apply auto-imports to dependencies, so import everything that files in `src/runtime/` use, such as `defineNitroPlugin` from `nitropack/runtime`.

GitHub Actions runs the same steps on Node.js 22.19 and 24 for every pull request and every push to `main`, and also type-checks and generates the website in `site/`.

The integration tests start a local HTTP server. If you change how failed authentication keeps the handler from running, how public routes work, or how same-origin requests are handled, add or update a test that checks the real HTTP response. If you extend the supported range of Nuxt, Nitro, h3 or ofetch, list the version combinations you tested with your change.

## Reporting a problem

Include the versions of Node.js and each dependency, the relevant `bffGuard` options, and the status you expected and the status you got. Use dummy Cookies and tokens to reproduce the problem; never include real credentials or user data.
