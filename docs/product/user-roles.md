# CareBridge — Stakeholder and User Roles Specification

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  
**Authorization Principle:** Least-Privilege RBAC + Resource-Level Ownership Enforcement (Backend-Enforced)

---

## 1. Overview

CareBridge defines **8 distinct user roles**. Every API endpoint under `/api/v1` enforces both:
1. **Role-Based Access Control (RBAC):** Does the authenticated user's role hold the required permission?
2. **Resource-Level Authorization:** Does the user own or have an authorized relationship to the specific resource (e.g., patient profile, booking, agency roster, payout)?

Frontend UI hiding of buttons or routes is strictly a UX convenience and never a security boundary.

---

## 2. Role Definitions

### 2.1 `patient` — Patient / Customer
- **Objectives:** Find trustworthy, verified home-nursing care; book services safely; manage personal and family medical profiles; pay transparently; track care delivery.
- **Responsibilities:** Provide accurate medical history, allergies, service addresses, and valid prescriptions (where required); honor confirmed bookings or cancel within policy; submit honest reviews.
- **Available Operations:**
  - Register/login (password, Google OIDC, Apple OIDC), manage sessions, link OAuth accounts.
  - Create/update/delete own patient profiles, emergency contacts, and service addresses.
  - Manage privacy settings and explicit data-sharing consent.
  - Search/filter/compare verified nurses and agencies.
  - Create bookings, upload care documents/prescriptions, complete payments, cancel/reschedule/dispute bookings.
  - Save favorite nurses, view payment history/invoices, submit verified reviews and complaints.
- **Restrictions:** Cannot view other users' patient profiles or medical data; cannot accept bookings; cannot verify providers; cannot access admin, logging, or audit dashboards.
- **Dashboard Requirements:** Profile overview, quick service search, upcoming/active/recent/past bookings, saved nurses, payment history & invoices, notifications, reviews, complaints.
- **Data Access Boundaries:** Strictly scoped to own user account, own/managed patient profiles, own bookings, own payments/invoices, and public verified provider profiles.
- **Security Requirements:** Argon2id password or verified OIDC; email/mobile verification; medical data encrypted at rest; CSRF/cookie/JWT protections; audit logging on profile/consent changes.

---

### 2.2 `family_caregiver` — Family Member / Caregiver
- **Objectives:** Coordinate, book, and monitor home nursing care on behalf of dependent family members (e.g., elderly parents, recovering relatives).
- **Responsibilities:** Maintain accurate dependent patient profiles with documented relationship and consent; serve as primary point of contact for bookings and emergencies.
- **Available Operations:**
  - All `patient` account/auth operations.
  - Create and manage multiple dependent patient profiles under one caregiver account with relationship metadata and consent flags.
  - Search providers, create bookings for any managed patient profile, complete payments, track active care, submit reviews/complaints.
- **Restrictions:** Cannot access patient profiles outside their own managed/consented family group; cannot perform provider or admin actions.
- **Dashboard Requirements:** Multi-patient switcher, per-patient upcoming/active bookings, emergency contacts, payment history, notifications.
- **Data Access Boundaries:** Scoped to own account and explicitly linked/managed patient profiles (`caregiverId === currentUser.id` or explicit `caregiverLinks`).
- **Security Requirements:** Same as `patient`, plus explicit consent/relationship verification on every dependent patient access.

---

### 2.3 `independent_nurse` — Independent Nurse
- **Objectives:** Build an independent home-care practice, get verified, publish eligible services, manage availability and pricing, and receive reliable payouts.
- **Responsibilities:** Submit authentic nursing credentials and government ID; keep licenses current; accept only bookings within verified scope; deliver care professionally; mark arrival/start and completion accurately.
- **Available Operations:**
  - Register/login, manage profile, languages, service areas, bio, and availability calendar.
  - Upload nursing registration, qualification certificates, and ID documents to RustFS.
  - Configure eligible services and pricing (restricted to admin-verified service categories).
  - View incoming booking requests; `ACCEPT` or `REJECT` requests; start (`IN_PROGRESS`) and complete (`COMPLETED`) bookings.
  - View assigned patient's relevant medical info and care documents **only** for active/confirmed bookings.
  - View earnings, payout history, and patient reviews.
