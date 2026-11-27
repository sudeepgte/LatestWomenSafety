# Women Doctors database schema

No new migration was created for this module. The existing Prisma models remain the source of truth.

## Reused models

- `User`, `Session`, `DoctorProfile`
- `VerificationRequest`, `VerificationDocument`, `VerificationHistory`
- `AvailabilityRule`, `Booking`, `SlotHold`
- `PaymentOrder`, `Commission`, `Refund`
- `Review`, `Prescription`
- `Notification`, `Conversation`, `Message`
- `UploadedFile`, `AuditLog`

## Profile fields in use

`DoctorProfile` stores specialization, qualifications, registration number, experience, clinic name, address, city, biography, in-person fee, online fee, consultation mode, and the demo flag. Fees are integer paise.

## Not added

There is no separate table for languages, qualification rows, experience rows, clinic photographs, consultation buffer, or blocked dates. There is no `REVERIFICATION_REQUIRED` verification status. Adding those needs a reviewed SQL migration applied with the project's non-destructive workflow.

## Demo seed

`prisma/seed.ts` creates additional `isDemo` doctor accounts for approved, pending, rejected, and changes-requested states. It does not overwrite a non-demo user that already owns an email. `npm run db:seed` completed against the local development database.
