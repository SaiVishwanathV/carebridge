# Complete Screen Inventory

Total screens: **76** (Patient: 23, Nurse: 18, Agency: 15, Administration: 20).
Priorities align with Part P: **P0** (Mandatory for 18 Dec 2026 investor demo), **P1** (Important, post-P0/optional for initial demo), **P2** (Future enhancements).

---

## 1. Patient Screens (23)

| ID | Screen Name | Role | Route | Priority | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PAT-01` | Landing page | Public / Patient | `/` | P0 | Value proposition, trust badges, service categories preview, quick search CTA. |
| `PAT-02` | Registration | Public / Patient | `/register` | P0 | Patient account creation with username/email/password and consent. |
| `PAT-03` | Login | Public / Patient | `/login` | P0 | Username/password login and OIDC sign-in entry. |
| `PAT-04` | Authentication provider selection | Public / Patient | `/auth/providers` | P0 | Choose Google OIDC, Apple OIDC, or password; shows integration status. |
| `PAT-05` | Onboarding | Patient | `/patient/onboarding` | P0 | Capture address, city, emergency contact, and initial care preferences. |
| `PAT-06` | Dashboard | Patient | `/patient/dashboard` | P0 | Upcoming bookings, quick book CTA, recent activity, verification/profile nudges. |
| `PAT-07` | Service categories | Patient / Public | `/services` | P0 | Browse standardized home nursing service categories (e.g., Post-Op, Elder Care, ICU). |
| `PAT-08` | Nurse marketplace | Patient / Public | `/marketplace` | P0 | Browse verified independent nurses and nursing agencies. |
| `PAT-09` | Search and filtering | Patient / Public | `/marketplace/search` | P1 | Advanced filters (city, specialty, price range, availability, rating, provider type). |
| `PAT-10` | Nurse profile | Patient / Public | `/nurses/:nurseId` | P0 | View nurse bio, verified credentials, services, pricing, availability, and reviews. |
| `PAT-11` | Agency profile | Patient / Public | `/agencies/:agencyId` | P0 | View agency overview, verified license, roster size, services, and reviews. |
| `PAT-12` | Provider comparison | Patient | `/marketplace/compare` | P1 | Side-by-side comparison of 2–3 nurses/agencies on price, experience, and rating. |
| `PAT-13` | Booking | Patient | `/bookings/new` | P0 | Select service, care recipient, date/time slot, address, and clinical notes. |
| `PAT-14` | Booking confirmation | Patient | `/bookings/:bookingId/confirm` | P0 | Review booking summary, fee breakdown, and submit/confirm booking request. |
| `PAT-15` | Payment | Patient | `/bookings/:bookingId/payment` | P1 | Razorpay test-mode checkout (clearly labeled `TEST MODE`) and payment status. |
| `PAT-16` | Booking tracking | Patient | `/bookings/:bookingId` | P0 | Live booking state timeline, assigned nurse details, cancel action, support link. |
| `PAT-17` | Booking history | Patient | `/patient/bookings` | P0 | Paginated list of past and active bookings with status filters. |
| `PAT-18` | Patient profile | Patient | `/patient/profile` | P0 | Manage personal details, primary address, and linked auth providers. |
| `PAT-19` | Family members | Patient | `/patient/family` | P1 | Add/edit/remove care recipients (e.g., parents) for bookings. |
| `PAT-20` | Saved nurses | Patient | `/patient/saved` | P1 | Bookmark and quickly re-book preferred verified nurses. |
| `PAT-21` | Reviews | Patient | `/patient/reviews` | P1 | Submit and manage reviews for completed bookings. |
| `PAT-22` | Notifications | Patient | `/patient/notifications` | P1 | In-app notification center for booking updates and alerts. |
| `PAT-23` | Support and complaints | Patient | `/patient/support` | P1 | Submit complaints/disputes linked to bookings and track resolution. |

---

## 2. Nurse Screens (18)

| ID | Screen Name | Role | Route | Priority | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `NRS-01` | Registration | Public / Nurse | `/nurse/register` | P0 | Independent nurse account registration. |
| `NRS-02` | Login | Public / Nurse | `/nurse/login` | P0 | Nurse portal authentication (redirects to shared `/login` or role-scoped entry). |
| `NRS-03` | Onboarding | Nurse | `/nurse/onboarding` | P0 | Capture INC/SNC registration number, specializations, years of experience, city. |
| `NRS-04` | Document upload | Nurse | `/nurse/documents` | P0 | Upload nursing license, government ID, and degree certificates to RustFS via signed URLs. |
| `NRS-05` | Verification status | Nurse | `/nurse/verification` | P0 | View pending/approved/rejected status and admin review remarks. |
| `NRS-06` | Dashboard | Nurse | `/nurse/dashboard` | P0 | Summary of pending requests, upcoming visits, verification banner, quick stats. |
| `NRS-07` | Profile management | Nurse | `/nurse/profile` | P0 | Edit bio, languages, service radius, and profile photo. |
| `NRS-08` | Service management | Nurse | `/nurse/services` | P0 | Enable/configure eligible nursing services from platform categories. |
| `NRS-09` | Pricing management | Nurse | `/nurse/pricing` | P0 | Set hourly/visit rates per service within platform guardrails. |
| `NRS-10` | Availability calendar | Nurse | `/nurse/availability` | P1 | Configure weekly recurring slots and blocked dates. |
| `NRS-11` | Booking requests | Nurse | `/nurse/requests` | P0 | View incoming booking requests and accept or reject with reason. |
| `NRS-12` | Booking details | Nurse | `/nurse/bookings/:bookingId` | P0 | Full booking details, care recipient notes, state transitions (Start/Complete). |
| `NRS-13` | Upcoming appointments | Nurse | `/nurse/appointments` | P0 | Schedule of accepted/confirmed upcoming home visits. |
| `NRS-14` | Completed services | Nurse | `/nurse/completed` | P1 | Archive of completed visits and visit notes. |
| `NRS-15` | Earnings | Nurse | `/nurse/earnings` | P1 | Summary of gross earnings, platform commission, and net payable. |
| `NRS-16` | Payout history | Nurse | `/nurse/payouts` | P1 | Historical payout settlements and references. |
| `NRS-17` | Reviews | Nurse | `/nurse/reviews` | P1 | View patient ratings and feedback. |
| `NRS-18` | Notifications | Nurse | `/nurse/notifications` | P1 | In-app alerts for new requests, verification updates, and cancellations. |

---

## 3. Agency Screens (15)

| ID | Screen Name | Role | Route | Priority | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AGN-01` | Registration | Public / Agency | `/agency/register` | P0 | Nursing agency organization registration. |
| `AGN-02` | Login | Public / Agency | `/agency/login` | P0 | Agency owner/staff login entry. |
| `AGN-03` | Verification | Agency | `/agency/verification` | P0 | Upload business/clinical establishment licenses and track admin verification. |
| `AGN-04` | Dashboard | Agency | `/agency/dashboard` | P0 | Active bookings, roster utilization, pending assignments, verification status. |
| `AGN-05` | Organization profile | Agency | `/agency/profile` | P0 | Manage agency name, registration details, service cities, and contact info. |
| `AGN-06` | Nurse management | Agency | `/agency/nurses` | P0 | View and manage agency-affiliated nurses and their active/verified status. |
| `AGN-07` | Add nurse | Agency | `/agency/nurses/new` | P0 | Onboard a nurse into the agency roster with credentials. |
| `AGN-08` | Credential management | Agency | `/agency/credentials` | P1 | Track license expiry and credential verification status across agency nurses. |
| `AGN-09` | Service management | Agency | `/agency/services` | P0 | Configure services offered by the agency. |
| `AGN-10` | Pricing | Agency | `/agency/pricing` | P0 | Manage service pricing tiers for agency bookings. |
| `AGN-11` | Booking requests | Agency | `/agency/requests` | P0 | View incoming agency booking requests and accept/reject. |
| `AGN-12` | Nurse assignment | Agency | `/agency/bookings/:bookingId/assign` | P0 | Assign a verified, available agency nurse to an accepted booking. |
| `AGN-13` | Booking monitoring | Agency | `/agency/bookings` | P0 | Monitor all ongoing, upcoming, and completed agency bookings. |
| `AGN-14` | Financial reports | Agency | `/agency/reports` | P1 | Revenue, commission breakdown, and booking volume reports. |
| `AGN-15` | Staff management | Agency | `/agency/staff` | P1 | Manage agency admin/coordinator sub-accounts and roles. |

