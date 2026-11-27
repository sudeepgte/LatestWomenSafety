# Women Doctors route map

| Route | Who | Purpose |
| --- | --- | --- |
| `/doctors` | Public | Verified doctor marketplace |
| `/doctors/view/[id]` | Public | Profile and slot booking |
| `/doctors/book` | Public | Redirects to `/doctors` |
| `/doctors/register` | Guest | Doctor account registration |
| `/doctors/login` | Guest | Doctor login, then verification status |
| `/doctors/profile-completion` | Doctor | Profile wizard and document upload |
| `/doctors/verification-status` | Doctor | Application status; approved active doctors continue to the dashboard |
| `/doctors/dashboard` | Doctor | Practice overview |
| `/doctors/dashboard/appointments` | Doctor | Appointment actions |
| `/doctors/dashboard/calendar` | Doctor | Appointments grouped by date |
| `/doctors/dashboard/availability` | Approved doctor | Weekly availability |
| `/doctors/dashboard/patients` | Doctor | Patients from this doctor's appointments |
| `/doctors/dashboard/consultations` | Doctor | Confirmed and in-progress visits |
| `/doctors/dashboard/prescriptions` | Approved doctor | Create a prescription note |
| `/doctors/dashboard/messages` | Doctor | Link to stored conversations |
| `/doctors/dashboard/earnings` | Doctor | Commission snapshot totals |
| `/doctors/dashboard/transactions` | Doctor | That doctor's commission rows |
| `/doctors/dashboard/reviews` | Doctor | Reviews received |
| `/doctors/myAppointments` | Member | Appointment history and actions |
| `/member/appointments/doctors` | Member | Redirects to My Appointments |
| `/doctors/prescriptions/[bookingId]` | Member | Own prescription note |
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

`/doctors/[id]` was not added. A dynamic segment there would collide with `/doctors/register`, `/doctors/login`, and `/doctors/dashboard`.
