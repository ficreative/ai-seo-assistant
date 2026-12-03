# AI SEO Assistant

AI SEO Assistant is an embedded Shopify app for generating, reviewing and publishing SEO metadata at catalog scale.

## Features

- Catalog-wide SEO Audit with prioritized title, description, duplicate-content, and image ALT findings
- Actionable dashboard with catalog health, recommended next steps, and recent generation activity
- Start bulk product SEO and missing-ALT jobs directly from selected SEO Audit findings
- Image-aware ALT text generation through the OpenAI Responses API
- One-click rollback to the SEO/ALT values captured before the latest publish
- Model, prompt-version, token, and vision-input telemetry for every generation job

Production rollout and known dependency compatibility notes are documented in `docs/CLOUD_RUN.md` and `docs/SECURITY_NOTES.md`.

- Product meta title and description generation
- Product image ALT text generation
- Blog article SEO metadata generation
- Draft, review, bulk publish, retry and cancellation workflows
- Per-store brand voice and content rules
- Free and Pro plan gating
- PostgreSQL job history and BullMQ/Redis background processing
- Shopify privacy webhooks and optional Sentry monitoring

## Local development

Requirements: Node.js 22, PostgreSQL and Redis.

```sh
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate:deploy
npm run check:redis
npm run dev
```

`npm run dev` uses `DEV_REDIS_URL` (default: `redis://127.0.0.1:6379`) for both the web process and worker. This keeps local development independent from production Redis credentials. It generates the Prisma client but never changes the configured database schema automatically; migrations remain an explicit command.

If Redis is installed locally, verify it first with `npm run check:redis`. Use a real provider URL only in the production `REDIS_URL` secret—never leave placeholder credentials such as `...` in that value.

Use `npm run dev:shopify` when Shopify CLI authentication and tunnelling are required.

## Quality checks

Run all checks before opening a pull request:

```sh
npm run check
```

This runs ESLint, React Router type generation, TypeScript validation, unit tests and a production build.

## Production

The application uses one image with two separate Cloud Run roles:

- HTTP service: `npm run start:cloudrun:web`
- Worker pool: `npm run start:cloudrun:worker`

Read [Cloud Run deployment](docs/CLOUD_RUN.md) and [database migrations](docs/DATABASE_MIGRATIONS.md) before the next production rollout. Existing production databases require the documented one-time migration baseline step.

Never commit `.env`, local databases, generated builds or `node_modules`.
