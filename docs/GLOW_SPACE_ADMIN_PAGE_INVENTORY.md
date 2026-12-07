# Glow Space Admin Module — Complete Page & Route Inventory

Generated: 2026-12-07
Reference Architecture: `src/config/admin-nav.ts`, `src/app/(admin)/admin/[[...slug]]/page.tsx`, `src/components/admin/glow-admin-panels.tsx`, `src/server/services/glow-admin-service.ts`.
Internal Quality Benchmark: Women Doctors Admin (`src/components/admin/doctors/`).

## 1. Existing Routes & Destinations

| # | Route | Nav Label | Current Renderer | Primary Defect / Gap Identified |
|---|---|---|---|---|
| 1 | `/admin/glow-overview` | Overview | `GlowAdminOverview` | Basic KPI grid + 3 flat lists; lacks date-range filtering, refresh/export, revenue/commission charts, verification pipeline chart, appointment analytics, recent decisions/reviews. |
| 2 | `/admin/pending-providers` | Pending Applications | `GlowAdminQueue(PENDING_REVIEW)` | Basic 1-line search + flat table; lacks summary cards, provider type/city/completion/doc filters, sorting, pagination, rich progress bars, avatar initials, and "Review Application" CTA. |
| 3 | `/admin/verified-salons` | Verified Providers | `GlowAdminQueue(APPROVED)` | Same generic table; lacks provider operational stats (services, bookings, ratings), type/city filters, and verification integrity visibility (e.g. demo seeded record at 10% / 0 docs). |
| 4 | `/admin/changes-requested-salons` | Changes Requested | `GlowAdminQueue(CHANGES_REQUESTED)` | Generic queue table; lacks revision tracking columns (requested corrections, resubmission status, reviewer note preview) and polished empty state. |
| 5 | `/admin/rejected-salons` | Rejected Applications | `GlowAdminQueue(REJECTED)` | Generic queue table; lacks rejection reason/date/history prominence and polished empty state. |
| 6 | `/admin/suspended-salons` | Suspended Providers | `GlowAdminQueue(SUSPENDED)` | Generic queue table; lacks suspension reason, restriction summary, and reactivation workflow visibility. |
| 7 | `/admin/glow-application/[id]` | Provider Application Details | `GlowAdminApplication` | Basic card dump; lacks Doctor-grade identity header, organized 10-section profile review tabs/cards, private document preview & secure download UI, status-gated confirmation dialogs, and decision audit history. |
| 8 | `/admin/glow-services` | Services | `GlowAdminCatalog` | **CRITICAL:** Renders identical component & combined content as Packages & Offers; lacks service-specific KPIs, category/provider/status/price filters, sorting, pagination, and preview drawer. |
| 9 | `/admin/glow-packages` | Packages & Offers | `GlowAdminCatalog` | **CRITICAL:** Identical to Services; needs distinct Packages tab + Promotional Offers tab with savings, validity, eligibility, and search/filters. |
| 10 | `/admin/glow-appointments` | Appointments | `GlowAdminAppointments` | Basic table + stacked filter; needs summary KPIs, compact horizontal filter toolbar, booking details drawer/modal, and verification of Studio business name vs owner name. |
| 11 | `/admin/transactions?module=GLOW_SPACE` | Transactions | `AdminTransactionsClient` | Shared admin transactions console (module-filtered). Needs verification for Glow Space financial metrics, sandbox vs live clarity, and Indian currency formatting. |
| 12 | `/admin/commission-management` | Commissions | `AdminCommissionClient` | Shared admin commission console. Needs Glow Space commission overview/configuration verification and historical snapshot preservation. |
| 13 | `/admin/glow-reviews` | Reviews | `GlowAdminReviews` | Minimal single-line empty text (`"No customer reviews submitted yet."`); lacks KPI cards, rating distribution, moderation table/filters, and premium empty state. |

## 2. Nested Views, Drawers & Dialogs Required
- Provider Application Dossier (`/admin/glow-application/[id]`): 10-section profile tabs, private document viewer modal, confirmation dialogs for Approve / Request Changes / Reject / Suspend / Reactivate with mandatory reason validation.
- Service Preview Drawer (`/admin/glow-services`).
- Package & Offer Detail Modal/Drawer (`/admin/glow-packages`).
- Appointment Detail & Lifecycle Drawer (`/admin/glow-appointments`).
- Admin Notifications Bell & Sidebar Pending Badge (`/api/notifications`, `pendingSalons` count).
