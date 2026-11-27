# Database schema

The source of truth is `prisma/schema.prisma`. Migrations live in `prisma/migrations`.

Shared tables include `User`, `Session`, `OtpCode`, `VerificationRequest`, `VerificationDocument`, `Notification`, `Conversation`, `Message`, `Review`, `AuditLog`, `PaymentOrder`, `Booking`, and `Job`.

Module tables keep their own lifecycle: doctor and lawyer profiles, fitness classes and packages, salons and stylists, martial centres and enrollments, events and tickets, proposals, investor interests, meetings, and investment records.

`PaymentOrder.providerPaymentId` stores the Razorpay payment id used for refunds. It is separate from `providerOrderId`.

Money columns are integers in paise. Verification status is per user and module. Demo rows are marked `isDemo`.

Do not run `prisma migrate reset` against a shared or production database. Local PGlite data is under `.data/pglite`.