- **Restrictions:** Cannot appear in marketplace or accept bookings until `verificationStatus === 'VERIFIED'`; cannot view patient medical records after booking completion/cancellation (except anonymized/summary dispute context); cannot modify platform commission rates or other nurses' profiles.
- **Dashboard Requirements:** Verification status banner, credential expiry alerts, service & pricing manager, availability schedule, booking requests queue, active/upcoming/completed appointments, earnings & payouts, reviews, notifications.
- **Data Access Boundaries:** Own profile/documents/earnings; bookings where `providerId === currentNurse.id`; patient medical/address details only for bookings in `ACCEPTED`, `CONFIRMED`, `ASSIGNED`, `IN_PROGRESS` states.
- **Security Requirements:** Mandatory document verification gate; audit trail on all credential uploads and booking state transitions; strict time-bounded medical data access.

---

### 2.4 `agency_owner` — Nursing Agency Owner
- **Objectives:** Operate a verified nursing agency on CareBridge, onboard qualified nurses, manage service offerings and pricing, fulfill bookings reliably, and track agency revenue and commissions.
- **Responsibilities:** Submit valid business registration and clinical/agency licenses; ensure all agency nurses hold valid verified credentials; oversee staff and service quality; manage agency payouts.
- **Available Operations:**
  - Register agency organization, upload business/licensing documents, manage agency profile and service areas.
  - Invite, onboard, and manage `agency_staff` and agency-affiliated nurses (including credential uploads and verification tracking).
  - Configure agency services, pricing, and capacity/availability.
  - Receive booking requests, accept/reject bookings, assign/reassign eligible verified nurses (`ASSIGNED`), monitor live bookings.
  - View agency revenue, commission breakdowns, payout history, and staff performance reports.
- **Restrictions:** Cannot assign an unverified or expired-credential nurse to any booking; cannot access bookings or nurses belonging to other agencies; cannot alter platform-wide commission rules or verify own agency.
- **Dashboard Requirements:** Organization overview & verification status, staff & nurse roster, credential expiry tracker, service/pricing config, booking requests & assignment board, live booking monitor, revenue & commission reports, staff performance.
- **Data Access Boundaries:** Scoped strictly to `agencyId === currentUser.agencyId`; patient medical/address data visible only for active agency bookings (`ACCEPTED` through `IN_PROGRESS`).
- **Security Requirements:** Tenant isolation (`agencyId` enforced on every query); audit logging on staff role changes, nurse assignments, and financial views.

---

### 2.5 `agency_staff` — Agency Administrator / Staff
- **Objectives:** Execute day-to-day agency operations: coordinate bookings, assign qualified nurses, track shift execution, and maintain nurse credential records.
- **Responsibilities:** Respond promptly to booking requests, ensure no double-booked or unqualified nurse assignments, handle nurse replacements if a nurse is unavailable.
- **Available Operations:**
  - View agency profile, nurse roster, and credential statuses.
  - Onboard agency nurses and upload their credential documents for platform verification.
  - Accept/reject incoming agency booking requests; assign or replace eligible verified nurses on `CONFIRMED` bookings.
  - Monitor upcoming and in-progress bookings; coordinate rescheduling/cancellations within policy.
- **Restrictions:** Cannot delete the agency, change agency ownership, modify bank/payout settlement details, or view sensitive owner-only tax/payout configurations (unless explicitly permitted by owner). Cannot access other agencies' data.
- **Dashboard Requirements:** Booking request queue, nurse assignment & availability matrix, nurse credential status list, active shift monitor, notifications.
- **Data Access Boundaries:** Scoped strictly to `agencyId === currentUser.agencyId`; no access to platform-wide data or agency payout bank settings.
- **Security Requirements:** Strict `agencyId` tenant isolation; every assignment/replacement logged in audit trail.

---

