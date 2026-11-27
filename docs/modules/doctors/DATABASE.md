# Women Doctors database

No doctor-specific migration was added for the premium UI or the final remediation. `prisma/schema.prisma` remains the source of truth. Platform schema notes are in `docs/architecture/DATABASE_SCHEMA.md` and `docs/architecture/MIGRATION_REPORT.md`.

The latest signoff used embedded PGlite on `127.0.0.1:5433` and Prisma 6.19.3. An earlier validation report names PostgreSQL 16 on port 5432 and Prisma 6.5.0. That report is archived and is not the current environment.

## Models in use

- `User`, `Session`, `DoctorProfile`
- `VerificationRequest`, `VerificationDocument`, `VerificationHistory`
- `AvailabilityRule`, `Booking`, `SlotHold`
- `PaymentOrder`, `Commission`, `Refund`
- `Review`, `Prescription`
- `Notification`, `Conversation`, `Message`
- `UploadedFile`, `AuditLog`

`DoctorProfile` stores specialization, qualifications, registration number, experience, clinic name, address, city, biography, in-person fee, online fee, consultation mode, and the demo flag. Fees are integer paise.

Availability is `AvailabilityRule`: day of week, start minute, end minute, and slot length. Gaps between intervals on the same day are unpaid breaks. There is no holiday or blocked-date table.

## Relationships

- One user has at most one doctor profile.
- One doctor profile has many availability rules.
- A booking belongs to a member user and a provider user.
- A payment order may belong to a booking. A paid order has at most one commission snapshot.
- A prescription belongs to one booking.
- A verification request belongs to one user and one module, with documents and history rows.

## Not in the schema

There is no table for languages, qualification rows, experience rows, clinic photographs, consultation buffer, or blocked dates. There is no `REVERIFICATION_REQUIRED` verification status. Adding those needs a reviewed, non-destructive migration.

## Migrations and seed

The platform's initial SQL migration and the payment-reference migration were already applied. This module did not add another migration and did not reset or delete rows.

`prisma/seed.ts` can create `isDemo` doctor accounts for approved, pending, rejected, and changes-requested states. It does not overwrite a non-demo user that already owns an email.

## Retention

No retention migration was added.

- `DoctorProfile.user` uses `onDelete: Cascade`, so deleting a user removes the profile.
- `Prescription.booking` uses `onDelete: Cascade`, so deleting a booking removes its note.
- `Message.conversation` uses `onDelete: Cascade`.
- `PaymentOrder.user` does not declare `onDelete: Cascade` in the schema that was reviewed.

Ordinary user deletion can still remove a doctor profile and, through booking deletion, a prescription. A retention-safe policy was not implemented because it needs an explicit policy and a reviewed migration.

Booking concurrency still depends on the existing scheduling transaction. The latest Playwright suite did not add a concurrent double-book case.
