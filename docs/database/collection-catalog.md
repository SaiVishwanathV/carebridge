# MongoDB Collection Catalog

## 1. Overview & Classification Framework

This catalog defines all **28 MongoDB collections** for the Home Healthcare Nurse Marketplace platform. Every collection is classified by data sensitivity, retention policy, and access control boundaries.

> [!IMPORTANT]
> **API & Storage Separation**: MongoDB documents are internal persistence models. Public API responses must **never** expose raw Mongoose/MongoDB documents directly; dedicated DTOs and response mappers strip internal fields (`__v`, `passwordHash`, `tokenHash`, `deletedAt`, internal audit metadata).

### Sensitivity Classifications

| Level | Label | Description | Handling Requirements |
| :--- | :--- | :--- | :--- |
| **L1** | `Public` | Non-sensitive catalog & public marketplace summaries | Safe for Redis write-through caching and public read endpoints |
| **L2** | `Internal` | Operational state, non-PII configuration, outbox events | Restricted to authenticated backend services and admin roles |
| **L3** | `Confidential` | Commercial, financial, or private user operational data | RBAC + strict resource ownership / organization scoping |
| **L4** | `Restricted (PII/PHI)` | Personal Identifiable Information, Protected Health Information, KYC/government IDs | Encrypted in transit/at rest, never cached in Redis, masked in logs, explicit audit trail on access |
| **L5** | `Security-Secret` | Password hashes, token hashes, OAuth provider secrets | Write-only or hash-only; never returned in any API response or logged |

---

## 2. Collection Catalog

### Identity, Authentication & Security

#### 1. `Users`
- **Purpose**: Core platform identity record representing a human actor (Patient, Independent Nurse, Agency Admin, Agency Coordinator, Platform Admin, Super Admin). Decoupled from specific OAuth providers.
- **Sensitivity**: `L4 — Restricted (PII)` (email, phone, full name) + `L5 — Security-Secret` (`passwordHash`).
- **Retention**: Retained while account is active. Soft-deleted accounts (`deletedAt`) are anonymized (PII scrubbed) after **90 days**, while retaining immutable `userId` references for financial/audit integrity for **7 years**.
- **Access Restrictions**:
  - Self: Read/update own non-privileged profile fields (`name`, `phone`, `preferredLanguage`).
  - Admin: Read/suspend/verify; cannot read `passwordHash`.
  - Backend Auth Service only: Read/write `passwordHash`, `failedLoginAttempts`, `lockedUntil`.

#### 2. `UserIdentities`
- **Purpose**: Links external OIDC/OAuth2 providers (Google, Apple, future OIDC) to a `Users` record via stable `(provider, providerSubjectId)` pairs. Enables provider-agnostic authentication and explicit account linking.
- **Sensitivity**: `L4 — Restricted (PII)` (provider email, Apple private relay email, subject ID).
- **Retention**: Retained for account lifetime; deleted upon explicit unlink (if another auth method exists) or anonymized with parent `Users` record.
- **Access Restrictions**: Self (view/unlink own linked providers) and Auth Service. Never exposed to other users or agencies.

#### 3. `Sessions`
- **Purpose**: Tracks active authenticated user sessions (device metadata, IP hash, user-agent, last activity, revocation state) to support multi-device management and forced logout.
- **Sensitivity**: `L3 — Confidential` / `L2 — Internal`.
- **Retention**: **TTL 30 days** after `expiresAt` (or immediate revocation flag + 7-day post-revocation audit window).
- **Access Restrictions**: Self (list/revoke own sessions), Security/Admin (revoke compromised sessions), Auth Service.

#### 4. `RefreshTokens`
- **Purpose**: Stores hashed refresh tokens with token-family tracking (`familyId`) for **refresh-token rotation** and **reuse detection** (revoking the entire family on replay).
- **Sensitivity**: `L5 — Security-Secret` (`tokenHash` SHA-256).
- **Retention**: **TTL 7–30 days** (aligned with `expiresAt`; revoked/rotated tokens kept for **48 hours** for reuse detection before TTL expiry).
- **Access Restrictions**: Auth Service only. Never returned in any API response.

#### 5. `LoginSecurityEvents`
- **Purpose**: Records authentication security telemetry: failed logins, lockouts, brute-force/credential-stuffing triggers, password resets, OAuth link/unlink, token reuse detection.
- **Sensitivity**: `L3 — Confidential` (IP address, user-agent, actor metadata).
- **Retention**: **TTL 180 days** in MongoDB; security-critical events also mirrored to `AuditEvents` and archived.
- **Access Restrictions**: Platform Admin / Security Auditor read-only. Append-only at application layer.

