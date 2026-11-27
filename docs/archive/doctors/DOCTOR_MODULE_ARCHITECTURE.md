# Women Doctors architecture

Women Doctors uses the existing App Router, Prisma client, session cookie, payment orders, commissions, reviews, notifications, and private file storage.

## Portals

- Members book from the public profile. The booking service prices the visit from the saved doctor profile and reserves the slot in a transaction.
- Doctors complete one profile, upload a private verification file, and submit one verification request. Approval is an administrator action.
- Administrators use `/admin/[[...slug]]`. Doctor tools are additional views in that panel, not a second admin application.

## Service boundary

`src/server/services/doctor-service.ts` lists only approved, active doctors. Booking, slots, profile save, availability, prescriptions, and practice totals go through that service or the shared booking and payment services.

`GET /api/doctors/provider/summary` returns the same practice totals the dashboard renders.

## What is intentionally shared

Users, sessions, verification requests, bookings, slot holds, payment orders, commissions, reviews, notifications, conversations, and private uploads stay on their existing tables.

## Clinical boundary

A prescription row is a text note tied to one booking. Only that doctor and that member can read it. Administrators can review credentials and operational appointment records. The admin appointment list does not load prescription text.
