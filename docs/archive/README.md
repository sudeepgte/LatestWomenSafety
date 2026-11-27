# Archive

These files are the original reports moved out of the project root on 27 November 2026. They are kept so unique evidence is not lost. They are not the current specification.

## How to read them

- Latest doctor results are in `docs/modules/doctors/`.
- `docs/archive/doctors/` holds every original `DOCTOR_MODULE_*.md` from the project root.
- Identical copies of the earlier doctor QA set also remain in `artifacts/doctor-module-testing/reports/`. Those artifact copies were not deleted.
- Screenshots remain in `artifacts/doctor-module-redesign/`.

## Superseded claims

Do not use these statements as the current verdict:

- `DOCTOR_MODULE_FINAL_SIGNOFF.md` and `DOCTOR_MODULE_E2E_TEST_REPORT.md` say the module is approved for production. The later headed run, production smoke test, and release verdict do not approve live production, live payments, or clinical video.
- `DOCTOR_MODULE_API_VALIDATION.md` lists paths such as `/api/doctors/onboarding` and `/api/appointments/book`. The implemented contracts are in `docs/modules/doctors/API.md`.
- `DOCTOR_MODULE_DATABASE_VALIDATION.md` names PostgreSQL 16 on port 5432 and Prisma 6.5.0. The workspace used for the latest signoff was embedded PGlite on port 5433 and Prisma 6.19.3.
- `DOCTOR_MODULE_GAP_ANALYSIS.md` says the Playwright suite, mobile screenshots, and production build were not completed. Those were completed later. See `docs/modules/doctors/TESTING.md`.
- Platform `IMPLEMENTATION_PROGRESS.md` and `TEST_REPORT.md` predate the doctor Playwright suite.

No plaintext passwords were present in these reports at the time of the move. Account passwords are marked `[redacted]`.
