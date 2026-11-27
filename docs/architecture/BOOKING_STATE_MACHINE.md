# Booking states

Appointments and consultations use `Booking`: PENDING_PAYMENT, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED, REJECTED, RESCHEDULED, NO_SHOW, REFUNDED.

An unpaid hold expires through the EXPIRE_BOOKING job or the next availability read. Overlap is checked inside a transaction with a Postgres advisory lock. Class seats, enrollments, and event tickets use a conditional count update instead of a one-person slot hold, so more than one person can attend the same class or event.

Cancellation follows the platform setting `cancel_window_hours`. Reschedule marks the old row RESCHEDULED and creates a new confirmed row when the policy allows it. The server ignores a price or slot sent only by the browser.

Event registration does not create a fitness booking or a martial arts enrollment.
