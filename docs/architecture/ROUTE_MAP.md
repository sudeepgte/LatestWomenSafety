# Routes

Public discovery uses `/doctors`, `/lawyers`, `/fitness`, `/user/salons`, `/user/stylists`, `/centres/allcentres`, `/women-events`, `/entrepreneur`, and `/investor`.

Member records use `/dashboard`, `/doctors/myAppointments`, `/lawyers/consultations`, `/fitness/my-bookings`, `/user/bookings`, `/centres/my-enrollments`, `/women-events/my-registrations`, `/messages`, `/notifications`, `/payments`, `/reviews`, `/profile`, and `/settings`.

Partner tools use the role home at `/partner` and the module dashboards linked there.

Admin tools use `/admin/login` and `/admin/dashboard`. Legacy `/admin/loginAdmin` and `/admin/adminDashboard` redirect.

Compatibility redirects:

- `/lawyers/register|login|dashboard|profile-completion` to `/lawyer/...`
- `/lawyer` to `/lawyers`
- organizer edit-profile to profile-completion
- host dashboard to organizer dashboard
- `/centres/allacceptedcentres` to `/centres/allcentres`
- `/fitness/bookings` to `/fitness/my-bookings`
- `/doctors/book` to `/doctors`
- `/index.html` to `/`

`/entrepreneur/chat` and `/investor/chat` redirect to `/messages`.
