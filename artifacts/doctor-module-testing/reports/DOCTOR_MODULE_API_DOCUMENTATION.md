# Women Doctors API documentation

Existing contracts were kept. Amounts and slots are calculated on the server.

## Public

- `GET /api/doctors` supports `q`, `specialization`, `city`, `mode` (`ONLINE` or `IN_PERSON`), `feeMax` in paise, `experienceMin`, `sort` (`name`, `rating`, `experience`, `fee-asc`, `fee-desc`), and `page`.
- `GET /api/doctors/:userId`
- `GET /api/doctors/:userId/slots`

## Member

- `POST /api/doctors/:userId/appointments` with `startsAt`, `mode`, and an idempotency key.
- `GET /api/doctors/appointments/me`
- `POST /api/bookings/:id/cancel`
- `POST /api/reviews` after a completed appointment.
- `GET /api/doctors/prescriptions/:bookingId` for the member or the doctor on that booking.

## Doctor

- `POST` or `PUT /api/doctors/provider/profile`
- `POST /api/uploads` with `purpose=verification`
- `POST /api/doctors/provider/submit`
- `GET /api/doctors/provider/appointments`
- `GET /api/doctors/provider/summary`
- `POST /api/doctors/provider/appointments/:id` with a legal next status. Availability, this status change, and prescription creation require an approved doctor verification.
- `POST /api/doctors/provider/availability`
- `POST /api/doctors/provider/prescriptions` creates one note. A second write returns 409.

## Admin

Verification decisions stay on the existing review endpoints used by `ReviewButtons`. Doctor lists are server-rendered in the admin panel rather than a second API family.

Payment confirmation stays on the existing order, sandbox HMAC, and webhook verification flow. The browser cannot mark an order paid by sending an amount.
