# Database retention audit

No migration was added and no rows were deleted.

Existing cascades that still matter:

- `DoctorProfile.user` uses `onDelete: Cascade`, so deleting a user removes the profile.
- `Prescription.booking` uses `onDelete: Cascade`, so deleting a booking removes its note.
- `Message.conversation` uses `onDelete: Cascade`.
- `PaymentOrder.user` does not declare `onDelete: Cascade` in the schema excerpt reviewed.

A retention-safe deletion policy for clinical notes, payments, and audit logs is not implemented. Ordinary user deletion can still remove a doctor profile and, through booking deletion, a prescription. That was not changed because a correct retention design needs an explicit policy and a reviewed migration.

Booking concurrency still depends on the existing scheduling transaction. It was not retested here.
