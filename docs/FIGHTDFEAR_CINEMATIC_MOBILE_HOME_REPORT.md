# Fight D Fear — cinematic public mobile homepage

Date: 9 December 2026  
Device: emulator-5554, Pixel 7, 1080×2400, density 420 (about 411dp)  
API: `http://10.0.2.2:3000` (`--dart-define=API_BASE=http://10.0.2.2:3000`)

This is a visual and functional pass of the public Flutter homepage only. It is not a production release and it is not approval of the Women Doctors module.

## 1. Restored application status

The emulator was off at the start of this pass. Pixel_7 was started and came up as emulator-5554.

The app entry was still the earlier silk homepage (`FightDFearHomeScreen`). That screen is no longer the entry point. Its files were left in place and are unused. The new entry is `CinematicHomeScreen`.

`flutter analyze` on the new homepage, `main.dart`, and the safety screen reported no issues. `flutter test` passed 97 tests.

The safety screen had the same broken widget tree again (an SOS branch sitting outside its method). That syntax was closed so the app could compile. SOS stays inactive. No call, SMS, or location share was added.

The mobile API cookie bypass and bearer client were not changed. The Next.js site was not changed. Nothing was committed.

`SharedPreferences` still fails to connect on this emulator (`channel-error`). A protection-plan choice can be selected in the session. Survival after a process kill was not retested.

## 2. References used

The files on disk that match this request are the live site screenshots in `Pictures\Screenshots` from 17:16–17:17 and `Downloads\gemini_generated_video_136d30d5.mp4`. ffmpeg is not installed, so the video was not split into frames and was not used as a background.

The mobile page follows the written homepage specification: header, search, hero, eight shortcuts, featured services, a real event, launchpad, promise, protection plan, partner invitation, helplines, and bottom navigation. It does not stack the desktop website into the phone.

## 3. Design system

Rose `#F43F5E` is the action colour. Surfaces are cream `#FFF8F7` and white. Wine `#5E1B3C` is used for editorial headings. Outfit is used for navigation, search, buttons, and body. Playfair Display is used for the hero and section headings.

Motion tokens in the screen: press 140ms, page fade 280ms, filter replacement 280ms, shortcut reveal 560ms, silk drift 8s. Reduced motion stops the drift and the reveal slide. The drift also stops when the app is backgrounded or the hero has scrolled away.

## 4. Assets

| Asset | Use | Note |
| --- | --- | --- |
| `assets/marketing/logo.png` | Header and splash | Existing transparent flame. Cropped out of its large canvas. |
| `assets/marketing/self-defense.jpg` | Hero portrait | Editorial portrait. No baked headline. |
| Website silk paths | Hero ribbons | Same curves as the public site, drawn in Flutter and drifted. Not a new sketch. |
| `doctor.png`, `lawyer.png`, `fitness.jpg`, `beauty.jpg` | Featured services | Existing photographs. Doctor and lawyer are cropped toward the face. |
| `community.jpg` | Event card image | Editorial photo. The API event does not include its own photograph. |
| `networking.jpg` | Launchpad photograph | Existing photo. There is no rocket file, Lottie, or Rive asset. |

A transparent rocket animation, about 800×1000, with a separate flame and trail, is still required before that section can move like the site video. A drawn triangle was not substituted.

## 5. What is on the homepage

1. Splash, about 1.2s, logo then wordmark then subtitle, then it leaves. It does not replay when returning from another screen. A still of the splash itself was not captured.
2. Header with logo, Fight D Fear, WOMEN HEALTHCARE & SAFETY. Signed-out visitors see Sign in and Sign up. Signed-in visitors see notification and account actions. The signed-in header was not captured.
3. Search: “Find doctors, services and more”. It filters service destinations on the device. It does not search professional records.
4. Hero: “Your Life.” / “Your Strength.”, the supporting line, Explore Services, silk, and the portrait.
5. Explore Our Services, four columns, one outlined icon family.
6. Find the Right Support, with All, Health, Legal, Wellness, and Growth.
7. Upcoming Events & Workshops. The row is the published API event “Demo confidence workshop”, 15 Dec 2026, Demo Hall, Bengaluru, Free.
8. Entrepreneurs Launchpad. Start a Proposal opens the existing entrepreneur registration, or the entrepreneur dashboard when that role is already signed in.
9. Our Promise to Every Woman, stated as principles rather than guarantees.
10. Weave Your Protection Plan, stored under the existing `fdf.protectionPlan` key when preferences connect.
11. Join as a Partner. Register opens the existing profession sheet, including investor registration. There is no public investor directory.
12. Helplines 112 and 1091. The copy says SOS is not active and that the screen does not place a call.
13. Bottom navigation: Home, Services, Bookings, Profile.

There is one hero composition, so there are no carousel dots.

## 6. Evidence

Folder: `docs/qa-evidence/cinematic-mobile-home/`

| File | What the capture shows |
| --- | --- |
| `02-header-hero-services.png` | Header, search, hero, service grid |
| `10-signed-out-home.png` | Same first viewport, signed out |
| `03-featured-services.png` | Filters and the doctor and lawyer cards |
| `04-events.png` | Fitness, Glow Space, and the real event row |
| `05-entrepreneurs-launchpad.png` | Feature cards through the events heading. The scroll stopped above the launchpad. |
| `06-brand-promise.png` | Launchpad and the start of the promise |
| `07-protection-plan.png` | Promise values, protection chips, partner, helplines |
| `08-partner-helplines.png` | Same lower viewport |
| `09-navigation.png` | Services tab. Private investor records are called out as unlisted. |
| `cinematic-homepage-demo.mp4` | About 14 seconds of the running emulator while the page was scrolled |

`01-splash.png` and `11-signed-in-home.png` were not captured. Sign-in was not completed, so the signed-in homepage was not seen.

## 7. What was exercised on this build

| Check | Result |
| --- | --- |
| App launches on emulator-5554 | The homepage is on screen. |
| Services tab | Opens the service grid. Home returns to the homepage. |
| Events row | Loaded from `GET /api/women-events?sort=newest` with `auth: false`. Title, date, venue, and Free match the published record. |
| Android frame stats | `dumpsys gfxinfo` on this debug session: 1632 frames, 48 janky (2.94%), 50th percentile 16ms, 99th percentile 18ms. This is not a Flutter profile-mode DevTools trace. |
| Widths 320–430dp | Not changed on the emulator. Only the Pixel frame was seen. |
| Signed-in header, every shortcut, category taps, chip persistence after restart | Not re-walked on this build. |

No payment and no emergency call were made.

## 8. Remaining differences

- The launchpad uses a photograph and a wine-to-rose panel. It does not have the site’s rocket, because that artwork does not exist as a usable animation file.
- The event photograph is brand imagery, not a photo of the demo workshop.
- The silk drifts. It does not morph its curves the way the site SVG does.
- Shortcut entry, filter changes, and press scale are implemented. They were not each filmed as separate clips.
- Profile-mode frame charts from DevTools were not collected.

## 9. Files

- `mobile/lib/main.dart` — home is `CinematicHomeScreen`.
- `mobile/lib/screens/marketing/cinematic/cinematic_home_screen.dart`
- `mobile/lib/screens/marketing/cinematic/cinematic_silk.dart`
- `mobile/lib/screens/safety/home_screen.dart` — syntax only, so the project compiles. SOS behaviour stays inactive.

The previous homepage files under `mobile/lib/screens/marketing/approved/` were not deleted.
