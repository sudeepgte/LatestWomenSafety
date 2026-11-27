# Architecture

Fight D Fear is a Next.js 15 App Router application. Server Components call service modules directly. Browsers call the same services through `src/app/api/[[...path]]/route.ts`, which dispatches to `src/server/api/dispatch.ts`.

## Layers

- `src/app` — route groups for marketing, auth, member, partner, and admin. Groups do not change the URL.
- `src/server/services` — booking, payment, verification, notifications, chat, and one service per module.
- `src/server/auth` — session cookie `fdf_session`, bcrypt passwords, OTP, and page guards.
- `prisma/schema.prisma` — one PostgreSQL schema. Users are shared. Module records and verification requests are separate.

## Local database

Development on this machine uses PGlite because Docker is not installed, the system PostgreSQL 18 password is unknown, and embedded Postgres refuses to run under an Administrator account. The app connection string sets `pgbouncer=true` so Prisma does not reuse named prepared statements. Production should use PostgreSQL 16 from `docker-compose.yml`.

## Shared rules

- Public listings require an approved verification request and an active user.
- Approving a partner does not approve another module, and it does not publish an event or a proposal.
- Bookings, enrollments, class seats, and event tickets are reserved with database transactions.
- Money is stored in integer paise.
- Private files live under `storage/private`, outside `public/`.

## Realtime and jobs

Notifications are stored immediately. Email is queued. If `REDIS_URL` is empty, `workers/worker.ts` polls the `Job` table. `workers/realtime.ts` is a separate Socket.IO process. The notification bell also polls `/api/notifications`.
