# Database migrations

The first checked-in migration is a baseline of the schema that already exists in production.

## Existing production database (run once)

Do not run the baseline SQL against the existing database. Mark it as already applied, verify the status, and then deploy later migrations:

```sh
npx prisma migrate resolve --applied 20260802193000_baseline
npx prisma migrate status
npx prisma migrate deploy
```

Take a production PostgreSQL backup (currently Neon) before the one-time baseline operation.

## New database

For an empty database, apply all migrations normally:

```sh
npm run db:migrate:deploy
```

Create every future schema change with a new migration and commit both `schema.prisma` and the generated migration directory.
