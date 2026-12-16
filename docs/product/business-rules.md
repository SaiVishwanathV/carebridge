# CareBridge — Business Rules & Booking State Machine

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  

---

## 1. Booking State Machine (12 States)

CareBridge enforces a strict 12-state lifecycle for every booking. All state transitions are executed on the backend inside an atomic/transactional guard with RBAC + ownership verification.

### 1.1 State Definitions

| State | Description |
|---|---|
| `PENDING` | Initial state when patient/caregiver submits a booking request to an Independent Nurse or Nursing Agency. |
| `ACCEPTED` | Provider (Independent Nurse or Agency) has accepted the request and confirmed availability. |
| `REJECTED` | Provider has declined the booking request (terminal state). |
| `PAYMENT_PENDING` | Booking is awaiting online payment completion (Razorpay order created). |
| `CONFIRMED` | Payment is verified/captured (or test-mode confirmed); booking slot is locked. |
| `ASSIGNED` | Specific verified nurse is assigned to the booking (automatic for Independent Nurse on confirmation, or explicit assignment by Agency). |
| `IN_PROGRESS` | Assigned nurse has checked in / started the home care session. |
| `COMPLETED` | Care session has finished and been marked complete (eligible for payout & verified review). |
| `CANCELLED` | Booking cancelled prior to completion by patient, provider, or admin (terminal unless refund triggered). |
| `DISPUTED` | Patient or provider raised a formal dispute on an active or recently completed booking. |
| `REFUND_PENDING` | Refund has been approved/initiated and is awaiting Razorpay settlement. |
| `REFUNDED` | Refund has been successfully settled to the patient (terminal state). |

---

### 1.2 Allowed State Transitions

| From | To | Responsible Role(s) | Preconditions | Side Effects & Notifications | Audit Event |
|---|---|---|---|---|---|
| *(new)* | `PENDING` | `patient`, `family_caregiver` | Valid patient profile, active service, verified provider, valid slot, prescription attached if required. | Acquire Redis slot lock check; create booking; notify provider. | `BOOKING_CREATED` |
| `PENDING` | `ACCEPTED` | `independent_nurse`, `agency_owner`, `agency_staff` | Provider `verificationStatus === 'VERIFIED'`; non-expired credentials; no overlapping confirmed/assigned slot for independent nurse. | Move to `ACCEPTED` (or auto-advance to `PAYMENT_PENDING` if payment required immediately); notify patient. | `BOOKING_ACCEPTED` |
| `PENDING` | `REJECTED` | `independent_nurse`, `agency_owner`, `agency_staff` | Mandatory `rejectionReason` provided. | Release any tentative hold; notify patient. | `BOOKING_REJECTED` |
| `ACCEPTED` | `PAYMENT_PENDING` | System / `patient`, `family_caregiver` | Booking accepted; payment order generated with `Idempotency-Key`. | Create Razorpay test-mode order; set payment expiry TTL. | `PAYMENT_INITIATED` |
| `PAYMENT_PENDING` | `CONFIRMED` | System (Webhook/Verify) / `patient` (Test-mode confirm) | Valid Razorpay signature/payment capture (idempotent). | Lock provider/slot; generate invoice; notify provider & patient. (For Independent Nurse, auto-transitions to `ASSIGNED` with `assignedNurseId = providerId`). | `BOOKING_CONFIRMED` & `PAYMENT_CAPTURED` |
| `CONFIRMED` | `ASSIGNED` | `agency_owner`, `agency_staff`, `platform_admin` (or System for Independent Nurse) | Selected `nurseId` belongs to agency, is `VERIFIED`, has non-expired credentials, matches service qualification scope, and has no overlapping booking. | Set `assignedNurseId`; lock nurse slot in Redis/Mongo; notify patient & assigned nurse. | `NURSE_ASSIGNED` |
| `ASSIGNED` | `IN_PROGRESS` | `independent_nurse`, `agency_owner`, `agency_staff` | Current time within allowed check-in window; booking not cancelled. | Record `startedAt` timestamp; notify patient. | `BOOKING_STARTED` |
| `IN_PROGRESS` | `COMPLETED` | `independent_nurse`, `agency_owner`, `agency_staff`, `platform_admin` | Booking is `IN_PROGRESS`; `startedAt` recorded. | Record `completedAt`; unlock review eligibility; credit pending payout ledger; notify patient. | `BOOKING_COMPLETED` |
| `PENDING` / `ACCEPTED` / `PAYMENT_PENDING` / `CONFIRMED` / `ASSIGNED` | `CANCELLED` | `patient`, `family_caregiver`, `independent_nurse`, `agency_owner`, `agency_staff`, `platform_admin` | Mandatory `cancellationReason`; cannot cancel `IN_PROGRESS` or `COMPLETED` directly (must use `DISPUTED`). | Release nurse slot lock; evaluate refund eligibility; if paid, trigger `REFUND_PENDING` if eligible; notify all parties. | `BOOKING_CANCELLED` |
| `CONFIRMED` / `ASSIGNED` / `IN_PROGRESS` / `COMPLETED` | `DISPUTED` | `patient`, `family_caregiver`, `independent_nurse`, `agency_owner`, `platform_admin` | Mandatory `disputeReason` and evidence/complaint reference. | Freeze pending payout; alert `platform_admin` & `finance_ops_admin`. | `BOOKING_DISPUTED` |
| `CANCELLED` / `DISPUTED` | `REFUND_PENDING` | `finance_ops_admin`, `platform_admin` (escalation), System (auto-refund policy) | Booking has a `CAPTURED` payment and approved refund amount (`<= capturedAmount`). | Initiate idempotent Razorpay refund; notify patient. | `REFUND_INITIATED` |
| `REFUND_PENDING` | `REFUNDED` | System (Webhook) / `finance_ops_admin` | Razorpay refund confirmed. | Update ledger & invoice credit note; notify patient. | `REFUND_COMPLETED` |

