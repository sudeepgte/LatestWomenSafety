# Fight D Fear — SOS API & Architecture Migration Map

## 1. Flutter Mapping
| Original Flutter Component | Current Flutter Implementation | Changes Applied |
| --- | --- | --- |
| `feature_flags.dart` (`sosBackendEnabled = false`) | `mobile/lib/config/feature_flags.dart` | Enabled `sosBackendEnabled = true`. |
| `services/sos_service.dart` | `mobile/lib/services/sos_service.dart` | Optional `latitude`/`longitude` (no fake `0,0`), `recordedAt`, `isOfflineSync`, `queuePendingCancel`/`flushPendingCancels`. |
| `services/offline_location_queue.dart` | `mobile/lib/services/offline_location_queue.dart` | Sends original `recordedAt` timestamp and `isOfflineSync: true`; clears points on ended/400 sessions. |
| `screens/safety/home_screen.dart` | `mobile/lib/screens/safety/home_screen.dart` | 5s countdown copy fix, offline-safe trigger & cancel, manual Call/WhatsApp buttons, delivery status display, SOS History button. |
| *(Missing)* | `mobile/lib/screens/safety/sos_history_screen.dart` | New screen consuming `GET /api/sos/history`. |

## 2. Backend API Mapping (Spring Boot → Next.js)
| Original Spring Boot Endpoint | Next.js Endpoint (`src/server/mobile/handle.ts` / `dispatch.ts`) | Auth & Notes |
| --- | --- | --- |
| `GET /api/sos/active` | `GET /api/sos/active` | Member Bearer token; returns active session via `PublicAlias`. |
| `POST /api/sos/trigger` | `POST /api/sos/trigger` | Member Bearer token; idempotent resume, honest `locationAvailable` and `smsConfigured: false`. |
| `GET /api/sos/status/{sosId}` | `GET /api/sos/status/:sosId` | Owner-only (`403` otherwise); returns contact `deliveryStatus` + `responseStatus`. |
| `POST /api/sos/location/{sosId}` | `POST /api/sos/location/:sosId` | Owner-only; rejects ended sessions (`400`) & invalid coords (`400`), protects against stale overwrites. |
| `POST /api/sos/cancel/{sosId}` | `POST /api/sos/cancel/:sosId` | Owner-only; idempotent termination + notifies in-app responders + `AuditLog`. |
| `GET /api/sos/history` | `GET /api/sos/history` | Owner-only paginated history (`page`, `limit`). |
| `GET /api/sos/incoming` | `GET /api/sos/incoming` | Matched `responderUserId` contacts for active sessions. |
| `POST /api/sos/incoming/{sosId}/respond` | `POST /api/sos/incoming/:sosId/respond` | Designated responder only (`ACCEPT` / `REJECT`). |
| `GET /api/sos/track/{sosId}` | `GET /api/sos/track/:sosId` | Requires `ACCEPTED` responder (`403` otherwise); returns `isStale`. |
| `POST /api/sos/{sosId}/proof` | `POST /api/sos/:sosId/proof` | Owner-only multipart upload (`purpose: "sos_proof"`, 25MB max, private `UploadedFile`). |
| `PUT /api/me/trusted-contacts/{id}` | `PUT /api/me/trusted-contacts/:id` | Restored missing contact update route (`handle.ts`). |
| `GET /api/admin/sos-alerts` | `GET /api/admin/sos` & `/api/admin/sos-alerts` | `ADMIN` / `SUPER_ADMIN` only (`requireAdmin`). |
| *(New)* | `GET /api/admin/sos/:id` | `ADMIN` / `SUPER_ADMIN` only; writes `ADMIN_SOS_DETAIL_VIEWED` audit log. |
| `POST /api/admin/sos/{id}/resolve` | `POST /api/admin/sos/:id/resolve` | `ADMIN` / `SUPER_ADMIN` only; requires 5+ char reason, writes `ADMIN_SOS_RESOLVED`. |

## 3. Database Schema Mapping (`prisma/schema.prisma`)
Migration: `prisma/migrations/20261209183000_add_sos_module/migration.sql`
- `SOSRequest` → `SosSession`
- `LiveLocation` (SOS breadcrumbs) → `SosLocationUpdate`
- `SOSContactResponse` → `SosContactAlert` (separates `responseStatus` from `deliveryStatus` + `deliveryNote`)
- `SOSRequest.audioRecordingPath` / `videoRecordingPath` → `SosEvidence` + `UploadedFile` (`PRIVATE`)
- *(New)* → `SosStatusEvent` (lifecycle state transition audit)
- `NotificationType` → Added `SOS_ALERT` and `SOS_UPDATE` (added to `ALWAYS_IN_APP`).

## 4. Android Permissions & Services
- Permissions retained in `mobile/android/app/src/main/AndroidManifest.xml`: `INTERNET`, `CAMERA`, `RECORD_AUDIO`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`, `WAKE_LOCK`.
- Foreground service: `com.pravera.flutter_foreground_task.service.ForegroundService` (`foregroundServiceType="location"`).
