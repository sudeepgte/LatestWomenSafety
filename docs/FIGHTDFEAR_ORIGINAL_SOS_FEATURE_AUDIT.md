# Fight D Fear — Original SOS Feature Audit

Audit of the original `FightDFear-main` (Flutter + Spring Boot) SOS implementation and its migration status into `LatestWomenSafety` (Next.js + PostgreSQL + Flutter).

## 1. Original Source Files Inspected
- **Flutter (`mobile/lib/`)**:
  - `services/sos_service.dart`, `services/sos_proof_recorder.dart`, `services/background_location_service.dart`, `services/offline_location_queue.dart`
  - `screens/safety/home_screen.dart`, `screens/safety/contacts_screen.dart`, `screens/safety/sos_partner_track_screen.dart`, `widgets/sos_incoming_watcher.dart`, `screens/user/user_dashboard_screen.dart`
  - `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/kotlin/in/sp/fight_d_fear/MainActivity.kt`
- **Spring Boot (`src/main/java/in/sp/main/`)**:
  - `Controller/SOSRestController.java`, `Controller/SOSAudioController.java`, `Controller/MobileApiController.java`, `Controller/MobileAdminController.java`
  - `Service/SosService.java`, `Service/SosAsyncNotificationService.java`, `Service/SMSService.java`, `Service/EmailService.java`, `Service/WhatsAppService.java`, `Service/PushNotificationService.java`
  - `Entities/SOSRequest.java`, `Entities/SOSContactResponse.java`, `Entities/VolunteerSOSResponse.java`, `Entities/TrustedContact.java`, `Entities/LiveLocation.java`
  - Note: `MobileSOSController.java` did not exist in `FightDFear-main`; `SOSRestController.java` served `/api/sos/*`.

## 2. Feature Classification & Migration Status

| Original Feature | Original Classification | Current Migration Status | Notes & Dependencies |
| --- | --- | --- | --- |
| SOS Trigger, 5s Countdown & Cancellation | Implemented | **Migrated & Verified** | Fixed mismatch where UI copy said 15s while timer ran 5s. Added idempotent resume & offline cancellation queue. |
| Emergency / Trusted Contacts CRUD | Implemented | **Migrated & Verified** | Reuses `TrustedContact` + `MemberProfile` mirror; added missing `PUT /api/me/trusted-contacts/:id`. |
| Background GPS Tracking & Offline Queue | Implemented | **Migrated & Verified** | Uses `flutter_foreground_task` (`foregroundServiceType="location"`) + `geolocator` + `OfflineLocationQueue` with `recordedAt` and `isOfflineSync`. |
| Audio & Video Proof Recording & Upload | Implemented | **Migrated & Verified (API)** | Stored privately via `UploadedFile` (`purpose: "sos_proof"`); requires explicit user Camera + Mic permissions. |
| In-App Responder Alert & Live Tracking | Implemented | **Migrated & Verified** | `SosIncomingWatcher` + `SosPartnerTrackScreen` via `/api/sos/incoming`, `/respond`, and `/track/:id`. |
| SOS History Screen | Backend-only (no UI) | **Restored & Enhanced** | Added `SosHistoryScreen` in Flutter connected to `GET /api/sos/history`. |
| Admin SOS Monitoring & Resolution | Implemented (Backend) | **Migrated & Verified** | Added `/admin/sos` portal with stale-location detection, delivery outcomes, audited evidence links, and explicit resolution. |
| Phone Dialer & WhatsApp Share | Implemented (Auto-dial) | **Migrated (Explicit Manual Action)** | Replaced automatic `tel:100` / WhatsApp launch on trigger with explicit manual action buttons to prevent accidental emergency calls. |
| SMS Alerts (Twilio / Msg91) | External-Service-Dependent | **Unconfigured (`SKIPPED_UNCONFIGURED`)** | No SMS credentials configured; backend honestly reports `smsConfigured: false` and `deliveryStatus: SKIPPED_UNCONFIGURED`. |
| Email Alerts (SMTP) | External-Service-Dependent | **Supported when SMTP configured** | Uses existing `notification-service.ts` + `email-service.ts`; marked `SKIPPED_UNCONFIGURED` when `SMTP_HOST` is unset. |
| WhatsApp Cloud API | External-Service-Dependent | **Unconfigured (`WHATSAPP_LINK` fallback)** | Manual `wa.me` share link generated instead of fake automated delivery. |
| Push Notifications (FCM) | Placeholder (log-only stub) | **Not Migrated** | Original `PushNotificationService.java` only logged payloads; no FCM SDK/credentials exist. |
| Tier-2 Auto-Escalation Job | Placeholder | **Not Migrated** | No scheduled auto-escalation job existed in `FightDFear-main`. |
| Nearby Volunteer Alerts (Flutter) | Partially Implemented (Web-only) | **Deferred** | No Flutter volunteer alert UI existed; `volunteers: []` returned honestly. |
