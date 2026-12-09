# Fight D Fear — mobile homepage design

Date: 9 December 2026  
Device: emulator-5554, Pixel, 1080×2400  
API: `http://10.0.2.2:3000` (`--dart-define=API_BASE=http://10.0.2.2:3000`)  
Recommendation: **ready for visual approval of the homepage only.** Not a production release.

## Approved design reference

The request described three consecutive phone mockups of one homepage: header and search, compact silk hero, eight service shortcuts, one event row, launchpad, five promise values, protection-plan chips, partner invitation, helplines, and a four-tab bottom bar.

No separate reference image file was present in the project. The implementation follows that written specification. The screenshots below are the emulator, not a cropped copy of a mockup.

## Restored application status

Before this homepage:

- Git `main` has a large uncommitted tree. Nothing was reset, committed, or pushed.
- The app home was still `WebHomeScreen`, the earlier website-style page (large hero, hamburger, photo cards). That screen is no longer the entry point. Its file was left in place and is unused.
- Mobile API mappings from the earlier emulator pass are still in `src/server/mobile/handle.ts`: event `name` / `eventDate`, ticket QR fields, lawyer category filter, fitness `sessionFees`, martial `minFee` / `batchCount`.
- Authentication still uses bearer tokens in `AuthState` and `ApiClient`. `LoginScreen(popOnSuccess: true)` is unchanged.
- `flutter analyze` on the new homepage and `main.dart` reported no issues.
- `flutter test`: 97 tests passed.
- `flutter devices` showed `emulator-5554`.

Two compile and runtime problems were repaired so the homepage could launch:

- `mobile/lib/screens/safety/home_screen.dart` did not compile. An SOS “not active” branch had been inserted outside the method and the contact warning was duplicated. The branch is back inside `_beginCountdown`. SOS stays inactive and does not send an alert.
- Cookie middleware returned 401 to every mobile request, including the public event catalog the mobile handler already treats as public. Requests that send both `x-fdf-client: mobile` and `x-fdf-requested-with: fdf` now reach the mobile handler. The website cookie gate is unchanged. After that, `GET /api/women-events` returned the published demo workshop.

`SharedPreferences` still fails on startup with the known channel error. A protection-plan selection made in this session is visible, but it may not survive a process restart until that channel works.

## What was implemented

`FightDFearHomeScreen` is the app home. Sections, in order:

1. Logo, Fight D Fear, WOMEN HEALTHCARE & SAFETY, notification and profile icons.
2. Search field. It filters service destinations on the device. It does not search professional records.
3. Hero: “Your Life. Your Strength.”, the specified sentence, and Explore Services. Silk is painted on the right. There is one composition, so there are no carousel dots.
4. Explore Our Services, four columns: Doctors, Lawyers, Fitness, Glow Space, Martial Arts, Events, Business, Partners. Partners opens professional registration, including investor registration. There is no public investor directory.
5. Upcoming Events & Workshops. The row is the published API event “Demo confidence workshop”, 15 Dec, Demo Hall, Bengaluru, Free.
6. Entrepreneurs Launchpad. Start a Proposal opens entrepreneur registration, or the entrepreneur dashboard when that role is already signed in.
7. Our Promise to Every Woman: Dignity, Accessibility, Privacy, then centered Confidence and Opportunity.
8. Weave Your Protection Plan, saved under the existing `fdf.protectionPlan` key. Copy states that it does not start an emergency response.
9. Join as a Partner.
10. Helplines 112 and 1091, with SOS described as not active. The panel does not place a call.
11. Bottom navigation: Home, Services, Bookings, Profile.

Rose `#F43F5E` is the button and active-tab colour. Wine `#5E1B3C` is used for headings. Playfair Display and Outfit are the existing bundled fonts. The global theme seed was not changed, so doctor and dashboard screens keep their current theme.

Member catalogs, bookings, profile, and notifications still require the existing member sign-in. Bookings opens `UserDashboardScreen`. Profile opens `ProfileScreen`.

## Screenshots

Folder: `docs/qa-evidence/mobile-homepage-final/`

| File | What it shows |
| --- | --- |
| `01-home-header-hero-services.png` | Header, search, hero, service grid |
| `02-events-launchpad-promise.png` | Real event row, launchpad, promise, protection chips |
| `03-protection-partner-helplines.png` | Protection plan, partner banner, helplines, bottom navigation |
| `04-services-navigation.png` | Services tab, same destinations, bottom navigation |
| `05-protection-plan-selected.png` | Self-Defense chip selected |
| `06-doctors-auth-gate.png` | Doctors shortcut opens the existing Sign in screen |
| `10-search-doctor.png` | Search for “doctor” offers the doctors catalog only |

## Navigation checked on the emulator

| Action | Result |
| --- | --- |
| Services tab | Opens the service grid. Home returns to the homepage. |
| Doctors shortcut | Opens Sign in. Sign-in was not completed. Keyboard entry put the password into the email field, so the signed-in homepage was not captured. |
| Search “doctor” | Shows “Doctors — Opens the women doctors catalog”. |
| Self-Defense chip | Selected state is visible. |
| Event row | Loaded from the API. View all and the row use the existing events route after sign-in. |
| Bookings and Profile | Wired to the existing dashboard and profile after the same sign-in gate. Not re-walked after the failed typed login. |
| Partner and proposal | Open the existing professional registration screens. Not submitted. |
| Android back from Sign in | Returns to the homepage. |

No payment and no emergency call were made.

## Responsive notes

The Pixel frame is about 411 logical pixels wide. The four-column grid, event row, chips, and bottom bar fit. No RenderFlex overflow was logged.

A 320-wide override was started once and then reset. Separate captures at 360, 375, 390, and 430 were not completed. Accessibility text scaling was not exercised on the emulator.

## Remaining visual differences

- Silk is a lightweight painted ribbon on the right, not a supplied illustration.
- The doctors mark is a drawn outline. This Flutter icon font has no stethoscope glyph.
- The services tab has empty space under the grid.
- Protection chips are slightly under a 48-pixel touch height.
- There is no signed-in homepage screenshot.

## Not redesigned

Login, registration, the member dashboard, doctor listing and booking, payments, professional dashboards, other service modules, the admin portal, and the Next.js website screens were not redesigned. The only server change is the mobile-client exception in `src/middleware.ts`.

## Files touched

- `mobile/lib/main.dart`
- `mobile/lib/screens/marketing/approved/fight_d_fear_home_screen.dart`
- `mobile/lib/screens/marketing/approved/home_sections.dart`
- `mobile/lib/screens/marketing/approved/home_art.dart`
- `mobile/lib/screens/marketing/approved/home_palette.dart`
- `mobile/lib/screens/safety/home_screen.dart` (compile repair only)
- `src/middleware.ts` (mobile bearer requests reach the existing handler)
- `docs/FIGHTDFEAR_MOBILE_HOMEPAGE_DESIGN_REPORT.md`
- `docs/qa-evidence/mobile-homepage-final/`

The Flutter process was left running on emulator-5554 with the homepage open.
