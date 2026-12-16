# CareBridge — Functional Requirements

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  
**Priority Legend:**
- **P0:** Mandatory for 18 December 2026 (5:00 PM) Investor Demonstration
- **P1:** Important post-demo / near-term production readiness
- **P2:** Future enhancements

---

## Module 1: Authentication and Authorization (`FR-AUTH-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-AUTH-001` | Support user registration with unique username, email, and password hashed using Argon2id. | P0 |
| `FR-AUTH-002` | Support username/email + password login returning short-lived JWT access token and HTTP-only refresh token. | P0 |
| `FR-AUTH-003` | Implement provider-agnostic `IdentityProvider` abstraction decoupling external OAuth identities from application user credentials. | P0 |
| `FR-AUTH-004` | Support Google Sign-In via OpenID Connect (Authorization Code Flow + PKCE, validating issuer, audience, signature, exp, state, nonce). (Integration-ready / live if credentials configured). | P0 |
| `FR-AUTH-005` | Support Apple Sign-In via OpenID Connect (handling private relay emails, ID token validation, callback security). | P1 |
| `FR-AUTH-006` | Support extensible OIDC-compatible identity provider adapters. | P1 |
| `FR-AUTH-007` | Support email verification and mobile OTP/verification workflows. | P1 |
| `FR-AUTH-008` | Support secure password reset and account recovery flows with time-limited single-use tokens. | P0 |
| `FR-AUTH-009` | Implement refresh-token rotation with automatic reuse detection (revoking token family on reuse). | P0 |
| `FR-AUTH-010` | Support active session listing, single-session logout, and "logout from all sessions". | P0 |
| `FR-AUTH-011` | Support admin-triggered account suspension and reactivation, immediately invalidating active sessions. | P0 |
| `FR-AUTH-012` | Enforce Role-Based Access Control (RBAC) and resource-level ownership authorization on every `/api/v1` endpoint. | P0 |
| `FR-AUTH-013` | Support verified account linking between local credentials and external OIDC providers (never auto-linking solely by unverified email match). | P1 |
| `FR-AUTH-014` | Track login history, failed login attempts, login throttling/brute-force protection, and suspicious authentication alerts. | P0 |

---

## Module 2: Patient Management (`FR-PAT-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-PAT-001` | Allow `patient` and `family_caregiver` users to create and manage one or more patient profiles under a single account. | P0 |
| `FR-PAT-002` | Capture caregiver relationship metadata (e.g., self, parent, spouse, child) and explicit consent confirmation. | P0 |
| `FR-PAT-003` | Store patient medical information: allergies, chronic conditions, relevant medical history, mobility status, and blood group. | P0 |
| `FR-PAT-004` | Support multiple emergency contacts per patient profile. | P0 |
| `FR-PAT-005` | Support multiple saved service addresses with geocoded coordinates/city/pincode. | P0 |
| `FR-PAT-006` | Provide patient privacy settings and granular consent management (including DPDPA-aligned consent records). | P1 |
| `FR-PAT-007` | Enforce strict backend authorization restricting medical information access to authorized parties only. | P0 |

---

## Module 3: Independent Nurse Management (`FR-NUR-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-NUR-001` | Allow independent nurses to register and create a professional profile (personal details, bio, languages, experience years). | P0 |
| `FR-NUR-002` | Capture professional qualifications (ANM, GNM, B.Sc Nursing, M.Sc Nursing, ICU/specialty certifications) and specializations. | P0 |
| `FR-NUR-003` | Capture Nursing Council registration number, issuing council, issue date, and expiry date. | P0 |
| `FR-NUR-004` | Allow upload of identity proof, registration certificate, and qualification certificates to RustFS object storage. | P0 |
| `FR-NUR-005` | Configure service areas (cities/zones/radius) and eligible services with custom pricing within catalog bounds. | P0 |
| `FR-NUR-006` | Enforce credential verification workflow (`PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `SUSPENDED`) managed by `platform_admin`. | P0 |
| `FR-NUR-007` | Track credential expiry dates and automatically restrict service eligibility when credentials expire. | P1 |
| `FR-NUR-008` | Restrict nurse's selectable services to those matching their verified qualifications and professional scope. | P0 |

---

## Module 4: Agency Management (`FR-AGY-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-AGY-001` | Allow nursing agency owners to register an organization with legal name, registration number, address, and service areas. | P0 |
| `FR-AGY-002` | Allow upload of business registration and clinical/healthcare agency licensing documents to RustFS. | P0 |
| `FR-AGY-003` | Enforce agency business verification workflow (`PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `SUSPENDED`) by `platform_admin`. | P0 |
| `FR-AGY-004` | Allow `agency_owner` to invite and manage `agency_staff` accounts with tenant isolation (`agencyId`). | P0 |
| `FR-AGY-005` | Allow agency owner/staff to onboard agency nurses, upload nurse credentials, and track verification status. | P0 |
| `FR-AGY-006` | Allow agencies to publish eligible services, set agency pricing, and manage agency availability. | P0 |
| `FR-AGY-007` | Support assigning and replacing eligible verified agency nurses on confirmed bookings (`ASSIGNED`). | P0 |
| `FR-AGY-008` | Provide agency performance and operational reports (utilization, completion rate, revenue). | P1 |

