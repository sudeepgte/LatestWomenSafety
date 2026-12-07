# Glow Space

Glow Space is the non-medical beauty and wellness module. A salon owner and an independent stylist share the `SALON_OWNER` account and the existing `Salon` record. `providerType` is `SALON` or `INDEPENDENT`. Staff do not receive their own login.

Medical, fitness, and martial-arts services stay in their own modules.

## What is implemented

- Centered registration with email OTP, password rules, and a registration success card. Login shows a success popup and then the verification gate.
- A ten-section profile wizard with draft save, section validation, profile preview, and the same wizard for later edits.
- Administrator queues, application review, and the existing approve / request changes / reject / suspend actions.
- Professional dashboard, services, packages and percentage offers, staff directory, availability and blocked dates, appointments, customers, messages, earnings, reviews, and notifications.
- Member discovery, public profile, slot reservation, checkout through the existing payment order, booking list, invoice download, and a review after a completed service.
- Admin overview, catalogues, appointments, and reviews. Transactions and commission use the existing admin pages, filtered to `GLOW_SPACE` where that filter exists.

Operational salon tools stay locked until `VerificationRequest` for `GLOW_SPACE` is `APPROVED` and the account is `ACTIVE`.

## Reused systems

Authentication, OTP email, verification requests, bookings, slot generation, Razorpay or sandbox payment orders, commission snapshots, invoice PDFs, notifications, conversations, and file uploads. Glow Space does not add a second payment gateway or commission engine.

`COMMISSION_MODULE_CATALOG` marks Glow Space active so an administrator-configured rule applies. No percentage is hardcoded in the booking UI. If no rule exists, the catalog seed fallback remains the existing 1000 basis-point entry. That is not a newly approved business rate.

Settlement is shown as deferred. Entering a masked account or UPI does not send money to a bank.

## Database

Migration `20261207120000_glow_space_module` adds salon profile, staff, service, offer, package, gallery, blocked-date, purchase, and redemption columns and tables. Booking stores a JSON snapshot. Existing rows keep their data through column defaults.

## Routes

- Professional: `/salons/register`, `/salons/login`, `/salons/dashboard`, `/salons/profile-completion`, `/salons/profile`, `/salons/verification-status`, `/salons/services`, `/salons/packages`, `/salons/staff`, `/salons/availability`, `/salons/calendar`, `/salons/appointments`, `/salons/customers`, `/salons/messages`, `/salons/earnings`, `/salons/transactions`, `/salons/reviews`, `/salons/notifications`, `/salons/help`
- Member: `/user/salons`, `/user/salon/view/[id]`, `/user/bookings`
- Admin: `/admin/glow-overview`, `/admin/pending-providers`, `/admin/verified-salons`, `/admin/changes-requested-salons`, `/admin/rejected-salons`, `/admin/suspended-salons`, `/admin/glow-application/[id]`, `/admin/glow-services`, `/admin/glow-packages`, `/admin/glow-appointments`, `/admin/glow-reviews`

## Payments

A service booking is reserved before payment. The payable amount, discount, duration, and commission are snapshotted on the server. One live offer can apply. Offers do not stack. Deactivating a service blocks new bookings and keeps history. Package edits do not rewrite existing entitlements. A completed appointment can redeem one package credit when the booking snapshot names a purchase and service.

Payment confirmation reuses the branded HTML mailer and the existing receipt PDF. The document is a receipt. Sandbox receipts are labeled as test documents. It is not a tax invoice.

## Environment

Use the existing `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID` when the current payment mode needs them. Do not put secrets in client code. Do not turn on live charges from this module.

## Owner and legal decisions

Declaration text and policy version `glow-partner-terms-2026-12` are new wording. They need owner or legal approval before they are treated as final partner terms. Refunds follow the existing cancellation path only when a payment is already recorded. This module does not invent cancellation fees or refund percentages. Staff accounts, live bank payouts, offer stacking, and multi-service appointments in one slot are not provided.

## Known limits

- Service cards support create and activate or deactivate. A dedicated edit form is not on the page, although the save API accepts an existing service id.
- Staff working-hour editing is stored by the API and is not exposed as its own editor. Scheduling still uses salon hours and any saved staff schedule.
- The blocked-date control is a forward date list, not a full month calendar.
- Customer and some admin review lists are capped queries rather than every screen offering 10, 25, 50, and 100 rows.
- Rating filters on discovery are applied after the current page is loaded, so that filter can under-count a page.
- There is no separate Glow Space complaints workflow. Support stays on the existing support route.
- Browser acceptance testing was not run for this pass.

## Manual acceptance checklist

- Register a salon and an independent stylist, including OTP, then sign in and confirm the dashboard stays locked.
- Complete the wizard, submit, and approve from the admin application page. Confirm the sidebar unlocks without a second login.
- Add a service, a package, and an offer. Book as a member, pay in the current sandbox, and confirm the receipt and provider earnings use the same amounts.
- Block a future date and confirm it disappears from member slots. Confirm an existing appointment is not cancelled.
- Complete an appointment and submit one review. Confirm the public rating uses that review only.
