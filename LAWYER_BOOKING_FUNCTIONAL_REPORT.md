# Fight D Fear — Lawyer Booking & Messaging Functional Report

## 1. End-to-End Functional Flow

### 1.1 Discovery, Filtering & Fee Calculation
- **Service Layer ([src/server/services/lawyer-service.ts](file:///c:/Users/user/Desktop/WomenSafety/src/server/services/lawyer-service.ts)):**
  - `loadLawyers()` computes `practiceAreaCounts` and `totalEligibleLawyers` across approved active advocates.
  - Filters `practiceArea` against both `lawyerProfile.practiceAreas` and `professionalData.practice.areas`.
  - Filters `experienceMin` / `experienceMax`, consultation `mode`, `availableDate`, and `feeMax` (properly converting Rupee filter values such as `2000` to `200000` paise).
  - Supports multi-criteria sorting (`recommended`, `experience-desc`, `experience-asc`, `fee-asc`, `fee-desc`, `availability`, `name-asc`, `rating`).

### 1.2 Booking Creation & Practice Area Persistence
- `bookLawyer()` validates the selected `legalCategory` against the advocate's supported practice areas and records the associated `LegalMatter` case dossier alongside the `Booking` and `PaymentOrder`.
- Pre-selected practice area parameters from the marketplace flow cleanly into `LawyerSlotBooker` (`initialPracticeArea`).
- Booking slot conflicts (`409` / unavailable slot) and unauthenticated attempts (`401`) surface dedicated Fight D Fear modals (`Slot Unavailable` and `Auth Required`).

### 1.3 Checkout, Sandbox Payment & Booking Confirmation Modals
- **Checkout Page ([src/app/(member)/payments/checkout/page.tsx](file:///c:/Users/user/Desktop/WomenSafety/src/app/(member)/payments/checkout/page.tsx)):**
  - Displays consultation summary, payment reference, and handles Payment Success, Payment Failed, and Payment Cancelled modals.
  - On Payment Success for `order.module === "LAWYERS"`, renders both:
    - **Chat With Lawyer** (`/messages?with=${order.booking.providerId}`)
    - **View My Appointment** (`/lawyers/consultations`)
    - **Download Invoice** & **Go to Dashboard**

### 1.4 Strict Chat Gating (Booking Confirmation Required)
- **Backend Enforcement ([src/server/services/chat-service.ts](file:///c:/Users/user/Desktop/WomenSafety/src/server/services/chat-service.ts)):**
  - `openOrCreateLawyerConversation(userId, peerUserId)` verifies an existing `LAWYERS` booking between member and advocate in `["CONFIRMED", "IN_PROGRESS", "COMPLETED"]` before creating or opening the canonical `LAWYER_MEMBER` thread (`subjectId: "${lawyerId}:${memberId}"`).
  - `openOrCreateDoctorConversation()` delegates to `openOrCreateLawyerConversation()` when a `LAWYERS` booking exists.
- **UI Enforcement:**
  - No `Chat With Lawyer` action is exposed on `/lawyers` cards or `/lawyers/view/[id]` before booking.
  - `Chat With Lawyer` appears in the Payment Success modal, Booking Confirmed modal, Member Consultations ([src/app/(member)/lawyers/consultations/page.tsx](file:///c:/Users/user/Desktop/WomenSafety/src/app/(member)/lawyers/consultations/page.tsx)), and Member Dashboard ([src/app/(member)/dashboard/page.tsx](file:///c:/Users/user/Desktop/WomenSafety/src/app/(member)/dashboard/page.tsx)) only for confirmed/active/completed bookings.

### 1.5 Reschedule & Cancellation Modals
- **Reschedule ([src/components/forms/reschedule-button.tsx](file:///c:/Users/user/Desktop/WomenSafety/src/components/forms/reschedule-button.tsx), [src/server/services/booking-service.ts](file:///c:/Users/user/Desktop/WomenSafety/src/server/services/booking-service.ts)):**
  - `RescheduleButton` fetches open slots from `/api/marketplace/providers/${providerId}/slots` and calls `POST /api/bookings/${bookingId}/reschedule`.
  - `rescheduleBooking()` transfers both `paymentOrder` and `legalMatter` (`where: { bookingId: original.id }`) to the new confirmed `Booking` so the practice area and case dossier remain intact.
- **Cancel Confirmation ([src/components/forms/cancel-button.tsx](file:///c:/Users/user/Desktop/WomenSafety/src/components/forms/cancel-button.tsx)):**
  - Replaced native `window.confirm` with the Fight D Fear `"Cancel Appointment?"` modal (`Keep Appointment` / `Confirm Cancellation`) and `"Appointment Cancelled Successfully"` toast.
