# Fight D Fear — Android emulator end-to-end test report

Date: 9 December 2026. Branch: `main` (large uncommitted working tree preserved; nothing was committed, merged, or pushed). Database was not reset and no existing rows were deleted.

## Executive summary

The Flutter app was installed and driven on a running Android emulator against the local Next.js server and the existing PostgreSQL database. The app launches, a demo member can sign in, and the member can open Doctors, Lawyers, Fitness, Martial Arts, Glow Space, and Events. A free event registration was completed and the digital ticket now shows a server-generated QR code.

Several contract bugs were found on the emulator and fixed in the mobile API adapter, then retested: event title and date, ticket QR, lawyer catalog, and fitness session fee. Emergency SOS opens a “not active” dialog and does not send an alert.

This is not a full release pass. Razorpay checkout opened for a doctor booking and was cancelled without a payment. Professional registration, OTP, admin approval, chat, uploads, entrepreneur, and investor journeys were not executed on the device. A cold restart dropped the session. Redis is not running.

**Release recommendation: CONDITIONAL GO** for the member discovery and free-event scope that was actually exercised. Not a GO for payments, professional onboarding, or a production mobile release. Emulator testing does not replace a physical device.

## Environment

| Item | Value |
| --- | --- |
| Emulator | Pixel_7, already running as `emulator-5554` (`sdk_gphone64_x86_64`) |
| Android | 17, API 37, 1080×2400 |
| Flutter | 3.47.9 |
| Dart | 3.13.7 |
| JDK | 17.0.12 |
| Backend | Next.js `npm run dev:next` on port 3000, bound to `::` |
| Mobile API | `http://10.0.2.2:3000` with `X-Fdf-Client: mobile` |
| Database | Embedded PostgreSQL on `127.0.0.1:5433` (`npm run db:up`). Not a separate QA database. Not reset. |
| Redis | Down (`ECONNREFUSED 127.0.0.1:6379`). List caching falls back. Background queues fail. |
| Package | `in.sp.fight_d_fear`, label Fight D Fear |
| Spring Boot | Not modified and not required for the journeys that were run |

`flutter run -d emulator-5554 --dart-define=API_BASE=http://10.0.2.2:3000` built a debug APK, installed it, and the app stayed running after the last reload. Gradle finished in about 36 seconds on the first launch. The process is still attached.

## How the work was run

Four specialist agents were requested. This session did not launch four parallel agents, because one emulator can only be driven by one operator and the same API files had to be edited in sequence. The four responsibilities (emulator UI, module contracts, backend records, and security/QA) were done one after another by the main session. That limitation is recorded here rather than described as multi-agent execution.

## Screens exercised

About 110 Flutter screen files exist under `mobile/lib/screens`. Reachable member screens opened on the emulator:

| Screen | Result |
| --- | --- |
| Sign in | Opens on cold start. Branding, email, password, forgot-password link, create-account link. |
| Member dashboard | Greeting, unread count, upcoming appointment, explore tiles, safety copy. |
| Women Doctors list and profile | 10 verified doctors. Dr. Demo Meera Rao profile, fee ₹600, weekday hours. |
| Doctor booking | Date chips and 30-minute slots. Pay opened Razorpay for ₹600. Checkout cancelled. |
| Women Events list and detail | Title, date, venue, and free entry after the contract fix. |
| Event review and digital ticket | Free registration confirmed. Ticket `TKT-86PWHG4W` and a readable QR. |
| Fitness catalog | 2 trainers. Demo Trainer Asha at ₹900 / session after the fee fix. |
| Martial Arts catalog | “Demo Self-Defense Centre” listed. Fee and batch count were wrong before the API fix and were not reopened after it. |
| Glow Space | Empty state: “No bookable services yet.” Seed data has no salon. |
| Women Lawyers | 0 lawyers before the filter fix. 4 lawyers after it, with fees. |
| All-modules sheet | Doctors, Events, Glow, Fitness, Self Defence, Lawyers, Creator Hub, Reels, Wallet, Profile. No Investor directory. |
| SOS dialog | “Emergency SOS is not active in this release.” No alert was sent. |

Screenshots and UI dumps are in `docs/qa-evidence/`.

Not opened on the emulator: registration, OTP, forgot password, profile edit, doctor/lawyer/trainer/salon/centre/host/entrepreneur/investor portals, admin console, chat, uploads, notifications list, My Tickets tab, and paid checkout completion.

## Defects

