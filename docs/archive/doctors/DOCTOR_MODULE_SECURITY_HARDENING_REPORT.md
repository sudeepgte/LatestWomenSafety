# Security hardening report

## Rate limit

`src/server/security/rate-limit-policy.ts` allows a bypass only when all of these are true:

- `APP_ENV` or `NODE_ENV` is not `production`.
- `RATE_LIMIT_TEST_BYPASS` is the string `true`.
- The email parsed from the rate-limit key is an exact entry in `RATE_LIMIT_BYPASS_EMAILS`.

Wildcards are ignored. An address that merely ends in `test@` is not bypassed. IP addresses are not bypassed. Unit tests cover the allowlist, a non-listed email, a lookalike address, and production.

Local `.env` sets the flag and lists the seeded demo emails so local login tests can still run. Production must not set the flag.

## Other checks

- A doctor session requesting `/admin/pending-doctors` received a Next.js redirect payload, not the review table.
- Prescription reads still go through `readPrescription`, which requires the member or the doctor on that note.
- Production CSP was not loosened. `next.config.ts` still adds `'unsafe-eval'` only when `NODE_ENV` is not production, and still uses `'unsafe-inline'` in production. That inline allowance is a remaining gap, not a change made here.
- No claim is made of encryption at rest, end-to-end encryption, or regulatory compliance.
