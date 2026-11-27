# Women Doctors verification flow

Registration creates a doctor user. It does not approve the doctor and does not create a public listing.

1. The doctor saves the professional profile. That creates or keeps a draft verification request.
2. The doctor uploads a PDF, PNG, JPEG, or WebP file into private storage and attaches it to the request.
3. Submit moves a complete application to pending review and notifies the existing admin notification path.
4. An administrator opens `/admin/doctor-application/[userId]`, previews the private file through the authorized file route, and approves, rejects, or requests changes.
5. The decision records the reviewer, note, and history row through the existing verification service.
6. Only an approved request on an active account is returned by the public doctor list.
7. Availability, appointment status changes, and prescriptions stay closed until approval.

Pending, changes requested, rejected, and suspended states use the existing verification labels. There is no separate re-verification status in the database. A doctor cannot set their own verification status.
