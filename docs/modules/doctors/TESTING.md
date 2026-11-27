# Women Doctors testing

Latest results are from 27 November 2026 against Next.js 15.5.29. Playwright 1.55.0 used installed Google Chrome because the bundled Chromium folder has no `chrome.exe`. Node in that shell was v26.13.1. These figures replace older reports that name Playwright 1.58.2, Node 22.12.0, or Prisma 6.5.0.

## Latest verified results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed |
| `npx next lint` | Passed. No warnings or errors |
| `npx vitest run` | 8 passed in `tests/unit/domain.test.ts` |
| `npm run test:integration` | Not run. `vitest.integration.config.ts` is absent |
| Headed `tests/e2e/doctors/doctors-full-suite.spec.ts` | 6 passed in 13.5s |
| `npm run build` | Passed. Exit code 0 |
| Production smoke on `next start` | `/doctors` returned 200. Login hydrated. No page errors. No horizontal overflow at 390×844 |

The headed suite covered homepage and partner navigation, doctor registration, OTP, onboarding, admin approval of that applicant, dashboard and weekly availability, member registration, marketplace booking, sandbox payment, member appointments, 375px and 768px viewports, and unauthenticated redirects for `/admin/dashboard` and `/doctors/dashboard`.

Two headed runs failed before that green run:

- OTP did not render because a long-running dev server was missing the verify-otp client chunk. Restarting that server and clearing `.next` restored it.
- The checkout assertion matched both the heading and a loading button that contained the word checkout. The button label and the test selector were corrected.

Concurrent booking, refund automation, and a production-CSP Playwright case were not added. Production response headers were checked separately. See [SECURITY.md](SECURITY.md).

## Earlier defect register

The first QA pass recorded 10 defects, all later marked closed. The register is preserved in `docs/archive/doctors/DOCTOR_MODULE_BUG_REPORT.md`.

| ID | Priority | Title |
| --- | --- | --- |
| DOC-001 | P0 | Dev CSP `unsafe-eval` blocked client execution. Dev CSP still includes `unsafe-eval`. Production does not |
| DOC-002 | P1 | Onboarding Next submitted the form early |
| DOC-003 | P3 | Partner page treated any profile row as complete |
| DOC-004 | P3 | Slot list capped at 12 |
| DOC-005 | P3 | Checkout missing the booking summary |
| DOC-006 | P2 | Confirmed visit did not open a conversation |
| DOC-007 | P3 | `/member/appointments` 404 |
| DOC-008 | P3 | Message composer null handling |
| DOC-009 | P2 | E2E logins hit rate-limit 429s |
| DOC-010 | P2 | Production build failed on a cached not-found page |

## Historical runs, not the current verdict

An earlier report says 15 of 15 business scenarios and 6 of 6 Playwright tests passed and recommends production. Another says 6 of 6 unit tests. The later unit file has 8 tests. Those reports also name tool versions that were not installed during the final run. They remain in `docs/archive/doctors/` and in `artifacts/doctor-module-testing/reports/`. Do not treat their production recommendation as current.

The live testing log, regression report, responsive report, and first test report are in the same archive.