### 2.6 `platform_admin` — Platform Administrator
- **Objectives:** Maintain marketplace trust, safety, and operational health by verifying providers, curating the service catalog, monitoring bookings, and resolving complaints.
- **Responsibilities:** Rigorously verify nurse and agency credentials before approval; investigate complaints and disputes fairly; moderate inappropriate reviews; suspend non-compliant accounts.
- **Available Operations:**
  - View platform operational dashboard (bookings, verifications pending, active complaints).
  - Review and `APPROVE` / `REJECT` / `SUSPEND` independent nurse, agency, and agency-nurse verifications (with mandatory reason codes).
  - Manage service categories and qualification rules.
  - Monitor all bookings; intervene in disputes/cancellations/replacements when escalated.
  - Moderate reviews and handle user complaints; suspend or reactivate user accounts.
- **Restrictions:** Cannot directly modify immutable audit logs; cannot alter financial payout ledgers or process bank settlements without `finance_ops_admin` scope; cannot access raw OAuth secrets or password hashes.
- **Dashboard Requirements:** Admin overview KPIs, verification queue, user/nurse/agency management tables, service catalog editor, booking monitor, complaint & dispute queue, review moderation queue.
- **Data Access Boundaries:** Platform-wide read access to operational entities; medical records access restricted to active dispute/safety investigations and logged as a high-sensitivity audit event.
- **Security Requirements:** Mandatory MFA/strong auth policy (recommended), session timeout controls, every admin action (`verify`, `suspend`, `moderate`, `intervene`) captured in the immutable audit log with actor, reason, and before/after state.

---

### 2.7 `finance_ops_admin` — Finance and Operations Administrator
- **Objectives:** Ensure accurate billing, commission calculation, refund execution, and timely payouts to independent nurses and agencies.
- **Responsibilities:** Configure platform commission tiers, reconcile Razorpay transactions, approve/process refunds on cancelled/disputed bookings, execute and audit provider payouts.
- **Available Operations:**
  - View financial dashboard, transaction history, invoices, and reconciliation reports.
  - Configure platform commission rates (global or category/tier-based).
  - Process/approve refunds (`REFUND_PENDING` -> `REFUNDED`) via idempotent Razorpay API calls.
  - Trigger and track nurse and agency payouts; export financial reports.
- **Restrictions:** Cannot verify clinical credentials, modify patient medical records, alter user passwords/auth settings, or delete/modify audit logs.
- **Dashboard Requirements:** Revenue & GMV summary, commission configuration panel, transaction & invoice ledger, refund queue, nurse/agency payout queue, reconciliation reports.
- **Data Access Boundaries:** Access to bookings (financial fields), payments, invoices, refunds, commissions, and payouts; **no access** to patient clinical medical history or uploaded prescriptions.
- **Security Requirements:** Idempotency keys mandatory on all refund/payout mutations; dual-check/audit logging on commission changes and refund approvals.

---

### 2.8 `security_audit_admin` — Security and Audit Administrator
- **Objectives:** Safeguard platform integrity, monitor authentication/authorization anomalies, ensure regulatory compliance, and provide verifiable audit trails.
- **Responsibilities:** Monitor failed logins, token-reuse alerts, and suspicious access; review immutable audit logs and structured operational logs; export compliance evidence.
- **Available Operations:**
  - Access the **Auditing Dashboard** (`/api/v1/audit`): search, filter, and inspect all security, verification, booking, financial, and admin audit events.
  - Access the **Logging & Observability Dashboard** (`/api/v1/logs`): inspect structured logs, correlation IDs, error rates, and latency metrics.
  - View user login histories, active sessions, and suspicious auth alerts; trigger emergency session revocation / account security lock.
  - Export audit and compliance reports (P1).
- **Restrictions:** Read-only on business/clinical/financial workflows; **cannot** edit, delete, or truncate audit logs; cannot approve clinical verifications or process refunds.
- **Dashboard Requirements:** Security overview (failed logins, reuse detections, 403 spikes), immutable audit log explorer, operational log & trace explorer, compliance export tools.
- **Data Access Boundaries:** Read-only access to audit trails, operational logs, and security/session metadata; sensitive PII/PHI fields in logs must remain redacted unless explicitly unmasked under logged break-glass procedure.
- **Security Requirements:** Strictest access control; all queries to `/api/v1/audit` and `/api/v1/logs` are themselves audit-logged.
