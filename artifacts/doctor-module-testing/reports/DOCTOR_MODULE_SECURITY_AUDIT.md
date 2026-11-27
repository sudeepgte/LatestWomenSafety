# Women Doctors security audit

## Controls in this module

- Public search returns a doctor only when the account is active and the doctor verification is approved.
- Dashboard pages require a doctor session. Member appointment and prescription pages require a member session.
- Availability, appointment transitions, and prescription creation return 403 until verification is approved.
- A doctor can change only their own appointments. The status change still has to be a legal transition.
- A prescription can be read only by its doctor or its member. Creating a second note for the same booking returns 409.
- Verification files stay in `storage/private`. The admin download uses the existing owner-or-admin file check.
- Admin appointment oversight does not select prescription content.
- Patient lists are built from this doctor's bookings, not from the member table.
- Fees and slot availability are not taken from the browser as the source of truth.
- Registration cannot assign an admin role.

## Limits

- Online care is a message thread, not an authenticated video room.
- Prescription text is not a legally signed prescription.
- The admin can open credential files. That is an authorized review action, not public access.
- This pass did not run a cross-account penetration suite beyond the existing unit tests and the server checks above.
- The application is not a claimed healthcare-compliance or emergency service.
