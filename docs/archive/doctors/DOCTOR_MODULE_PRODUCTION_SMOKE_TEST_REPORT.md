# Production smoke test report

`npm run build` completed with exit code 0 on Next.js 15.5.29. The production server was then started with `npm run start` on port 3000.

`GET /doctors` returned 200. Response headers included:

- `Content-Security-Policy` with `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com`. Production does not include `'unsafe-eval'`.
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

A headless Chrome pass against that production server:

- Marketplace heading: “Expert Care. Trusted Women Doctors.”
- No horizontal overflow at 390×844.
- Doctor login accepted typed input, so the form hydrated.
- Partner heading: “Grow Your Impact with Fight D Fear.”
- No page errors.

`'unsafe-inline'` remains in the production script policy. It was not widened in this pass. A nonce migration was not done.

Shared first-load JavaScript reported by the build is 103 kB. No load test was run.