---

### Patient & Address Domain

#### 6. `PatientProfiles`
- **Purpose**: Stores patient-specific healthcare context: emergency contacts, blood group, allergies, chronic conditions, mobility notes, and consent flags.
- **Sensitivity**: `L4 — Restricted (PII/PHI)`.
- **Retention**: Retained while active; medical notes anonymized/purged **7 years** after last clinical booking (aligned with Indian healthcare record retention norms, subject to legal verification).
- **Access Restrictions**:
  - Patient (owner): Full read/write.
  - Assigned Nurse / Assigned Agency Coordinator: Read-only **only** during active/upcoming/in-progress bookings (`CONFIRMED`, `ASSIGNED`, `IN_PROGRESS`), logged via `AuditEvents`.
  - Admin: Metadata only unless explicit support/dispute escalation.
  - **Never** cached in Redis.

#### 7. `FamilyMembers`
- **Purpose**: Sub-profiles managed by a primary `PatientProfiles` account for dependents (elderly parents, children, post-op relatives) receiving home care.
- **Sensitivity**: `L4 — Restricted (PII/PHI)`.
- **Retention**: Same as `PatientProfiles` (7 years post-last-booking or soft-delete anonymization).
- **Access Restrictions**: Owning Patient (CRUD); Assigned Nurse/Agency (read-only scoped to active booking for that dependent).

#### 8. `Addresses`
- **Purpose**: Reusable geolocation-enabled service addresses (`GeoJSON Point` for `2dsphere` proximity queries) belonging to patients, nurses, or agencies.
- **Sensitivity**: `L4 — Restricted (PII)` (exact street address, flat number, coordinates).
- **Retention**: Retained while active; soft-deleted on user removal (historical booking address snapshots remain immutable inside `Bookings.serviceAddressSnapshot` for 7 years).
- **Access Restrictions**: Owner (CRUD); Assigned Nurse/Agency receives exact address **only after booking confirmation** (`CONFIRMED`/`ASSIGNED`), while marketplace search uses approximate distance only.

---

### Provider Domain (Nurses & Agencies)

#### 9. `Nurses`
- **Purpose**: Professional profile for both **Independent Nurses** and **Agency-Affiliated Nurses**: registration/license number, qualifications, specializations, years of experience, service radius, hourly/visit rates, verification status, and aggregate rating.
- **Sensitivity**: `L1 — Public` (marketplace summary fields: display name, photo, rating, specializations, city) / `L4 — Restricted (PII)` (license number, Aadhaar/PAN verification refs, bank/payout linkage).
- **Retention**: Retained for platform lifetime; deactivated profiles archived, financial/clinical links retained 7 years.
- **Access Restrictions**:
  - Public/Patients: Read verified public summary fields only.
  - Nurse (owner): Read/update bio, availability, rates; cannot self-approve `verificationStatus`.
  - Agency Admin: Read/manage agency-affiliated nurse assignments.
  - Platform Admin: Full read + verification state transitions.

#### 10. `Agencies`
- **Purpose**: Healthcare agency organization entity: legal name, registration number, GSTIN/PAN references, service areas, verification status, commission tier, and aggregate rating.
- **Sensitivity**: `L1 — Public` (public agency profile) / `L3 — Confidential` (commercial terms, commission rate, payout config).
- **Retention**: Retained for platform lifetime; soft-deleted/suspended agencies retain historical records for 7 years.
- **Access Restrictions**:
  - Public/Patients: Verified public summary only.
  - Agency Admin: Full management of own agency.
  - Agency Coordinator: Read-only agency profile, manage staff/bookings.
  - Platform Admin: Verification, suspension, commission overrides.

#### 11. `AgencyStaff`
- **Purpose**: Membership and role-binding table linking `Users` (coordinators, admins, agency nurses) to an `Agencies` organization with scoped permissions.
- **Sensitivity**: `L3 — Confidential`.
- **Retention**: Retained while employed/affiliated; soft-deleted (`leftAt`) upon removal, preserved for historical assignment audit.
- **Access Restrictions**: Agency Admin (manage own agency staff); Self (read own membership); Platform Admin (read/audit).

