# Fight D Fear mobile migration

The Flutter application from `FightDFear-main/mobile` now lives in `mobile/` and talks to the Next.js API. The website, Prisma models, and PostgreSQL database remain the source of truth. The original Spring Boot project was not copied and is not a runtime fallback.

## Architecture

```
Flutter (mobile/)
  -> HTTP with X-Fdf-Client: mobile and Authorization: Bearer
  -> Next.js route (src/app/api/[[...path]]/route.ts, plus /payment and /danger-points)
  -> src/server/mobile/handle.ts
  -> existing TypeScript services
  -> Prisma
  -> PostgreSQL
```

Requests without `X-Fdf-Client: mobile` still use `handleApi`. Website cookie sessions are unchanged. A mobile login does not put a raw token in the website JSON body.

Integer ids in the Flutter client are `PublicAlias` rows (`entity` + `entityId` -> serial). User, booking, and partner records stay on the existing tables. There is no `MobileUser` or `MobileBooking` table.

## What was copied

`mobile/` contains the Flutter `lib/`, `android/`, `assets/`, `test/`, `pubspec.yaml`, and `pubspec.lock`. Build output, `.dart_tool`, Gradle caches, and git metadata were excluded. Package id `in.sp.fight_d_fear` and the label Fight D Fear are unchanged. Release signing still uses the debug config in `android/app/build.gradle.kts`. No production keystore is in this repository.

## API compatibility

The adapter covers the calls the current screens make for the eight modules. Paths that are outside that release return HTTP 410 `MOBILE_DEFERRED` from Next.js. They do not call port 8084.

| Area | Flutter caller | Method and path | Adapter | Status |
| --- | --- | --- | --- | --- |
| Health | `AuthState` ping | `GET /api/auth/health` | mobile handler | Live. Returns `{status:ok}` inside the website envelope. |
| Member register / login | `auth_state.dart` | `POST /api/auth/register`, `/login`, email OTP, forgot-password | `registerUserAccount`, `authenticateCredentials`, `createSession` | Live. Email OTP is required. Phone OTP returns 503 because no SMS provider is configured. |
| Doctor, lawyer, trainer, salon, centre, host, entrepreneur, investor, admin login | portal services | role login paths | `loginRole` against the same `User` table | Live. Wrong role is 403. |
| Profile | `module_services.dart` | `GET/PUT /api/me`, `POST /api/me/photo` | `MemberProfile`, private avatar file | Live for the seeded member. |
| Trusted contacts | contacts screen | `/api/me/trusted-contacts` | new `TrustedContact` rows, first contact mirrored onto `MemberProfile` | Implemented. Not exercised on a device. |
| Doctors | doctor screens | `GET /api/doctors`, detail, book, cancel, reschedule, provider profile | `listDoctors`, `bookDoctor`, `saveDoctorProfile`, `submitForReview` | List verified against the running database. Booking not completed in a device session. |
| Lawyers | marketplace catalog | `GET /api/marketplace/providers`, book | `listLawyers`, `bookLawyer` | Women Lawyers only. Other marketplace categories are 410. |
| Fitness | fitness screens | trainers, book, classes, packages, my bookings | fitness service | Implemented. Checkout sends `bookingId` so the existing `PaymentOrder` is reused. |
| Glow Space | glow screens | salons, book, pay | glow service | Implemented. |
| Martial Arts | martial screens | centres, enroll, my enrollments | martial service | Implemented. QR, grading, and certificates are not wired and stay 410. |
| Events | event screens | list, register, my registrations, pay | event service | Registration uses the first ticket type. |
| Entrepreneurs | entrepreneur screens | profile, proposals | funding service | Pitch deck is required before submit. Investor names are not returned. |
| Investors | investor dashboard | marketplace, proposal, `POST /api/investor/invest` | `exploreOpportunities`, `submitInvestorInterest` | Express Interest only. Create-order, verify-payment, withdraw, and subscribe return 410. |
| Payments | `payment_service.dart` | `POST /payment/create-order`, `/payment/verify` | existing `PaymentOrder` | Sandbox uses the server HMAC proof. Razorpay uses `verifyRazorpayCheckout`. Client amounts are not trusted. Lawyer sandbox stays disabled by the existing payment service. |
| Notifications | landing inbox | `GET /api/notifications` | `Notification` | Implemented. Native push is not configured. |
| Doctor chat | doctor chat screen | `/api/doctors/:id/chat` | `openOrCreateDoctorConversation`, `sendMessage` | Implemented for doctors. Other module chats are not fully wired. |
| Admin | `admin_service.dart` | `GET /api/admin/dashboard-stats` | `adminOverview` | Stats only. Approvals stay on the website admin console. |
| SOS, journey, buddy, danger map, wallet, creator hub, jobs, financial literacy | safety and legacy screens | `/api/sos/*`, `/danger-points`, related paths | 410 | Source kept. Entry points on the landing page and member dashboard show that the feature is not in this release. |

