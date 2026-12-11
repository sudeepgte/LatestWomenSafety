# Fight D Fear — SOS Security & Privacy Report

## 1. Access Control & Authorization Matrix
| Resource / Action | Unauthenticated | Other Member (Non-Owner) | Designated Responder (Pending) | Designated Responder (Accepted) | Session Owner | Admin / Super Admin |
| --- | --- | --- | --- | --- | --- | --- |
| `POST /api/sos/trigger` / `GET /active` | `401` | Own scope only | Own scope only | Own scope only | Allowed | — |
| `GET /api/sos/status/:id` | `401` | `403` | `403` | `403` | Allowed | Use `/api/admin/sos/:id` |
| `POST /api/sos/location/:id` | `401` | `403` | `403` | `403` | Allowed (active only) | `403` |
| `POST /api/sos/cancel/:id` | `401` | `403` | `403` | `403` | Allowed (idempotent) | Audited `/resolve` only |
| `POST /api/sos/:id/proof` | `401` | `403` | `403` | `403` | Allowed | — |
| `GET /api/sos/track/:id` | `401` | `403` | `403` | Allowed | — | — |
| `GET /api/files/:id` (`sos_proof`) | `401` | `403` | `403` | `403` | Allowed | Allowed + `AuditLog` |
| `GET/POST /api/admin/sos*` | `401` | `401`/`403` | `401`/`403` | `401`/`403` | `401`/`403` | Allowed + `AuditLog` |

## 2. Verified Security Controls
- **Coordinate & Timestamp Integrity**: Rejects out-of-range coordinates (`lat` outside `[-90, 90]`, `lng` outside `[-180, 180]`) with `400 INVALID_COORDINATES`. Rejects invalid timestamps (`400`). Stale/offline updates (`isOfflineSync: true` or lower `sequence`/older `recordedAt`) are stored as breadcrumbs without overwriting newer live coordinates.
- **Private Evidence Storage & Magic-Byte Validation**: `sos_proof` uploads are validated in `src/server/services/file-service.ts` (25MB cap, allowed MIME whitelist, ISO BMFF `ftyp` header check for `.mp4`/`.m4a`), stored in `storage/private/<ownerId>/`, and never exposed via public URLs.
- **Audit Logging**: `SOS_TRIGGERED`, `SOS_CANCELLED`, `SOS_RESPONDER_ACCEPTED`, `SOS_RESPONDER_REJECTED`, `SOS_EVIDENCE_UPLOADED`, `ADMIN_SOS_DETAIL_VIEWED`, `ADMIN_SOS_EVIDENCE_ACCESSED`, and `ADMIN_SOS_RESOLVED` are written to `AuditLog`.
- **Honest Delivery Reporting**: SMS and automated WhatsApp Cloud API are unconfigured and explicitly recorded as `SKIPPED_UNCONFIGURED` (`smsConfigured: false`). No fake delivery confirmation is returned.

## 3. Open Retention & Production Security Gaps
1. **Evidence Retention Policy**: No automated TTL deletion job is currently running for `SosEvidence` / `UploadedFile` (`sos_proof`); an explicit legal retention & purge policy must be configured before production launch.
2. **Physical Device Lock-Screen / Background Survival**: Tested only on Android emulator (`emulator-5554`); OEM battery killers and locked-screen mic/camera restrictions require physical device testing.
3. **Production Transport & Redis**: Local QA used `http://10.0.2.2:3000` without Redis; production requires HTTPS (`TLS`) and managed Redis for realtime notifications and email job queues.
