# Women Doctors security

This is an application-control note. It is not an OWASP certification, a healthcare-compliance claim, or proof of encryption at rest or end-to-end encryption.

## Authorization and privacy

- Public search returns a doctor only when the account is active and doctor verification is approved.
- Dashboard pages require a doctor session. Member appointment and prescription pages require the relevant session.
- Availability edits, appointment transitions, and prescription creation return 403 until verification is approved.
- A doctor can change only their own appointments, and only through a legal transition.
- A prescription can be read only by its doctor or its member. A second note for the same booking returns 409.
- Verification files stay in `storage/private`. The admin download uses the existing owner-or-admin file check.
- Admin appointment oversight does not select prescription content.
- Patient lists are built from this doctor's bookings, not from the member table.
- Fees and slot availability are not taken from the browser as the source of truth.
- Registration cannot assign an admin role.
- A doctor session requesting `/admin/pending-doctors` receives a redirect, not the review table.

## Rate limiting

`src/server/security/rate-limit-policy.ts` allows a bypass only when all of these are true:

- `APP_ENV` or `NODE_ENV` is not `production`.
- `RATE_LIMIT_TEST_BYPASS` is the string `true`.
- The email parsed from the rate-limit key is an exact entry in `RATE_LIMIT_BYPASS_EMAILS`.

Wildcards are ignored. An address that merely contains `test@` is not bypassed. IP addresses are not bypassed. Unit tests cover the allowlist, a non-listed email, a lookalike address, and production. Production must not set the bypass flag.

## Content Security Policy

Observed on the production server for `GET /doctors`:

- `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com`
- No `'unsafe-eval'` in production. Development still adds `'unsafe-eval'`.
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

`'unsafe-inline'` remains in the production script policy. It was not widened, and a nonce migration was not done. The production login form still hydrated during the smoke test.

## Limits

- Online care is a message thread, not an authenticated video room.
- Prescription text is not a legally signed prescription.
- An administrator can open credential files. That is a review action, not public access.
- No cross-account penetration suite was run beyond the unit tests, the headed authorization redirects, and the checks above.
- Sandbox payment confirmation requires a server-checked HMAC. That is not live payment certification.

An earlier security report marked OWASP Top 10 as fully passed. That claim is not repeated here.
