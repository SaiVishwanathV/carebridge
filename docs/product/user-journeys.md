# CareBridge — End-to-End User Journeys

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  

---

## 1. Primary Investor Demonstration Journey (12-Step Core Flow)

This end-to-end journey demonstrates the complete CareBridge marketplace, security, verification, booking, observability, and audit pipeline:

| Step | Actor | Action & System Behavior | API Endpoint(s) |
|---|---|---|---|
| **1** | `patient` | **Patient Registers:** Creates account with username, email, password (Argon2id), creates patient profile, medical history, allergies, emergency contact, and service address. Accepts emergency disclaimer & consent. | `POST /api/v1/auth/register`<br>`POST /api/v1/patients` |
| **2** | `independent_nurse` | **Nurse Registers:** Registers as Independent Nurse, fills qualifications (e.g., B.Sc Nursing), State Nursing Council registration number, service areas, pricing, and uploads registration certificate to RustFS. Status = `PENDING_VERIFICATION`. | `POST /api/v1/auth/register`<br>`POST /api/v1/nurses/profile`<br>`POST /api/v1/documents/upload` |
| **3** | `platform_admin` | **Admin Verifies Nurse:** Reviews nurse's uploaded credentials in Admin Verification Queue and approves (`VERIFIED`). Redis marketplace cache is updated/invalidated; audit event `NURSE_VERIFIED` is recorded. | `GET /api/v1/admin/verifications`<br>`PATCH /api/v1/admin/nurses/{id}/verify` |
| **4** | `patient` | **Patient Searches Service:** Searches marketplace for "Post-operative Care" in their city. Served fast from Redis write-through cache; only `VERIFIED` providers appear. | `GET /api/v1/marketplace/search` |
| **5** | `patient` | **Patient Opens Nurse Profile:** Views nurse's verified badge, qualifications, languages, service pricing, and availability. | `GET /api/v1/marketplace/nurses/{id}` |
| **6** | `patient` | **Patient Submits Booking:** Selects service, patient profile, address, date/time, duration, care notes, and submits booking. Booking created in `PENDING` state. | `POST /api/v1/bookings` |
| **7** | `independent_nurse` | **Nurse Receives Request:** Views incoming `PENDING` booking request in Nurse Dashboard with summary care requirements. | `GET /api/v1/bookings` |
| **8** | `independent_nurse` | **Nurse Accepts Booking:** Clicks Accept; backend checks verification status, acquires Redis slot lock, verifies no overlap, transitions `PENDING` -> `ACCEPTED` (-> `PAYMENT_PENDING` / `CONFIRMED` in demo flow). | `PATCH /api/v1/bookings/{id}/accept` |
| **9** | `patient` | **Patient Sees Confirmation:** Patient completes test-mode payment (if enabled) and sees booking status `CONFIRMED` / `ASSIGNED` with nurse details. | `GET /api/v1/bookings/{id}` |
| **10** | `platform_admin` | **Admin Monitors Booking:** Views live booking in Admin Booking Monitor with full status timeline and provider details. | `GET /api/v1/admin/bookings` |
| **11** | `security_audit_admin` | **Audit Dashboard Records Actions:** Opens Auditing Dashboard and inspects immutable audit events (`USER_REGISTERED`, `NURSE_VERIFIED`, `BOOKING_CREATED`, `BOOKING_ACCEPTED`, `BOOKING_CONFIRMED`) with actor, timestamp, and correlation ID. | `GET /api/v1/audit` |
| **12** | `security_audit_admin` / `platform_admin` | **Logging Dashboard Displays Activity:** Opens Logging & Observability Dashboard showing structured JSON logs, HTTP status codes, latencies, correlation IDs, and redacted PII. | `GET /api/v1/logs` |

---

## 2. Agency Onboarding & Nurse Assignment Journey

Demonstrates the hybrid marketplace model where a Nursing Agency fulfills a booking:

1. **Agency Registration:** `agency_owner` registers, creates organization profile, and uploads business & clinical establishment licenses to RustFS (`PENDING_VERIFICATION`).
2. **Admin Verification:** `platform_admin` verifies the agency (`VERIFIED`).
3. **Agency Nurse Onboarding:** `agency_owner` or `agency_staff` adds an agency nurse and uploads their nursing council credentials; `platform_admin` verifies the agency nurse (`VERIFIED`).
4. **Booking Request to Agency:** `patient` searches marketplace, selects the verified Agency, and submits a `PENDING` booking.
5. **Agency Acceptance:** `agency_staff` accepts the booking (`ACCEPTED`) -> `patient` completes payment (`CONFIRMED`).
6. **Agency Nurse Assignment:** `agency_staff` assigns an eligible, verified, non-overlapping nurse from the agency roster (`CONFIRMED` -> `ASSIGNED`).
7. **Care Delivery & Completion:** Assigned nurse starts the visit (`IN_PROGRESS`) and completes it (`COMPLETED`). Agency revenue and commission split are recorded.

---

## 3. Family Caregiver Multi-Patient Journey

1. `family_caregiver` registers an account.
2. Creates two dependent patient profiles (e.g., "Mother — Post-op Care" and "Father — Elderly Care") with relationship metadata and consent records.
3. Switches between dependent profiles on the Patient/Caregiver Dashboard to book separate services, track active nurses, and manage emergency contacts per dependent.

---

## 4. Cancellation, Dispute & Refund Journey

1. `patient` cancels a `CONFIRMED` booking >= 24 hours before start time (`CONFIRMED` -> `CANCELLED`).
2. System evaluates refund policy (100% eligible) and transitions to `REFUND_PENDING` (or `finance_ops_admin` approves refund).
3. Idempotent Razorpay test-mode refund executes -> `REFUNDED`.
4. Both `BOOKING_CANCELLED` and `REFUND_COMPLETED` audit events and credit-note invoice records are stored.
