# Test coverage report

Results from the resume session on 27 Nov 2026. The app under test was Next.js 15.5.29 on http://localhost:3000. Playwright 1.55.0 used the installed Google Chrome channel because the bundled Chromium folder does not contain `chrome.exe`.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed. No errors. |
| `npx next lint` | Passed. No warnings or errors. |
| `npx vitest run` | 1 file, 8 tests passed (`tests/unit/domain.test.ts`). |
| `npm run test:integration` | Not run. `vitest.integration.config.ts` is not in the repository. |
| `npx playwright test tests/e2e/doctors/doctors-full-suite.spec.ts --headed` | 6 passed in 13.5s. |
| `npm run build` | Passed. Production compile, lint, and type check completed. Exit code 0. |

The headed suite covered homepage and partner navigation, doctor registration, OTP, onboarding, admin approval of that applicant, dashboard and weekly availability, member registration, marketplace booking, sandbox payment, member appointments, 375px and 768px viewports, and unauthenticated redirects for `/admin/dashboard` and `/doctors/dashboard`.

Two earlier headed runs failed and were fixed before the green run:

- OTP never appeared because the long-running dev server was serving a missing `verify-otp` chunk. Restarting that single server and clearing `.next` restored the chunk (HTTP 200).
- Checkout asserted `text=Checkout` while the unpaid button still read “Live checkout is not available here”, which also contains “checkout”. The button now says “Loading payment…” until the order loads, and the test targets the heading and the enabled sandbox button.

Concurrent booking, refund, and production-CSP cases were not added as extra Playwright tests. Production CSP was checked with a separate browser smoke after the build.