| ID | Severity | What happened | Status |
| --- | --- | --- | --- |
| D1 | P1 | Event API returned `title` and `startsAt`. The app reads `name` and `eventDate`, so the card said “Event” and “Date TBD”. | Fixed in the mobile adapter. Retested: “Demo confidence workshop”, 15 Dec 2026, 11:00 am–1:00 pm, Demo Hall. |
| D2 | P1 | Free registration did not return the server ticket token. The ticket fell back to `WE-15` and a third-party QR image that rendered as a speck. | Register and event detail now return `ticketCode`, `qrToken`, and the existing server QR data URL. Retested: readable QR and `TKT-86PWHG4W`. |
| D3 | P1 | Lawyers request sent `category=WOMEN_LAWYER`. The lawyer service treats `category` as a practice area, so the catalog was empty. | Mobile adapter drops that catalog kind before search. Retested: 4 lawyers. |
| D4 | P2 | Fitness cards read `sessionFees`. The API sent `consultationFee`, so the fee showed as “Fee on request”. | API now also sends `sessionFees`. Retested: ₹900 / session. |
| D5 | P2 | Martial Arts cards showed “Fee on request” and “0 batches” because the list payload omitted program fees and batches. | List query now includes active batches, and the mobile payload sends `minFee`, `maxFee`, and `batchCount`. Not reopened on the emulator after the change. |
| D6 | P2 | The SOS button could say a contact was required “before you can send SOS”. | With SOS disabled, the button only shows the not-active dialog. Retested. No SMS, email, or call was placed. |
| D7 | P2 | `SharedPreferences` failed to connect on startup (`channel-error`). After the process was restarted, the app returned to Sign in. | Open. Login works again. Token survived in memory during the first session. |
| D8 | P3 | An invalid email shows a “Retry connection” button even though the server is reachable. | Open. Not a connection failure. |
| D9 | P3 | The events list still says “View & Register” after a successful registration. The detail screen correctly says “View Digital Ticket”. | Open. |

No P0 defect was observed. Cancelled Razorpay checkout did not mark the appointment paid. The dashboard shows that appointment as `PENDING_PAYMENT`.

## Module matrix

| Module | Discovered | Tested on emulator | Passed | Failed | Blocked | Deferred | Not tested | Defects found | Fixed | Remaining | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Application startup | Sign in is the first screen | Launch, brand, no crash | Launch | — | — | — | Separate splash timing | D7 | — | D7 | PARTIALLY PASSED |
| Authentication | Login, register, forgot password | Valid member login; invalid email message | Valid login | Session restore | — | — | OTP, register, forgot password, logout back-stack | D7, D8 | — | D7, D8 | PARTIALLY PASSED |
| Member dashboard | Dashboard, modules sheet, safety row | Opened and used to reach modules | Navigation | — | — | SOS action | Profile edit | D6 | D6 | — | PARTIALLY PASSED |
| Women Doctors | List, profile, booking | 10 doctors, profile, slots, checkout opened | Catalog and slots | — | Payment completion | — | Chat, prescription, review, provider dashboard | — | — | — | PARTIALLY PASSED |
| Women Lawyers | Catalog | Empty, then 4 lawyers after the fix | Catalog after fix | Catalog before fix | Booking and payment | — | Consult, documents, provider dashboard | D3 | D3 | — | PARTIALLY PASSED |
| Fitness & Wellness | Catalog | 2 trainers and the corrected fee | Catalog and fee | Fee label before fix | Booking and payment | — | Classes, attendance, trainer dashboard | D4 | D4 | — | PARTIALLY PASSED |
| Glow Space | Explore | Empty state | Empty state matches seed | — | Booking (no salon) | — | Salon dashboard | — | — | — | PARTIALLY PASSED |
| Martial Arts | Centre list | One centre visible | Centre name | Fee and batch count before fix | Enrollment and payment | — | Centre dashboard; post-fix card not reopened | D5 | D5 in code | Emulator retest of D5 | PARTIALLY PASSED |
| Women Events | List, detail, ticket | Free registration and QR | After D1 and D2 | Title, date, and QR before the fix | Paid tickets, check-in | — | Host dashboard | D1, D2, D9 | D1, D2 | D9 | PARTIALLY PASSED |
| Women Entrepreneurs | Portal exists in landing source | Not opened | — | — | — | — | Entire journey | — | — | — | NOT TESTED |
| Investors | Not on the member explore sheet | Not opened | Privacy: no public investor list on the member sheet | — | — | Live investment | Registration, proposals, interest | — | — | — | NOT TESTED |
| Professional onboarding | Profile wizards exist in source | Not opened | — | — | — | — | All roles | — | — | — | NOT TESTED |
| Admin integration | Website admin exists | Not used this session | — | — | — | — | Approval flow | — | — | — | NOT TESTED |
| Payments | Razorpay checkout in the doctor flow | Checkout opened at ₹600 and was cancelled | Amount and merchant name shown; no false success | — | Completing a test payment. Key mode was not inspected, so a card was not entered. | — | Verify, receipt, refund | — | — | — | BLOCKED |
| Messaging | Chat buttons on doctor and lawyer cards | Not opened | — | — | — | — | Conversations | — | — | — | NOT TESTED |
| Notifications | Dashboard unread count | Count rose from 1 to 3 after booking and registration | Count changed | — | — | Native push | Notification list and deep links | — | — | — | PARTIALLY PASSED |
| File uploads | Report upload on the doctor form | Not used | — | — | — | — | Documents and images | — | — | — | NOT TESTED |
| Navigation | Back, modules sheet, tabs | Back from booking, events, and catalogs | Back returned to the dashboard | — | — | — | Logout then hardware back | — | — | — | PARTIALLY PASSED |
| Security | Role login and member surface | Member token reached member catalogs. Investor names are not on that surface. | No investor directory in the member sheet | — | — | — | Cross-account and expired-token cases | — | — | — | PARTIALLY PASSED |
| Database | Event registration and pending appointment | Event detail reloaded the same ticket after a new app process and a new login | Ticket persisted | — | — | — | Direct SQL review of every table | — | — | — | PARTIALLY PASSED |
| SOS | Dashboard button and safety copy | Dialog only | Not operational | — | — | All emergency delivery | — | D6 | D6 | — | DEFERRED |
| Legacy features | Creator Hub, Reels, Wallet, Market | Market is wired to an unavailable message in source. Those rows were not tapped. | — | — | — | Jobs, wallet, creator, danger map, buddy, journey | Tap confirmation | — | — | — | DEFERRED |