#### 12. `Availability`
- **Purpose**: Time-slot and recurring schedule definitions for Independent Nurses and Agency-Affiliated Nurses, including blocked/booked windows to prevent double-booking.
- **Sensitivity**: `L1 — Public` (free/busy summary) / `L2 — Internal` (booking lock references).
- **Retention**: Rolling window; past availability slots older than **90 days** purged or archived.
- **Access Restrictions**: Nurse (own schedule) / Agency Coordinator (own agency nurses' schedules) / Booking Service (transactional slot locking).

---

### Service Catalog

#### 13. `ServiceCategories`
- **Purpose**: Top-level taxonomy of the **10 mandatory home healthcare categories** (General Nursing, Elderly Care, Post-operative Care, Wound Dressing, Injection & Medication Assistance, Mother & Baby Care, Palliative Care, Rehabilitation Assistance, Long-term Patient Care, Critical Patient Care).
- **Sensitivity**: `L1 — Public`.
- **Retention**: Permanent (soft-deactivated via `isActive: false`, never hard-deleted if referenced by `Services`).
- **Access Restrictions**: Public read (cached in Redis); Platform Admin write.

#### 14. `Services`
- **Purpose**: Specific bookable healthcare services under each category, defining required qualifications, eligible provider types (`INDEPENDENT_NURSE`, `AGENCY`), duration, pricing model, required patient info, restrictions, and professional scope.
- **Sensitivity**: `L1 — Public`.
- **Retention**: Permanent (versioned/deactivated via `isActive: false` to preserve historical booking integrity).
- **Access Restrictions**: Public read (cached in Redis); Platform Admin write.

---

### Booking & Fulfillment Domain

#### 15. `Bookings`
- **Purpose**: Authoritative state-machine record for every home healthcare service request, from `PENDING` through `COMPLETED` / `CANCELLED` / `REFUNDED`, including pricing breakdown, clinical intake snapshot, and service address snapshot.
- **Sensitivity**: `L4 — Restricted (PII/PHI)` (patient intake notes, address, clinical context) + `L3 — Confidential` (pricing, commission).
- **Retention**: **7 years** minimum (financial + clinical/legal audit requirement). Soft-delete prohibited for completed/paid bookings.
- **Access Restrictions**:
  - Patient: Read/create/cancel own bookings.
  - Assigned Nurse: Read/accept/reject/start/complete assigned bookings.
  - Assigned Agency: Read/accept/reject/assign-nurse for agency bookings.
  - Platform Admin: Read/dispute-resolution/refund overrides.

#### 16. `BookingAssignments`
- **Purpose**: Tracks nurse assignment history for a booking (especially Agency-dispatched bookings where an agency assigns or reassigns a specific nurse, or when an independent nurse accepts). Enforces single-active-assignment invariant.
- **Sensitivity**: `L3 — Confidential`.
- **Retention**: **7 years** (tied to `Bookings`).
- **Access Restrictions**: Booking Patient (read assigned nurse summary), Assigned Nurse, Agency Coordinator/Admin, Platform Admin.

#### 17. `Reviews`
- **Purpose**: Verified patient ratings and feedback linked strictly to `COMPLETED` bookings (one review per booking), with moderation flags and provider response support.
- **Sensitivity**: `L1 — Public` (published review text/rating) / `L3 — Confidential` (moderation metadata).
- **Retention**: Retained indefinitely unless removed for policy violation (soft-hidden via `moderationStatus`).
- **Access Restrictions**: Public read (published reviews); Booking Patient (create/edit within window); Provider (reply once); Admin (moderate).

---

### Financial Domain

#### 18. `Payments`
- **Purpose**: Tracks payment intents, gateway references (Razorpay/Stripe/UPI), idempotency keys, authorization/capture status, and amounts for a booking.
- **Sensitivity**: `L3 — Confidential` (never stores raw card/CVV/UPI PIN — gateway tokens only).
- **Retention**: **7–10 years** (Indian tax/accounting & RBI/payment compliance).
- **Access Restrictions**: Booking Patient (read own payment status/receipt), Payment Service, Platform Admin (read/refund).

#### 19. `Transactions`
- **Purpose**: Immutable double-entry-style ledger of every financial movement (charges, platform commissions, agency shares, nurse earnings, refunds, payout debits).
- **Sensitivity**: `L3 — Confidential`.
- **Retention**: **7–10 years** (append-only; corrections use reversing entries, never updates/deletes).
- **Access Restrictions**: Financial/Booking Services (append), Platform Admin (read), Provider (read own earnings/settlement lines).

#### 20. `Refunds`
- **Purpose**: Tracks refund requests, cancellation policy calculations, gateway refund IDs, approval state, and completion timestamps.
- **Sensitivity**: `L3 — Confidential`.
- **Retention**: **7–10 years**.
- **Access Restrictions**: Booking Patient (request/read own), Platform Admin (approve/process), Payment Service.

#### 21. `Payouts`
- **Purpose**: Scheduled or manual settlement batches transferring earned balances to Independent Nurses or Agencies, including TDS/commission deductions and bank/UTR reference.
- **Sensitivity**: `L3 — Confidential` / `L4 — Restricted (PII)` (masked bank account last-4).
- **Retention**: **7–10 years**.
- **Access Restrictions**: Recipient Nurse / Agency Admin (read own payouts), Platform Admin (initiate/reconcile).

---

### Verification, Documents & Trust/Safety

#### 22. `Documents`
- **Purpose**: Metadata and ownership index for binary objects stored in **RustFS** private buckets (nurse licenses, IDs, agency registrations, patient prescriptions, invoices, audit archives).
- **Sensitivity**: `L4 — Restricted (PII/PHI)` (KYC & medical attachments) / `L2 — Internal` (invoices/archives).
- **Retention**: Follows parent entity (7 years for KYC/clinical/invoices; soft-deleted files quarantined in RustFS before hard purge).
- **Access Restrictions**: Uploader (owner), Platform Admin (verification), Assigned Nurse (patient booking attachments only during active booking). **Never** expose direct RustFS credentials; issue short-lived presigned URLs after authorization check.

#### 23. `VerificationRecords`
- **Purpose**: Tracks KYC and professional credential verification workflows for Nurses and Agencies (submitted documents, reviewer admin ID, checklist, rejection reasons, expiry/re-verification dates).
- **Sensitivity**: `L4 — Restricted (PII)` / `L3 — Confidential`.
- **Retention**: **7 years** (regulatory proof that only verified professionals were permitted to practice on platform).
- **Access Restrictions**: Applicant Nurse/Agency (read status & rejection reason), Platform Admin (review/approve/reject).

#### 24. `Complaints`
- **Purpose**: Safety incidents, service quality disputes, and escalation tickets raised by patients, nurses, or agencies against a booking or user.
- **Sensitivity**: `L4 — Restricted (PII/PHI)` (may reference clinical/safety incidents).
- **Retention**: **7 years** (legal & safety compliance).
- **Access Restrictions**: Reporter (create/read own), Platform Admin / Trust & Safety (investigate/resolve), Subject (summary notice only).

---

### Communications, Governance, Configuration & Cache Sync

#### 25. `Notifications`
- **Purpose**: In-app, email, SMS, and push notification records and delivery status for booking updates, verification alerts, and payment confirmations.
- **Sensitivity**: `L3 — Confidential` (must not contain raw PHI in push/SMS previews).
- **Retention**: **TTL 90 days** for read/delivered notifications; unread/critical retained up to 180 days.
- **Access Restrictions**: Recipient User (read/mark-read own), Notification Service, Admin (delivery diagnostics).

#### 26. `AuditEvents`
- **Purpose**: Append-only security and business-critical audit trail answering *who, what, which resource, when, context, outcome, before/after diff, and integrity hash chain*.
- **Sensitivity**: `L3 — Confidential` (must **never** copy full PHI/medical records or secrets into `changeMetadata`).
- **Retention**: **1 year hot** in MongoDB + **7 years** archived to RustFS private `audit-archives` bucket.
- **Access Restrictions**: Append-only from backend services using restricted DB role (`insert` only, no `update`/`delete` in app role). Platform Admin / Auditor read-only.
  > [!WARNING]
  > MongoDB collections are not inherently tamper-proof against a DBA with root access. Integrity is strengthened via application-level append-only roles, SHA-256 hash chaining (`previousEventHash` -> `eventHash`), and periodic signed checkpoints exported to RustFS.

#### 27. `PlatformSettings`
- **Purpose**: Versioned global platform configuration: commission rates, cancellation policy windows, GST/tax rates, feature flags, emergency disclaimer text, and maintenance mode.
- **Sensitivity**: `L2 — Internal` (public subset cached in Redis).
- **Retention**: Permanent (versioned history).
- **Access Restrictions**: Platform Super Admin (write), Backend Services (read), Public (non-sensitive policy/disclaimer subset only).

#### 28. `CacheOutboxEvents`
- **Purpose**: Transactional outbox for reliable MongoDB -> Redis write-through cache synchronization and invalidation when Redis is temporarily unavailable or during multi-step mutations.
- **Sensitivity**: `L2 — Internal`.
- **Retention**: **TTL 7 days** after `status: "PROCESSED"` (failed/dead-letter events retained 30 days for ops alerting).
- **Access Restrictions**: Backend Cache Worker & Ops Admin only.
