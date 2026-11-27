# Frontend regression report

`npx tsc --noEmit` passed after the redesign.

`npm run build` passed after the redesign. Unit tests and a signed-in browser walkthrough were not repeated in this pass.

Preserved on purpose:

- Registration, login, OTP, and logout endpoints.
- Session cookie and role checks.
- Partner register and login URLs.
- Verification status values in the database. The interface now shows labels instead of raw enums.
- Dashboard numbers from `platformCounts`, booking counts, and notification counts.

A production build should be run before treating the visual release as complete.
