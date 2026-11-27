# Deployment

Local development is documented in `../../README.md`.

## Staging or production with Docker

1. Set real secrets in the environment. Do not commit `.env`.
2. `docker compose up -d postgres redis`
3. `npx prisma migrate deploy` against that database.
4. Build the app image and start it. The compose file includes an app service with placeholder secrets that must be replaced.
5. Put `deploy/nginx.conf` in front of port 3000 when TLS terminates at the proxy.
6. Run `workers/worker.ts` and `workers/realtime.ts` as separate processes.

## Rollback

Keep the previous image. If a migration is backward compatible, roll the app image back. Do not drop columns or reset the database as a rollback. Restore from a PostgreSQL backup if data must be recovered.

## Health

`GET /api/health` checks the process. `GET /api/ready` runs `SELECT 1`.

This repository has not been deployed.
