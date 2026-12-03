# Security notes

## React Router RSC advisory (GHSA-qwww-vcr4-c8h2)

Reviewed on 2026-08-02.

`npm audit --omit=dev` reports the React Router RSC-mode CSRF advisory for the current React Router 7 dependency tree. This application does not enable or use React Server Components (RSC), so the affected request path is not active.

The first patched line, React Router 8.3, currently requires React 19.2.7 and Node 22.22.0. The installed Shopify React Router adapter declares compatibility with React Router 7 (`^7.6.2`) and not React Router 8. A forced upgrade would therefore move the production application to an unsupported framework combination.

Follow-up requirements:

1. Keep RSC disabled.
2. Recheck the advisory on every dependency update.
3. Upgrade when Shopify publishes React Router 8 compatibility, then run the full generation, billing, OAuth, webhook, and embedded-app smoke suite.
4. Do not use `npm audit fix --force` for this repository without completing that compatibility migration.

The separate OpenTelemetry advisory previously reported through Sentry was removed by upgrading Sentry to version 10.69 or newer.