Counts for this session, counting each row above once: 22 areas, 14 opened on the emulator, 0 left in a failed state after the retest, 1 blocked (payments), 2 deferred (SOS and legacy), and the rest partial or not tested. These are session results, not a claim that every widget test in `mobile/test` was re-run.

## API and data

Migrated screens called the Next.js server at `10.0.2.2:3000`, not a Spring Boot port. Health (`GET /api/auth/health`) returned success from the emulator network path. Doctor, event, fitness, and lawyer responses were visible in the UI.

The free event registration survived an app restart: after signing in again, the detail screen offered “View Digital Ticket” and showed the same ticket code. The doctor checkout created a pending payment rather than a confirmed appointment.

Redis being down did not block these reads. Reminder queueing for the event logged a connection failure and is not evidence that a reminder will be delivered.

## Security and privacy

- Member sign-in uses the shared account and a bearer session.
- The member module sheet does not list Investors.
- Entrepreneur interest responses in the mobile adapter still label the other party as an admin-mediated investor, not by name. That path was not opened on the device.
- SOS source remains in the app and the backend stays disabled. The button does not start an emergency flow.
- No production payment was submitted. The Razorpay sheet was closed with the system back key.
- Passwords, tokens, and OTP values are not included in this report.

## UI

The sign-in screen uses the rose brand, the wordmark, and readable fields on the 1080×2400 phone. Dashboards and catalogs scroll. No RenderFlex overflow was logged during the paths above. Only this phone size was used. The official rose theme was not redesigned.

## What remains

- Confirm Razorpay keys are test-mode, then complete one sandbox or test-card payment and the matching failed and cancelled cases.
- Reopen Martial Arts and confirm the fee and batch count.
- Run member registration only with a real email OTP. Do not stub OTP success.
- Walk one approved professional from registration through admin approval.
- Open entrepreneur and investor portals with their own demo accounts and confirm investors stay private.
- Fix session restore after the SharedPreferences channel error.
- Open notifications, chat, and a document upload.
- Run `flutter analyze` and `flutter test` again after these Dart edits. They were not re-run in this session.
- Repeat the critical paths on a physical Android phone.

## Recommendation

**CONDITIONAL GO** for continued QA of the member app on this emulator: it installs, signs in, reaches the six member catalogs that were opened, and can register for the seeded free event with a real QR ticket.

**Not a GO** for store or production release. Payment completion, professional onboarding, entrepreneur and investor journeys, messaging, and uploads were not validated here. SOS is deferred and must not be described as ready. A physical device is still required.