---

## Module 5: Nurse Marketplace (`FR-MKT-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-MKT-001` | Allow users to browse verified Independent Nurses and verified Nursing Agencies in a unified marketplace. | P0 |
| `FR-MKT-002` | Support search by location (city/area/pincode) and specialization/service category. | P0 |
| `FR-MKT-003` | Support filtering by qualification level, years of experience, price range, provider type, and availability. | P1 |
| `FR-MKT-004` | Support sorting by rating, price (low-to-high / high-to-low), and experience. | P1 |
| `FR-MKT-005` | Display detailed provider profiles (nurses and agencies) with clear verification badges and service coverage. | P0 |
| `FR-MKT-006` | Allow side-by-side comparison of selected nurses/agencies. | P1 |
| `FR-MKT-007` | Serve marketplace search and profile reads through Redis write-through caching with invalidation on profile/verification updates. | P0 |

---

## Module 6: Service Catalog (`FR-SVC-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-SVC-001` | Maintain the 10 standardized home-nursing service categories (General Nursing, Elderly Care, Post-op Care, Wound Dressing, Injection & Medication, Mother & Baby, Palliative, Rehab, Long-term, Critical Care). | P0 |
| `FR-SVC-002` | Define per-service metadata: unique service ID, description, required qualifications, eligible provider types, duration options, pricing model, required patient info, restrictions, and professional scope. | P0 |
| `FR-SVC-003` | Enforce prescription attachment requirement for clinical services such as Injection & Medication Assistance. | P0 |
| `FR-SVC-004` | Allow `platform_admin` to create, update, activate, or deactivate service categories. | P0 |

---

