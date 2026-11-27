# Implementation progress

Historical platform note from 26 November 2026. The Women Doctors module later gained a headed Playwright suite and a local production build. Current doctor status is in `docs/modules/doctors/RELEASE_SIGNOFF.md`. This file is not a production approval.

Status below reflects the code in this workspace on 26 November 2026. Tests listed as passed were executed in that session.

## Done

- Eight module discovery pages read approved records from the database.
- Member registration, OTP, login, password reset, and session cookie.
- Partner registration and login for each module role, plus profile forms and dashboards.
- Admin verification, event review, proposal review, user status, settings audit, and booking export API.
- Sandbox checkout. Payment success is accepted only after the server checks the HMAC.
- Notifications, conversations, reviews after completed doctor appointments, and QR check-in token issue/redeem APIs.
- Demo seed. Unit tests in `tests/unit/domain.test.ts` passed: 6 tests.
- Initial SQL migration and the payment-reference migration are applied to the local database.

## Not done

- Razorpay Checkout.js is not loaded in the browser. Webhook verification exists for when keys are configured.
- Redis, BullMQ, SMTP, and S3 are optional and were not exercised.
- Socket.IO client is not mounted in the browser. The bell polls HTTP.
- Playwright and integration tests are not written.
- OpenAPI JSON is not generated.
- Framer Motion and Recharts are installed and not used in the interface.
- No load test has been run. No production deployment has been made.
- `npm run build` succeeded after the duplicate `/partner` route was merged.

## Local database note

Prisma Client connects to PGlite. `prisma migrate dev` does not, because the schema engine reports `prepared statement "s0" already exists`. Use `npm run db:apply` locally. Use `prisma migrate deploy` against real PostgreSQL.
