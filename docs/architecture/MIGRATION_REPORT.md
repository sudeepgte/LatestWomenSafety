# Migration report

Two migrations are in `prisma/migrations`:

1. `20261126123000_init` — full schema generated with `prisma migrate diff`.
2. `20261126133000_payment_reference` — adds `PaymentOrder.providerPaymentId`.

Both are applied to the local PGlite database and recorded in `_prisma_migrations`.

`prisma migrate dev` and `prisma db push` fail against this PGlite server with `prepared statement "s0" already exists`. `npm run db:apply` runs unapplied SQL through node-postgres and records the checksum. Real PostgreSQL should use `npx prisma migrate deploy`.

No tables were dropped. The system PostgreSQL 18 service was not modified. Its password is unknown, and that was left unchanged.
