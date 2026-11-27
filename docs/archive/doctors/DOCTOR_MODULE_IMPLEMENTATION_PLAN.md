# Women Doctors implementation plan

The module is built on the existing Fight D Fear Next.js application. It does not add a second database, authentication system, payment provider, or notification service.

## What this pass changed

- Public marketplace at `/doctors` with working specialization, city, mode, fee, experience, and sort filters.
- Doctor profile at the existing `/doctors/view/[id]`, with server-priced booking slots.
- Member appointments at `/doctors/myAppointments`, plus the alias `/member/appointments/doctors`.
- Doctor login now returns to verification status, which sends an approved active doctor to the dashboard.
- Multi-step profile form that still saves the existing doctor profile contract, then submits verification.
- Doctor workspace for appointments, calendar, availability, patients, consultations, prescriptions, messages, earnings, transactions, and reviews.
- Admin doctor overview, status queues, application review, appointments, commissions, and reviews inside the existing admin panel.
- Approved-doctor gate on availability, appointment status changes, and new prescriptions.
- Existing prescriptions are no longer overwritten.
- Idempotent demo doctor seed records were added and `npm run db:seed` completed on the local development database.

## Still outside this module

- No video provider is configured. Online visits use the existing private message thread.
- Prescription notes are not legally signed PDFs.
- Bank payout collection is not shown because payout execution is not configured.
- Languages, separate qualification rows, clinic photos, and a re-verification enum were not added. Those would need a reviewed migration.
- Playwright did not execute the full 38-step scenario in this pass.
