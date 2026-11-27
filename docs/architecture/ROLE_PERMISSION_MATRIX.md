# Roles

Public registration accepts MEMBER, DOCTOR, LAWYER, FITNESS_TRAINER, SALON_OWNER, MARTIAL_ARTS_CENTRE, EVENT_HOST, ENTREPRENEUR, and INVESTOR. It rejects ADMIN and SUPER_ADMIN.

| Role | Can access |
| --- | --- |
| MEMBER | Own bookings, enrollments, registrations, messages, payments, reviews |
| Partner role | Own profile, own module records, own conversations |
| ADMIN, SUPER_ADMIN | Review queues, user status, settings, export, refunds |
| STYLIST | Stored on a salon. No separate login is implemented. |

Every protected service checks the session on the server. A page redirect is not the only control. Suspended users have no session. A partner approved in one module is not approved in another.

Administrators do not receive prescription bodies. Verification files require the owner or an administrator.