---

## 2. Concurrency & Double-Booking Prevention

CareBridge enforces **defense-in-depth** concurrency control:
1. **Redis Distributed Lock:** Before accepting (`ACCEPTED`), confirming (`CONFIRMED`), or assigning (`ASSIGNED`) a nurse for time window `[startTime, endTime]`, the backend acquires a short-TTL Redis lock keyed by `lock:nurse:{nurseId}:slot` (using `SET NX PX`).
2. **MongoDB Atomic Overlap Check:** Inside a MongoDB session/query, verify zero existing bookings for `assignedNurseId === nurseId` in states `['CONFIRMED', 'ASSIGNED', 'IN_PROGRESS']` where `(existing.startTime < new.endTime) AND (existing.endTime > new.startTime)`.
3. **Optimistic Concurrency Control:** Every booking document carries a `__v` / `version` field; state transitions require `version` match so concurrent requests cannot overwrite each other (`409 Conflict` returned on race).
4. **Duplicate Payment Prevention:** Payment creation and verification require an `Idempotency-Key` stored in Redis + MongoDB unique index on `paymentTransactions.idempotencyKey`.
5. **False Completion Prevention:** Only the assigned nurse (or agency/admin escalation) can transition `IN_PROGRESS` -> `COMPLETED`, and only after `IN_PROGRESS` has been recorded.

---

## 3. Commission, Cancellation & Refund Rules

### 3.1 Pricing & Commission Model
- **Subtotal:** Calculated deterministically on the backend from the provider's published service rate × duration/units (never trusted from client payload).
- **Platform Commission:** Configurable percentage (default baseline: **15%** for independent nurses, **12%** for agencies; configurable by `finance_ops_admin`).
- **Agency Commission Split:** Agencies manage their internal nurse split; CareBridge settles `Subtotal - Platform Commission` to the Agency payout ledger.
- **Taxes:** GST/tax line items are computed and displayed transparently on invoices.

### 3.2 Cancellation & Refund Policy
- **Before Payment (`PENDING`, `ACCEPTED`, `PAYMENT_PENDING`):** Free cancellation, no refund needed.
- **Provider Cancellation / No-Show (`CONFIRMED`, `ASSIGNED`):** **100% full refund** to patient + provider reliability score impact + admin alert.
- **Patient Cancellation >= 24 hours before `startTime`:** **100% refund** (minus non-refundable gateway fee if applicable by policy).
- **Patient Cancellation < 24 hours and >= 4 hours before `startTime`:** **50% refund** (50% retained for provider compensation & platform fee).
- **Patient Cancellation < 4 hours before `startTime`:** **No automatic refund** (subject to `platform_admin` / `finance_ops_admin` dispute review for medical emergencies).

---

## 4. Healthcare Safeguards & Legal vs Recommended Distinction

1. **Mandatory Verification Gate (Recommended Safeguard / Professional Compliance):**
   - Only `VERIFIED` independent nurses and `VERIFIED` agencies (assigning `VERIFIED` nurses) may accept or be assigned to bookings.
2. **Scope-of-Practice Matching (Recommended Clinical Safeguard):**
   - High-acuity services (e.g., `critical_care`, `post_op_care`) require matching verified specialty credentials.
3. **Prescription Requirement (Legal Requirement — Drugs and Cosmetics Act, 1940):**
   - Services involving injections or prescription medication administration (`injection_medication`) require a valid medical practitioner's prescription uploaded before booking confirmation/service delivery.
4. **Medical Data Confidentiality (Legal Requirement — DPDPA 2023 & IT Rules 2011):**
   - Patient medical info is encrypted at rest and accessible only to authorized parties during active care windows.
5. **Emergency Service Disclaimer (Recommended Safeguard / Consumer Protection):**
   - CareBridge explicitly states it is not an emergency medical service (112/108).
6. **Verified-Only Reviews (Recommended Trust Safeguard):**
   - Reviews are permitted exclusively for `COMPLETED` bookings.
