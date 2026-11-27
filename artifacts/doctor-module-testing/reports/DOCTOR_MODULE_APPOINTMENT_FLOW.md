# Women Doctors appointment flow

Booking uses the shared slot hold and booking state machine.

1. The member must be signed in. The slot list comes from the doctor's saved weekly rules.
2. The server rejects past times, overlaps, and unsupported modes. The fee comes from the doctor profile, in paise.
3. A paid visit is created as `PENDING_PAYMENT` with a payment order. It becomes `CONFIRMED` only after verified payment.
4. A zero-fee visit can be confirmed without a payment order.
5. The member can pay, cancel when the policy allows, message the doctor for an online visit, read a prescription note, and review a completed visit.
6. An approved doctor can move a booking only through the allowed transitions: confirm, start, complete, no-show, or reject, depending on the current status. Rejection asks for a reason.
7. The calendar lists real appointments. It does not drag a confirmed visit to a new time.
8. Passing the appointment time does not mark it complete.

Online `meetingLink` is `/messages?with={doctorUserId}`. It is not a video room.
