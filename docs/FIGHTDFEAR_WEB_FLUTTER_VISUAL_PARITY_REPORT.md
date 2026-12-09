# Fight D Fear — Web and Flutter visual parity (Phase 1)

Date: 9 December 2026  
Device: emulator-5554 (Pixel, 1080×2400, status bar 136px, navigation bar 63px)  
Website reference: http://localhost:3000/ at a 412×915 mobile viewport  
App: native Flutter, `flutter run -d emulator-5554 --dart-define=API_BASE=http://10.0.2.2:3000`  
Recommendation: **NO-GO** for phase completion. The public homepage is reviewable. Authentication, the member dashboard, and Women Doctors were not visually aligned in this pass.

## 1. Executive summary

Unauthenticated startup now opens a native Flutter homepage instead of Sign In. The screen uses the website marketing palette, Playfair Display and Outfit, the existing homepage photographs, and the website section order. It is not a WebView.

The homepage is a first native composition of the current site, not a pixel match. Member sign-in received a heading and colour pass only. The member dashboard and Women Doctors screens were not rebuilt. Session storage on the emulator still cannot open the SharedPreferences channel.

## 2. Initial differences

The installed app opened on the existing rose landing and sign-in flow. That layout does not use the website’s wine, blush, silk hero, Playfair headings, or section order. Doctor, appointment, and dashboard screens already talk to the same API and were left on the rose workspace theme.

## 3. Shared design system

Playfair Display and Outfit (OFL) are bundled at `mobile/assets/fonts/`. Homepage photographs from `public/images/home/ref/` are bundled at `mobile/assets/marketing/`.

Marketing colours used on the new homepage: wine `#5E1B3C`, plum `#3E0F27`, coral `#F2707A`, rose `#E4506E`, blush `#FDF0F1`, cream `#FFF8F7`, soft rose `#F9D6DC`, gold `#D9A066`, muted `#7A6470`.

The global `ThemeData` seed remains rose `#F43F5E` with scaffold `#F8FAFC`, so existing dashboards and doctor screens keep the workspace theme. A separate `mobile/lib/core/theme/` package was not added, because the app already themes screens locally and a second theme tree would duplicate that.

## 4. Website-to-Flutter route mapping

| Website | Flutter | Status |
| --- | --- | --- |
| `/` | `WebHomeScreen` (new app home) | PARTIALLY VERIFIED |
| `/login` | `LoginScreen` | PARTIALLY VERIFIED (copy and colours only) |
| `/register` | `RegisterScreen` | NOT TESTED |
| Member dashboard | `UserDashboardScreen` | NOT TESTED |
| `/doctors` | `WomenDoctorsScreen` → existing catalog | NOT TESTED this phase |
| Doctor profile, slots, Razorpay, appointments, chat, prescriptions | Existing doctor screens | NOT TESTED this phase |
| Professional doctor onboarding | Existing `DoctorPortalLoginScreen` | NOT TESTED |
| Lawyers, fitness, Glow, martial arts, events, entrepreneurs, investors | Existing screens, opened from homepage cards or the partner sheet | DEFERRED (not redesigned) |

## 5. Homepage parity

Status: **PARTIALLY VERIFIED**.

Evidence:

- Website: `docs/qa-evidence/mobile-parity/home/home-web-mobile.png`
- Flutter after: `docs/qa-evidence/mobile-parity/home/home-flutter-after.png`
- Flutter accessibility tree: `docs/qa-evidence/mobile-parity/home/home-flutter-after.xml`

Confirmed on the emulator in the first viewport: logo, circular menu, badge `SAFETY · WELLNESS · GROWTH`, Playfair `FightDFear`, rotating subtitle, coral-to-rose Explore Services, outlined Join as Partner, slide dots, heading Our Ecosystem of Care & Protection, and horizontal photo cards (Self-Defense, Fitness & Wellness).

Section order in the scroll view matches the site: navigation, silk hero, ecosystem, Our Promise to Every Woman, empowerment ticker, events, launchpad, protection plan, in-app note, footer.

Gaps against the website, from the live page at 412px:

- Silk is a Flutter `CustomPainter` of blush bands and gold beads, not the website SVG.
- Ecosystem cards do not yet include the heart control, the combined doctors-and-lawyers card, or the Safety App card.
- Events is one photograph and a link, not the floating category stage.
- Launchpad is one burgundy card, not the website carousel.
- Protection plan is one chip wrap saved locally under `fdf.protectionPlan`. It is labelled as a shortlist, not an emergency service. It is not split into Safety, Wellness, and Business groups.
- Footer is a short blush block, not the four website columns.
- The Android band does not offer a download. The user is already in the app. Helplines 112 and 1091 are stated. SOS is described as inactive.

No `home-flutter-before.png` was captured in this phase. The previous sign-in capture remains in `docs/qa-evidence/` from the earlier emulator report.

## 6. Authentication parity

Status: **PARTIALLY VERIFIED**.

