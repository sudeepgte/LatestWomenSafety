> Historical gap list. The Playwright suite, mobile screenshots, and production build were completed after this file. Current gaps are in `docs/modules/doctors/IMPLEMENTATION.md`.

# Gap analysis

These items remain open after this pass.

- No profile photograph field, so cards use initials.
- Languages, consultation buffer, and date-specific blocked days are not in the database. They were not invented in the UI.
- Partial onboarding drafts are not persisted. Save still requires the full profile schema.
- Video consultations have no provider, room, or time-gated join URL.
- Razorpay is used only when `RAZORPAY_KEY_ID` starts with `rzp_` and the secret is present. Otherwise checkout is sandbox.
- Production CSP still allows `'unsafe-inline'` for scripts. Development still adds `'unsafe-eval'`. A nonce migration was not attempted.
- Account deletion still follows existing Prisma cascades. This pass did not add a retention migration.
- The full Playwright doctor suite was not re-run. Selectors were updated for the new availability form, two-step booking, and sandbox button, but that file was not executed.
- Mobile screenshots and a production `next build` were not completed.
- The earlier QA reports named demo passwords. Those password strings were removed from Markdown files in this session.
