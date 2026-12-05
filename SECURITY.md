# Security Policy

## Supported versions

Nuxt BFF Guard is in its 0.x series. Security fixes are released for the latest minor version only.

| Version | Supported |
| --- | --- |
| 0.x (latest minor) | Yes |
| Older versions | No. Upgrade to the latest version. |

## Reporting a vulnerability

Do not report security vulnerabilities in public issues, pull requests, or discussions.

Report them with GitHub's private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. If you cannot use it, email <security@kurashina.jp>.

Include as much of the following as you can:

- the versions of the module, Nuxt, Nitro, h3 and Node.js;
- the relevant `bffGuard` options and how the route is defined;
- the request that got through, and the status you expected;
- steps or code to reproduce it, with dummy Cookies and tokens only;
- a suggested fix, if you have one.

## What to expect

Nuxt BFF Guard is maintained by one person, so response times are best effort.

- We aim to acknowledge a report within 7 days.
- We will tell you whether we accept it as a vulnerability and keep you informed while we work on a fix.
- When a fix is ready, we release it to npm and publish a GitHub security advisory. We credit you in the advisory unless you prefer not to be named.

Please give us reasonable time to release a fix before disclosing the issue publicly.

## Scope

In scope:

- a request that reaches a handler wrapped in `defineBffHandler` when the guard should have refused it: without a user that `verifyUser` accepted on a `user` route, from another site on a `visitor` route, or as a cross-origin write that the same-origin check should have stopped;
- a route file under `routePatterns` that passes the build-time check without declaring the guard;
- guard responses or development logs that reveal credentials or error details;
- the GitHub Actions workflows in this repository and the website at <https://nuxt-bff-guard.kurashina.jp>.

Out of scope, because the documentation states that the guard does not prevent them:

- a signed-in user calling the BFF directly with their own Cookie or token;
- a script that copies the `Sec-Fetch-Site` header to call a `visitor` route;
- routes outside `routePatterns`, and handlers registered with `nitro.handlers` or `addServerHandler` that are not wrapped;
- responses served by a cache or proxy before the handler runs;
- flaws in your own `verifyUser` function or in your auth provider.
