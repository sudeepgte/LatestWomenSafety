> Historical report. The engine, port, and Prisma version below do not match the latest signoff environment. See `docs/modules/doctors/DATABASE.md`.

# FIGHT D FEAR — WOMEN DOCTORS MODULE
## Database Validation & State Integrity Report

**Database Engine:** PostgreSQL 16  
**ORM:** Prisma ORM v6.5.0  
**Database Name:** `fightdfear`  
**Host:** `127.0.0.1:5432`  
**Validation Date:** 2026-11-27  

---

### Schema Model Integrity Verification

The Women Doctors module relies on tightly coupled relational entities within PostgreSQL:

```
+----------------------------------------------------------------------------------------------------+
|                                    DATABASE ENTITY RELATIONSHIPS                                   |
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [ User ] 1 ─── 1 [ DoctorProfile ] 1 ─── N [ Availability ]                                       |
|     │                      │                                                                       |
|     │ (Member)             │ (Doctor)                                                              |
|     ▼                      ▼                                                                       |
|  [ Booking ] ◄─────────────┘                                                                       |
|     │                                                                                              |
|     ├─── 1 ─── 1 [ Order ] 1 ─── 1 [ Payment ]                                                     |
|     ├─── 1 ─── 1 [ Prescription ]                                                                  |
|     ├─── 1 ─── 1 [ Review ]                                                                        |
|     └─── 1 ─── 1 [ Conversation ] 1 ─── N [ Message ]                                              |
|                                                                                                    |
+----------------------------------------------------------------------------------------------------+
```

---

### Live Record Validation During E2E Execution

#### 1. Doctor Entity Verification
- **Table:** `User` & `DoctorProfile`
- **User ID:** `cmwy96vto0000usccnrdqtnsc`
- **Email:** `ananya.sharma.test@fightdfear.test`
- **Name:** Dr. Ananya Sharma
- **Specialization:** `GYNECOLOGIST`
- **Registration Number:** `MH-12345-MED`
- **Verification Status:** `APPROVED`
- **Consultation Fee:** `500.00`
- **State Validation:** Verified in PostgreSQL with zero orphaned records. Foreign key constraints strictly enforced (`onDelete: Cascade`).

#### 2. Availability Schedule Verification
- **Table:** `Availability`
- **Doctor Profile ID:** `cmwy96vto0000usccnrdqtnsc`
- **Active Schedule:** Monday through Friday, `09:00:00` to `17:00:00`, slot duration `30` minutes.
- **State Validation:** Successfully queried by appointment slot calculation services.

#### 3. Member Entity & Booking Record
- **Table:** `User` (Member) & `Booking`
- **Member ID:** `cmwy9fg61001ausccbb8ua5kt` (`Priya Patel`)
- **Booking ID:** `cmwy9k23...`
- **Status:** `CONFIRMED`
- **Scheduled Time:** `2026-11-30 09:00:00+05:30`
- **State Validation:** Transitioned from `PENDING` to `CONFIRMED` atomically upon payment verification.

#### 4. Financial Records & Commission Breakdown
- **Table:** `Order` & `Payment`
- **Order Amount:** `500.00` INR
- **Payment Status:** `PAID`
- **Provider:** `MOCK`
- **Platform Fee (10%):** `50.00` INR
- **Net Doctor Payout:** `450.00` INR
- **State Validation:** Sum of payments equals order total; balances reconcile across doctor dashboard and platform ledger.

#### 5. Telehealth Chat & Prescription Records
- **Table:** `Conversation`, `Message`, `Prescription`
- **Conversation:** Linked with Doctor `cmwy96vto0000usccnrdqtnsc` and Member `cmwy9fg61001ausccbb8ua5kt`.
- **Messages:** Verified encrypted exchange between patient and doctor.
- **Prescription:** Created with diagnosis, dosages, and instructions; foreign key to `Booking` verified.

#### 6. Reviews & Rating Sync
- **Table:** `Review`
- **Score:** `5` Stars
- **Comment:** "Excellent consultation. Very reassuring and thorough."
- **Doctor Profile Rating:** Calculated aggregate rating `5.0` based on `1` review.
