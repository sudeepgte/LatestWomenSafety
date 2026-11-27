# Security notes

This is an implementation record, not a certification.

- Passwords are hashed with bcrypt. Sessions are HTTP-only cookies. The token stored in the database is a hash.
- OTP codes expire and stop after repeated attempts.
- Login and OTP requests are rate limited.
- Mutating requests check Origin or the custom request header. The Razorpay webhook is exempt and checks its signature.
- Public users cannot register as administrators.
- Queries use Prisma parameters. Private files are outside `public/` and are served only after an ownership check.
- Prescription reads are limited to the doctor and the member on that appointment.
- Legal and medical notification previews stay generic.
- Conversation reads require participation.
- Payment amounts are taken from the stored order.

Open items: content security policy still allows inline scripts, malware scanning is not connected, and Razorpay Checkout.js is not mounted. Dependency audit reported vulnerabilities; they were not force-fixed.