The website envelope is `{success, message, data}`. `ApiClient` merges `data` onto the map so existing screens can keep reading `token`, `doctors`, and `appointments`.

Fees stored in minor units are converted to rupees for Flutter. Appointment strings such as `yyyy-MM-dd HH:mm:ss` are read as Asia/Kolkata and matched to a server slot within 90 seconds.

## Schema

Migration `prisma/migrations/20261209130000_mobile_public_alias`:

- `PublicAlias` — serial id for an existing record.
- `TrustedContact` — many emergency contacts per user. The first contact is copied onto `MemberProfile.emergencyName`, `emergencyPhone`, and `emergencyRelationship`.

Applied with `npm run db:apply` to the development database on `127.0.0.1:5433`. No reset was run. The same command also recorded older migrations that were already present but missing from `_prisma_migrations`, and applied `20261201143000_martial_arts_module` because that name was not yet recorded.

## Authentication

Mobile sessions are the existing `Session` rows. `createSession` returns the raw token for the Bearer header and still sets the website cookie when it can. `getCurrentUser` prefers `Authorization: Bearer` and does not fall through to a cookie when a bearer token is present. Logout revokes that session.

Tokens remain in SharedPreferences, which is the storage the current Flutter client already uses. They are not in secure platform storage yet.

Middleware lets `X-Fdf-Client: mobile` through to `/api/*`, `/payment/*`, and `/danger-points` so the handler can authorize. Website pages still require the portal cookie. `GET /api/media/*` stays on the existing image handler so profile photos can load without a cookie. That handler already served any stored image to a logged-in browser session.

## Legacy and SOS

SOS source (`sos_service.dart`, proof recorder, background location, offline queue, journey service, incoming watcher) is still in the project. `sosBackendEnabled` is false. The home control says "Not active" and does not call the network. `POST /api/sos/trigger` returns 410. No SMS, email, or call is sent.

Creator Hub, wallet, reels, marketplace, danger map, buddy mode, and journey tracking remain in source. Their landing and member-dashboard entry points show a snackbar instead of opening a broken screen.

## Historical data

No Spring Boot database export was available, and production data was not authorized for transfer. Historical users, bookings, files, and safety records were not imported. New activity from the app is written to the current PostgreSQL database.

## Security checks performed

- Website login response has no raw token. A session cookie is set.
- Mobile login returns a bearer token and the shared member email.
- A bad password returns 401 `INVALID_CREDENTIALS`.
- A member token cannot call `GET /api/entrepreneur/investors/approved`.
- Investor payment, withdraw, and subscribe paths return 410.
- SOS returns 410 and does not dispatch.
- Sandbox checkout sends the server-issued proof. The old `mock_sig` confirmation path was removed from doctor booking and the shared checkout widget.
- Razorpay secrets are not in Flutter source.

## Tests actually run

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed after the adapter type fixes. |
| `npx vitest run tests/unit/mobile-contract.test.ts` | 3 passed. |
| `flutter pub get` | Passed. Dart 3.13.7 satisfies `sdk: ^3.12.2`. |
| `flutter analyze` | Completed. Three errors in the updated API config test were fixed. Remaining output is existing info and warning noise in the copied app. |
| `flutter test` | First full run: 95 passed, 2 failed. The OTP test expected "Resend OTP" during the 30-second cooldown, and pending-approval navigation sent completed profiles back to the form. Both were fixed and those test files passed on re-run. |
| `flutter doctor -v` | Flutter 3.47.9, Dart 3.13.7. Android SDK 36 is installed. cmdline-tools are missing and license status is unknown. Emulator binary is installed. |
| `GET /api/auth/health` with the mobile header | 200. |
| `GET /api/doctors` with the mobile header | 200. Ten approved demo doctors, numeric ids, fees in rupees, weekday slots. |
| Demo member `POST /api/auth/login` then `GET /api/me` and `PUT /api/me` | 200. City change persisted and was restored to Bengaluru. |
| Website `POST /api/auth/login` for the same member | 200, cookie set, no token in JSON. |
| `GET /` and `GET /login` in the browser | Homepage and User Login form rendered. |
| `adb devices` | `emulator-5554` online after launching the Pixel 7 AVD. |

