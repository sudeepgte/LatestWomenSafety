# Implementation plan

The workspace was empty. The two reference PDFs describe a Java/Spring and Flutter product that is not in this folder. The plan is a new Next.js application that follows those journeys and URL families.

## Phases

0. Audit the empty repository and both PDFs. Completed.
1. Foundation: Next.js, Tailwind, Prisma schema, env, local database. Completed for local PGlite. Docker Compose is prepared and has not been executed here.
2. Authentication, sessions, OTP, password reset, RBAC. Implemented.
3. Public site and member dashboard. Implemented with live database counts.
4. Verification requests, private uploads, admin decisions. Implemented.
5. Doctors and lawyers. Discovery, booking, partner profile, and dashboards implemented.
6. Fitness, Glow Space, and martial arts. Discovery plus partner management forms implemented.
7. Events. Public registration, host profile, draft/submit, and admin review implemented.
8. Entrepreneurs and investors. Profiles, proposals, marketplace, interest, questions, meetings, and sandbox pledges implemented.
9. Shared payments, notifications, chat, and QR check-in. Sandbox payments and stored notifications implemented. Razorpay Checkout.js is not mounted.
10. Admin queues for verification, events, proposals, users, transactions, and audit. Implemented as one routed admin screen.
11. Legacy aliases redirect. Destructive GET package deletion returns 405.
12. Unit tests pass. Lint and typecheck are part of the workflow. Integration and Playwright suites are not written yet. The app is not claimed production-ready.

## Assumptions

- STYLIST is salon staff data, not a separate login role in the UI.
- SUPER_ADMIN can be seeded and cannot be self-assigned from public registration.
- Out-of-scope products from the audit stay absent. SOS is not implemented and is not described as removed from a legacy system, because that system is not in this repository.