## Module 7: Booking Management (`FR-BOOK-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-BOOK-001` | Support booking duration modes: one-time visit, hourly, daily, 24-hour care, and long-term arrangements. | P0 |
| `FR-BOOK-002` | Allow patient/caregiver to submit a booking selecting service, provider, patient profile, service address, date/time, duration, care notes, and document attachments. | P0 |
| `FR-BOOK-003` | Enforce the 12-state Booking State Machine (`PENDING`, `ACCEPTED`, `REJECTED`, `PAYMENT_PENDING`, `CONFIRMED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `DISPUTED`, `REFUND_PENDING`, `REFUNDED`). | P0 |
| `FR-BOOK-004` | Allow verified independent nurse or agency to `ACCEPT` or `REJECT` a `PENDING` booking with reason. | P0 |
| `FR-BOOK-005` | Allow agency to assign (`ASSIGNED`) or replace an eligible verified nurse for a `CONFIRMED` booking. | P0 |
| `FR-BOOK-006` | Prevent double booking, overlapping nurse time slots, duplicate assignments, and unauthorized state transitions using Redis distributed locks + MongoDB atomic checks. | P0 |
| `FR-BOOK-007` | Support booking cancellation and rescheduling with configurable notice-window & refund rules. | P1 |
| `FR-BOOK-008` | Support booking start (`IN_PROGRESS`), completion (`COMPLETED`), and dispute raising (`DISPUTED`). | P0 |
| `FR-BOOK-009` | Maintain complete booking status history with timestamps, actor IDs, and reasons. | P0 |

---

## Module 8: Patient Dashboard (`FR-DASH-PAT-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-DASH-001` | Display patient profile overview, active/upcoming/recent bookings, and booking history. | P0 |
| `FR-DASH-002` | Provide quick service search, saved nurses list, and notifications center. | P1 |
| `FR-DASH-003` | Display payment history, downloadable invoices, submitted reviews, and complaint status. | P1 |

---

## Module 9: Nurse Dashboard (`FR-DASH-NUR-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-DASH-004` | Display verification status, credential expiry alerts, services/pricing config, and availability management. | P0 |
| `FR-DASH-005` | Display incoming booking requests, upcoming appointments, active services, and completed services. | P0 |
| `FR-DASH-006` | Display earnings summary, payout history, patient reviews, and notifications. | P1 |

---

## Module 10: Agency Dashboard (`FR-DASH-AGY-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-DASH-007` | Display organization overview, verification status, staff management, nurse roster, and credential statuses. | P0 |
| `FR-DASH-008` | Display agency services/pricing, incoming booking requests, nurse assignment board, and active booking monitor. | P0 |
| `FR-DASH-009` | Display agency revenue, commission reports, and staff performance metrics. | P1 |

---

## Module 11: Payments (`FR-PAY-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-PAY-001` | Calculate booking cost, applicable taxes, platform commission, and agency/nurse net payout deterministically on the backend. | P0 |
| `FR-PAY-002` | Integrate Razorpay in test mode (clearly labeled as test mode) for online booking payments with idempotency keys. | P1 |
| `FR-PAY-003` | Support booking payment confirmation transitioning `PAYMENT_PENDING` -> `CONFIRMED` (or demo-mode test confirmation where Razorpay sandbox is triggered). | P0 |
| `FR-PAY-004` | Never store raw card details or sensitive payment instruments in CareBridge databases. | P0 |
| `FR-PAY-005` | Support transaction history, invoice generation, refund initiation/completion (`REFUND_PENDING` -> `REFUNDED`), and nurse/agency payout tracking. | P1 |

---

## Module 12: Reviews (`FR-REV-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-REV-001` | Allow patients/caregivers to submit star ratings (1–5) and written reviews for nurses and agencies **only** on `COMPLETED` bookings. | P1 |
| `FR-REV-002` | Display verified-booking badges on reviews and aggregate average ratings on provider profiles. | P1 |
| `FR-REV-003` | Support inappropriate review reporting and `platform_admin` moderation (hide/remove with audit log). | P1 |

---

## Module 13: Notifications (`FR-NOTIF-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-NOTIF-001` | Generate in-app notifications for registration, verification decisions, booking requests, acceptance/rejection, nurse assignment, payment, cancellation, completion, refunds, and security alerts. | P1 |
| `FR-NOTIF-002` | Support real-time delivery via Socket.IO (optional) and email/SMS provider adapters (gracefully mocked/logged in local/demo if external keys absent, clearly labeled). | P1 |

---

## Module 14: Administration, Logging & Auditing (`FR-ADM-*`, `FR-LOG-*`, `FR-AUD-*`)

| ID | Requirement | Priority |
|---|---|---|
| `FR-ADM-001` | Provide Platform Admin dashboard with KPIs, pending verifications, booking monitor, and account management. | P0 |
| `FR-ADM-002` | Allow `platform_admin` to verify/reject/suspend nurses, agencies, and agency nurses with mandatory reason codes. | P0 |
| `FR-ADM-003` | Allow `platform_admin` to manage service categories, handle complaints/disputes, moderate reviews, and manage platform settings. | P0 |
| `FR-ADM-004` | Allow `finance_ops_admin` to configure commission rates, manage refunds, and view financial reports. | P1 |
| `FR-LOG-001` | Capture structured JSON operational logs with correlation/request IDs, latency, status codes, module, and redacted PII/PHI. | P0 |
| `FR-LOG-002` | Provide a Logging & Observability Dashboard (`/api/v1/logs`) displaying operational activity, error spikes, and filters. | P0 |
| `FR-AUD-001` | Record immutable, append-only audit events for all security, auth, verification, booking state, assignment, payment, refund, and admin actions. | P0 |
| `FR-AUD-002` | Provide an Auditing Dashboard (`/api/v1/audit`) for `security_audit_admin` (and scoped admins) to search, inspect, and export (P1) audit trails. | P0 |