`npm test` for the whole website suite and Playwright were not re-run in this session. `flutter build apk --debug` completed in 824.6 seconds and produced `mobile/build/app/outputs/flutter-apk/app-debug.apk`. That APK was installed on the Pixel 7 emulator and signed in as the seeded member. The Next.js log shows the login, profile, dashboard, and a 410 for the SOS poll. Two later copy changes (login subtitle and the dashboard SOS sentence) are in source and are not in that installed APK.

## How to run

Database and website, from the repository root:

```
npm run db:up
npm run db:apply
npm run dev:next
```

`npm run dev` also starts the website together with the project's worker processes. Redis is required only when you start `npm run worker` or `npm run realtime`.

Android emulator, from `mobile/`:

```
flutter emulators --launch Pixel_7
flutter run --dart-define=API_BASE=http://10.0.2.2:3000
```

A phone on the same Wi-Fi needs the computer's LAN address. During this session Next.js printed `http://192.168.0.23:3000`. Pass that only as a dart-define, not as a release default:

```
flutter run --dart-define=API_BASE=http://192.168.0.23:3000
```

Debug builds allow cleartext HTTP. Release builds do not, and without `API_BASE` they use `https://staging.fightdfear.com`.

Seeded local accounts use `member@demo.fightdfear.test` and the password in `DEMO_PASSWORD`, or the default in `prisma/seed.ts`.

## Status

| Item | Status |
| --- | --- |
| Mobile folder copied | PASSED |
| Flutter dependencies installed | PASSED |
| Flutter analysis | PARTIALLY IMPLEMENTED. New errors fixed. Existing warnings remain. |
| Flutter tests | PARTIALLY IMPLEMENTED. Full run 95 passed and 2 failed; those 2 passed after the fix. |
| Android APK build | PASSED. `flutter build apk --debug` produced `mobile/build/app/outputs/flutter-apk/app-debug.apk` in 824.6s. |
| Android emulator testing | PASSED for launch and sign-in. Pixel 7 (`emulator-5554`) installed the APK. The sign-in screen opened. The seeded member signed in and the dashboard showed "Good afternoon, Demo" plus one unread update. Next.js logged `POST /api/auth/login` 200, `GET /api/me` 200, `GET /api/me/dashboard` 200, and `GET /api/sos/active` 410. Booking, payment, and partner approval were not clicked through on the device. |
| Physical Android device testing | BLOCKED. No phone was attached to adb. |
| Shared authentication | PASSED against the local API for the seeded member and the website cookie login. |
| Shared member profile | PASSED. A mobile profile write was read back and then restored. |
| Women Doctors | PARTIALLY IMPLEMENTED. Discovery verified. Booking and payment were not completed on a device. |
| Women Lawyers | PARTIALLY IMPLEMENTED |
| Fitness & Wellness | PARTIALLY IMPLEMENTED |
| Glow Space | PARTIALLY IMPLEMENTED |
| Martial Arts | PARTIALLY IMPLEMENTED |
| Women Events | PARTIALLY IMPLEMENTED |
| Women Entrepreneurs | PARTIALLY IMPLEMENTED |
| Investors | PARTIALLY IMPLEMENTED. Express Interest is wired. Live payments stay off. |
| Shared messaging | PARTIALLY IMPLEMENTED. Doctor conversations only. |
| Shared notifications | PARTIALLY IMPLEMENTED. In-app records only. Push delivery was not tested. |
| Shared payments | PARTIALLY IMPLEMENTED. Sandbox proof and Razorpay verification are wired. No checkout was completed. |
| Admin integration | PARTIALLY IMPLEMENTED. Records are the website records. Mobile admin is stats only. |
| Legacy feature reconciliation | PASSED for hiding entry points and returning 410. Source was kept. |
| SOS source preservation | PASSED |
| SOS backend | DEFERRED |
| Historical data migration | DEFERRED. No authorized export. |
| Website regression | PARTIALLY IMPLEMENTED. Homepage, login page, typecheck, and website login were checked. The full website test suite was not re-run. |
| Spring Boot runtime independence | PASSED for the migrated app configuration. Debug and release hosts no longer default to port 8084. Deferred features fail on Next.js instead of calling Spring. |

## Deployment notes

Point the staging and production `API_BASE` values at the deployed Next.js origin over HTTPS. Do not ship a developer LAN address. Apply `20261209130000_mobile_public_alias` with `npm run db:apply` or `npm run db:migrate` before the app build that depends on `PublicAlias`. Production signing keys are not in this tree. Push notifications need a Firebase project that is not configured here. SOS must not be turned on until a separate safety acceptance test exists.