`LoginScreen` now uses a cream background, Playfair “Welcome Back”, and a rose focus ring. Submit logic, validation, and token handling were not changed. The screen was not reopened on the emulator after the edit, so there is no new auth screenshot. Registration was not restyled.

## 7. Dashboard parity

Status: **NOT TESTED**. `UserDashboardScreen` was not modified. Authenticated users can open it from the homepage menu.

## 8. Doctor module parity

Status: **NOT TESTED** for visual parity in this phase.

`WomenDoctorsScreen` still hosts the existing catalog. Booking, Razorpay, appointments, chat, and prescriptions were not reopened. The earlier emulator report still stands for those flows and is not repeated here as a new pass. No doctor screenshots were added under `docs/qa-evidence/mobile-parity/doctors/`.

## 9. Screenshot references

| File | What it is |
| --- | --- |
| `docs/qa-evidence/mobile-parity/home/home-web-mobile.png` | Website at 412×915. The capture includes the browser panel, so the page sits in a left column. |
| `docs/qa-evidence/mobile-parity/home/home-flutter-after.png` | Emulator homepage after the silk and menu update. |
| `docs/qa-evidence/mobile-parity/home/home-flutter-after.xml` | Emulator accessibility tree for that screen. |

Auth, dashboard, and doctor folders were created and left empty.

## 10. Functional test results

| Check | Status |
| --- | --- |
| App launches to the public homepage | PASSED (emulator screenshot and UI tree) |
| Explore Services opens Women Doctors | NOT TESTED this phase |
| Join as Partner sheet | NOT TESTED this phase |
| Sign-in, registration, logout | NOT TESTED this phase |
| Session restore after process kill | FAILED (see blockers) |
| Doctor catalog, slots, payment, chat, prescriptions | NOT TESTED this phase |
| Cross-platform same-account data | NOT TESTED this phase |

## 11. Cross-platform data consistency

NOT TESTED. No new member session was created on the emulator during this pass.

## 12. Defects identified

- Flutter and the website did not share a homepage. The app now has a native homepage; remaining sections are still simpler than the site.
- SharedPreferences channel `dev.flutter.pigeon.shared_preferences_android.SharedPreferencesApi.getAll` returns `channel-error` on emulator-5554.
- The empowerment ticker overflowed a `Row` by 1203px. That throw is fixed in the running build by clipping an `OverflowBox` instead of a `Row`.

## 13. Defects fixed

- Unauthenticated home is `WebHomeScreen`.
- Ticker layout exception removed. The running log after the last launch has no `RenderFlex overflowed` line.
- Login heading and field focus colour moved toward the website auth shell. Not screenshot-verified.

## 14. Remaining blockers

**Session storage: FAILED.** After the Flutter engine was running, `SharedPreferences.getInstance()` failed eight times on emulator-5554. Calling it before `runApp` was removed, because those early calls also failed. Tokens can still live in memory for the current process. Cold restore was not retested, because storage never connected. Passwords are not written to this store.

Redis was not rechecked. Reminder queues and push delivery are not reported as working.

## 15. Intentional platform differences

- Android status bar and gesture navigation remain visible.
- The in-app band does not ask the user to install the same app and does not show a Play Store link or QR code.
- The mobile menu is a Flutter drawer. The website uses its own menu control.
- Silk is drawn with `CustomPainter`, not the website SVG.
- Protection-plan choices are on-device only, matching the website’s local preference and not a synced emergency plan.

## 16. Modified files

- `mobile/pubspec.yaml` — marketing assets and fonts
- `mobile/assets/fonts/Outfit.ttf`, `mobile/assets/fonts/PlayfairDisplay.ttf`
- `mobile/assets/marketing/` — copies of the website homepage images
- `mobile/lib/main.dart` — home is `WebHomeScreen`; preferences init waits until after launch
- `mobile/lib/screens/marketing/web_home_screen.dart` — new homepage
- `mobile/lib/screens/auth/login_screen.dart` — Welcome Back shell colours
- `mobile/lib/services/api_client.dart` — a failed preferences read does not start a 15-second cooldown

Existing module screens were not rewritten.

## 17. Build and analysis

`flutter analyze` on `lib/main.dart`, `lib/screens/marketing/web_home_screen.dart`, and `lib/screens/auth/login_screen.dart`: no errors. Two existing info lints remain in `login_screen.dart` (`unnecessary_underscores` on the logo error builder).

`flutter test`, `flutter build apk`, Next.js typecheck, lint, and production build were **NOT TESTED** in this pass. The debug app is running on emulator-5554 from the last `flutter run`.

## 18. Release recommendation

**NO-GO.** The homepage can be reviewed on the emulator. Phase 1 is not complete: authentication screenshots, the member dashboard, and the Women Doctors visual and booking pass were not done, and session restore is still broken on the emulator.

## 19. Deferred modules

Women Lawyers, Fitness & Wellness, Glow Space, Martial Arts, Women Events, Women Entrepreneurs, Women Investors, Creator Hub, and SOS were not redesigned. Their existing screens remain reachable. SOS stays inactive.
