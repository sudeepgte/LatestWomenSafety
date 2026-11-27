# Test report

Historical platform check from before the Women Doctors headed suite. Current doctor results are in `docs/modules/doctors/TESTING.md`. This file is not a production approval.



Executed in this session:

- `npx vitest run` — 1 file, 6 tests, passed. Coverage is money, slots, capacity, booking transitions, role assignment, and HMAC.
- `npx tsc --noEmit` — passed after the partner pages and payment-reference change.
- `npx next lint` — passed with no warnings after the module-variable rename.
- `npm run build` — passed. The production route table includes the eight modules, partner dashboards, member pages, and admin.

Browser check against the local dev server:

- Home page rendered live counts of 1 for each seeded module.
- Doctors list showed Dr. Demo Meera Rao with the seeded fees.
- Member login API set a session. `/dashboard` showed Demo Member Ananya.
- Booking the 27 Nov 2026 9:00 am online slot created a pending payment. Sandbox confirmation marked it paid. `/doctors/myAppointments` then showed that appointment as CONFIRMED.

The automated browser did not run the client submit handler on the login form, so that check used the login API from the page. The sandbox button was visible. Its click handler also did not call the API in that browser session; confirmation was completed through `/api/payments/sandbox/confirm`, which is the same request the button sends.

Not executed:

- Integration tests against concurrent bookings, ticket oversell, webhook replay, and IDOR.
- Playwright browser tests.
- `npm run build` had not been completed at the time this file was first written. Check `IMPLEMENTATION_PROGRESS.md` after the next build.

Do not treat this file as evidence of production readiness.
