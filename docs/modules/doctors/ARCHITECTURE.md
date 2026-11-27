# Women Doctors architecture

Women Doctors uses the existing App Router, Prisma client, session cookie, payment orders, commissions, reviews, notifications, and private file storage. It is not a separate application.

## Portals

- Members book from the public profile. The booking service prices the visit from the saved doctor profile and reserves the slot in a transaction.
- Doctors complete one profile, upload a private verification file, and submit one verification request. Approval is an administrator action.
- Administrators use `/admin/[[...slug]]`. Doctor tools are views in that panel, not a second admin application.

`src/server/services/doctor-service.ts` lists only approved, active doctors. Booking, slots, profile save, availability, prescriptions, and practice totals go through that service or the shared booking and payment services. `GET /api/doctors/provider/summary` returns the same practice totals the dashboard renders.

Users, sessions, verification requests, bookings, slot holds, payment orders, commissions, reviews, notifications, conversations, and private uploads stay on the shared tables. Platform layers are in `docs/architecture/PROJECT_ARCHITECTURE.md`.

A prescription row is a text note tied to one booking. Only that doctor and that member can read it. Administrators can review credentials and operational appointment records. The admin appointment list does not load prescription text.

## Route map

`/doctors/[id]` was not added. A dynamic segment there would collide with `/doctors/register`, `/doctors/login`, and `/doctors/dashboard`.

| Route | Who | Purpose |
| --- | --- | --- |
| `/doctors` | Public | Verified doctor marketplace |
| `/doctors/view/[id]` | Public | Profile and slot booking |
| `/doctors/book` | Public | Redirects to `/doctors` |
| `/doctors/register` | Guest | Doctor account registration |
| `/doctors/login` | Guest | Doctor login. Approved doctors continue to the dashboard |
| `/doctors/profile-completion` | Doctor | Four-step profile wizard and document upload |
| `/doctors/verification-status` | Doctor | Application status. Approved active doctors redirect to the dashboard |
| `/doctors/dashboard` | Doctor | Practice overview |
| `/doctors/dashboard/appointments` | Doctor | Search and appointment actions |
| `/doctors/dashboard/calendar` | Doctor | Month, week, and day views of stored appointments |
| `/doctors/dashboard/availability` | Approved doctor | Weekly availability |
| `/doctors/dashboard/patients` | Doctor | Patients from this doctor's appointments |
| `/doctors/dashboard/consultations` | Doctor | Confirmed and in-progress visits |
| `/doctors/dashboard/prescriptions` | Approved doctor | Create one clinical note per booking |
| `/doctors/dashboard/messages` | Doctor | Link to stored conversations |
| `/doctors/dashboard/earnings` | Doctor | Commission snapshot totals, not a payout |
| `/doctors/dashboard/transactions` | Doctor | That doctor's commission rows |
| `/doctors/dashboard/reviews` | Doctor | Reviews received |
| `/doctors/myAppointments` | Member | Appointment history and actions |
| `/member/appointments/doctors` | Member | Redirects to My Appointments |
| `/doctors/prescriptions/[bookingId]` | Member or doctor | Prescription note for that booking |
| `/payments/checkout` | Member | Shared checkout |
| `/messages` | Member or doctor | Stored conversations |
| `/admin/doctor-overview` | Admin | Doctor counts and commission total |
| `/admin/pending-doctors` | Admin | Pending review queue |
| `/admin/verified-doctors` | Admin | Approved applications |
| `/admin/changes-requested-doctors` | Admin | Changes requested |
| `/admin/rejected-doctors` | Admin | Rejected applications |
| `/admin/suspended-doctors` | Admin | Suspended applications |
| `/admin/doctor-application/[userId]` | Admin | Profile, documents, decision |
| `/admin/doctor-appointments` | Admin | Operational appointment list |
| `/admin/doctor-commissions` | Admin | Doctor commission rows |
| `/admin/doctor-reviews` | Admin | Doctor reviews |

## Verification workflow

Registration creates a doctor user. It does not approve the doctor and does not create a public listing.

1. The doctor saves a complete professional profile. That creates or keeps a draft verification request.
2. The doctor uploads a PDF, PNG, JPEG, or WebP file into private storage and attaches it to the request.
3. Submit moves a complete application with at least one document to pending review. An incomplete profile is rejected before the queue.
4. An administrator opens `/admin/doctor-application/[userId]`, previews the private file through the authorized file route, and approves, rejects, requests changes, or suspends.
5. The decision records the reviewer, note, and history row through the existing verification service.
6. Only an approved request on an active account is returned by the public doctor list.
7. Availability editing, appointment status changes, and prescriptions stay closed until approval.

Pending, changes requested, rejected, and suspended states use the existing verification labels. There is no separate re-verification status in the database. A doctor cannot set their own verification status.

## Appointment workflow

Booking uses the shared slot hold and booking state machine in `docs/architecture/BOOKING_STATE_MACHINE.md`.

1. The member must be signed in. The slot list comes from the doctor's saved weekly rules.
2. The server rejects past times, overlaps, and unsupported modes. The fee comes from the doctor profile, in paise.
3. A paid visit is created as `PENDING_PAYMENT` with a payment order. It becomes `CONFIRMED` only after verified payment.
4. A zero-fee visit can be confirmed without a payment order.
5. The member can pay, cancel when the policy allows, message the doctor for an online visit, read a prescription note, and review a completed visit.
6. An approved doctor can move a booking only through the allowed transitions: confirm, start, complete, no-show, or reject, depending on the current status. Rejection asks for a reason.
7. The calendar lists real appointments. It does not drag a confirmed visit to a new time.
8. Passing the appointment time does not mark it complete.

Online `meetingLink` is `/messages?with={doctorUserId}`. It is not a video room.

## Payment workflow

Doctor appointments use the existing payment order.

- The booking service stores the fee in paise before the browser sees a checkout page.
- Razorpay is selected only when `RAZORPAY_KEY_ID` starts with `rzp_` and the secret is longer than 8 characters. Otherwise the provider is `SANDBOX`.
- Sandbox confirmation requires the HMAC of the order id with `SANDBOX_PAYMENT_SECRET`.
- The checkout button cannot confirm a non-sandbox order. Until the order loads, the button says “Loading payment…”.
- A webhook or sandbox confirmation is idempotent on the provider event id.
- A successful paid order creates one commission row. The rate is the platform `commission_bps` setting at that moment.
- Refunds use the existing refund path and release the slot hold when the booking is refunded.
- Earnings pages read commission rows. They are calculated figures, not bank payouts.

No live Razorpay charge, refund, or payout was executed during the latest signoff.