---

## 4. Administration Screens (20)

| ID | Screen Name | Role | Route | Priority | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ADM-01` | Admin login | Public / Admin | `/admin/login` | P0 | Dedicated high-security login for platform/finance/audit admins. |
| `ADM-02` | Admin dashboard | Admin | `/admin/dashboard` | P0 | Platform KPIs, pending verifications queue, active bookings, system alerts. |
| `ADM-03` | User management | Admin | `/admin/users` | P0 | Search, inspect, suspend, or reactivate user accounts across roles. |
| `ADM-04` | Nurse verification | Admin | `/admin/verifications/nurses` | P0 | Review independent nurse applications, inspect docs, approve/reject. |
| `ADM-05` | Agency verification | Admin | `/admin/verifications/agencies` | P0 | Review agency applications, inspect licenses, approve/reject. |
| `ADM-06` | Credential review | Admin | `/admin/credentials/:documentId` | P0 | Detailed document preview (signed URL) and credential verification decision. |
| `ADM-07` | Service categories | Admin | `/admin/categories` | P0 | Create, update, and activate/deactivate standardized service categories. |
| `ADM-08` | Booking management | Admin | `/admin/bookings` | P0 | Monitor all platform bookings, inspect timeline, intervene on escalations. |
| `ADM-09` | Payment management | Admin | `/admin/payments` | P1 | View payment transactions, statuses, and Razorpay test-mode references. |
| `ADM-10` | Commission management | Admin | `/admin/commissions` | P1 | Configure platform commission rates by service/provider type. |
| `ADM-11` | Refund management | Admin | `/admin/refunds` | P1 | Review and process refund requests for cancelled/disputed bookings. |
| `ADM-12` | Complaint management | Admin | `/admin/complaints` | P1 | Triage, investigate, and resolve patient/provider complaints. |
| `ADM-13` | Review moderation | Admin | `/admin/reviews` | P1 | Moderate flagged reviews for policy compliance. |
| `ADM-14` | Reports | Admin | `/admin/reports` | P1 | Operational and financial summary reports with CSV export. |
| `ADM-15` | Platform settings | Admin | `/admin/settings` | P1 | Feature flags, booking lead-time rules, cancellation window configuration. |
| `ADM-16` | Operational logging dashboard | Admin / Ops | `/admin/logs` | P0 | Search/filter structured operational logs (redacted PII, correlation IDs). |
| `ADM-17` | Audit dashboard | Admin / Audit | `/admin/audit` | P0 | Query immutable-style audit trail of sensitive actions (verifications, bookings, RBAC). |
| `ADM-18` | Audit event detail | Admin / Audit | `/admin/audit/:eventId` | P0 | Inspect full audit event payload, before/after diff, actor, and integrity hash. |
| `ADM-19` | System health dashboard | Admin / Ops | `/admin/health` | P0 | Live container/dependency health (API, MongoDB, Redis, RustFS) & latency. |
| `ADM-20` | Security activity dashboard | Admin / Security | `/admin/security` | P0 | Failed logins, token revocations, OAuth events, rate-limit triggers. |
