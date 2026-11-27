# Production readiness

The application is not production-ready. A later Women Doctors headed suite and local production smoke test did not change this platform verdict. See `docs/modules/doctors/RELEASE_SIGNOFF.md`.

Blocking items:

- No platform-wide integration suite has been run. The doctor Playwright file covers that module only.
- `npm run build` succeeded locally. That is not a deployment.
- Razorpay browser checkout, SMTP, S3, and Redis have not been exercised.
- Local development uses PGlite, which is not the production database.
- Live investment is correctly disabled, and that product decision is still open.
- No backup restore drill, load test, or penetration test has been done.
- Content security policy allows inline scripts.
- Historical Flutter response shapes may not match this API envelope.

The app can be used locally with the demo seed and sandbox payments.
