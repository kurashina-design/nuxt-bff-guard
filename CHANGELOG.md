# Changelog

All notable changes to Nuxt BFF Guard are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). While the version is 0.x, a minor version may contain breaking changes; they are listed under **Changed** or **Removed**.

## [Unreleased]

## [0.5.0]

### Changed

- **Production builds now require `verifyUser` for audited user routes even when the default is visitor.**
- **An upstream `FetchError` now returns 503, except that `verifyUser` preserves upstream 401 and 403.** Deliberate application errors retain their existing mapping.
- **`nuxt dev` no longer stops when a route fails the coverage check.** It warns at startup and after every server rebuild instead. Production builds still fail.
- `VerifyUser` and `VerifyVisitor` take a second parameter. Functions that accept only `event` still fit, but code that calls a verifier directly, such as a unit test, must now pass `{ access, meta }` to type-check.

### Added

- Audit counts for checked and unchecked file routes, and warnings for explicit patterns that match no files.
- Effective access mode and application-defined `meta` as a second argument to verifiers.
- Verifier exception reporting through the Nitro error hook tagged `bff-guard`.

### Fixed

- Treat access as unknown when spread arguments obscure the options position.

## [0.4.0]

### Added

- Optional `verifyVisitor` hook for visitor-wide bot checks after Fetch Metadata validation.
- A build-time list of public routes that accept configured write methods.
- An English and Japanese guide to adding sign-in to a visitor-default site.

## [0.3.0]

### Added

- A build-time report of public and visitor routes, the count of routes inheriting visitor access, and routes whose access needs manual review.

## [0.2.0]

### Added

- A `requireExplicitAccess` option that can require every checked route to declare a literal `user`, `visitor`, or `public` access mode.
- A non-failing build warning for server-side `$fetch`, `event.$fetch`, and `event.fetch` calls to literal `/api` paths, with file and line locations.

## [0.1.2]

### Added

- The module now declares its Nuxt range through `meta.compatibility`, and CI tests the latest Nuxt 4 every week.

### Changed

- The supported Nuxt range is now `^4.7.0` (Nuxt 4.7 and later, below 5). Version 0.1.1 cannot be installed in apps using Nuxt 4.8 or later because its peer dependency was limited to `4.7.x`.

## [0.1.1]

### Fixed

- The server no longer fails to start with `ReferenceError: defineNitroPlugin is not defined` when the module is installed from npm. 0.1.0 relied on Nitro auto-imports, which Nitro does not apply to files in `node_modules`, so every app using 0.1.0 crashed at startup. Upgrade to 0.1.1.

## [0.1.0]

The first release.

### Added

- `defineBffHandler` from `#bff-guard`, which runs the guard before your handler and sets `Cache-Control: private, no-store`.
- Per-route access with `{ access: 'user' | 'visitor' | 'public' }` and a default for every route with the `access` option.
  - `user`: your `verifyUser` function must accept the request, and Cookie-based writes must come from your own origin. Verified Bearer requests skip the origin check.
  - `visitor`, for sites without user accounts: every request, reads included, must be a `fetch()` from your own pages (`Sec-Fetch-Site: same-origin`).
  - `public`: no user check; writes must come from your own origin.
- `verifyUser` failures map to 403 for a 403, 401 for other 4xx errors, and 503 for anything else, so clients do not sign users out during an auth outage.
- A build-time check that fails when a file-based route under `routePatterns` (default `server/api/**`) does not `export default` a direct call of `defineBffHandler`.
- Production builds and startup fail when `access` is `'user'` and `verifyUser` is not set.

[Unreleased]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/kurashina-design/nuxt-bff-guard/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/kurashina-design/nuxt-bff-guard/releases/tag/v0.1.0
