# CareBridge — Role-Permission Matrix

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  
**Enforcement:** Backend RBAC Middleware + Resource-Level Ownership Middleware  

---

## 1. Legend & Enforcement Rules

- **Y** = Permitted (subject to resource-level ownership/tenant checks where applicable).
- **Y (Scoped)** = Permitted only for resources owned by the user, their managed dependents, their agency (`agencyId`), or active assigned bookings.
- **Y (Audit)** = Permitted with mandatory high-sensitivity audit log entry (e.g., admin viewing medical records during dispute).
- **—** = Denied (`403 Forbidden` returned by backend).

Every permission string uses `<resource>:<action>` format and is mapped directly to OpenAPI 3.1 endpoint security requirements.

---

## 2. Complete Role-Permission Matrix

| Permission | `patient` | `family_caregiver` | `independent_nurse` | `agency_owner` | `agency_staff` | `platform_admin` | `finance_ops_admin` | `security_audit_admin` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Authentication & Sessions** | | | | | | | | |
| `auth:register` | Y | Y | Y | Y | — | — | — | — |
| `auth:login` | Y | Y | Y | Y | Y | Y | Y | Y |
| `auth:session:read_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| `auth:session:revoke_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| `auth:session:revoke_any` | — | — | — | — | — | Y | — | Y |
| `auth:oauth:link_own` | Y | Y | Y | Y | Y | — | — | — |
| `auth:login_history:read_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| `auth:login_history:read_any` | — | — | — | — | — | — | — | Y |
| **User Account Management** | | | | | | | | |
| `user:read_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| `user:update_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| `user:read_any` | — | — | — | — | — | Y | Y (Financial) | Y (Security) |
| `user:suspend` | — | — | — | — | — | Y | — | Y (Security) |
| `user:reactivate` | — | — | — | — | — | Y | — | — |
| **Patient & Medical Profiles** | | | | | | | | |
| `patient:create` | Y (Self) | Y (Dependents) | — | — | — | — | — | — |
| `patient:read_own` | Y | Y | — | — | — | — | — | — |
| `patient:update_own` | Y | Y | — | — | — | — | — | — |
| `patient:medical:read` | Y (Own) | Y (Managed) | Y (Active Booking) | Y (Active Booking) | Y (Active Booking) | Y (Audit) | — | — |
| `patient:medical:write` | Y (Own) | Y (Managed) | — | — | — | — | — | — |
| `patient:consent:manage` | Y (Own) | Y (Managed) | — | — | — | — | — | — |
| **Independent Nurse Management** | | | | | | | | |
| `nurse:profile:create` | — | — | Y | Y (Agency Roster) | Y (Agency Roster) | — | — | — |
| `nurse:profile:update_own` | — | — | Y | Y (Scoped) | Y (Scoped) | — | — | — |
| `nurse:availability:manage` | — | — | Y | Y (Scoped) | Y (Scoped) | — | — | — |
| `nurse:credential:upload` | — | — | Y | Y (Scoped) | Y (Scoped) | — | — | — |
| `nurse:verify` | — | — | — | — | — | Y | — | — |
| `nurse:read_public` | Y | Y | Y | Y | Y | Y | Y | Y |
| `nurse:read_all` | — | — | — | — | — | Y | — | — |
| **Agency Management** | | | | | | | | |
| `agency:create` | — | — | — | Y | — | — | — | — |
| `agency:update_own` | — | — | — | Y (Scoped) | — | — | — | — |
| `agency:staff:manage` | — | — | — | Y (Scoped) | — | — | — | — |
| `agency:nurse:onboard` | — | — | — | Y (Scoped) | Y (Scoped) | — | — | — |
| `agency:nurse:assign` | — | — | — | Y (Scoped) | Y (Scoped) | Y (Escalation) | — | — |
| `agency:verify` | — | — | — | — | — | Y | — | — |
| `agency:read_public` | Y | Y | Y | Y | Y | Y | Y | Y |
| `agency:read_all` | — | — | — | — | — | Y | — | — |
| **Marketplace & Service Catalog** | | | | | | | | |
| `marketplace:search` | Y | Y | Y | Y | Y | Y | Y | Y |
| `service:read` | Y | Y | Y | Y | Y | Y | Y | Y |
| `service:manage` | — | — | — | — | — | Y | — | — |
| `provider_service:manage` | — | — | Y (Own) | Y (Scoped) | Y (Scoped) | — | — | — |
| **Documents (RustFS)** | | | | | | | | |
| `document:upload` | Y (Own) | Y (Managed) | Y (Own) | Y (Scoped) | Y (Scoped) | — | — | — |
| `document:read_own` | Y | Y | Y | Y (Scoped) | Y (Scoped) | — | — | — |
| `document:read_assigned` | — | — | Y (Active Booking) | Y (Active Booking) | Y (Active Booking) | Y (Verification/Audit) | — | — |
| **Bookings** | | | | | | | | |
| `booking:create` | Y | Y | — | — | — | — | — | — |
| `booking:read_own` | Y | Y | Y (Assigned) | Y (Scoped) | Y (Scoped) | — | — | — |
| `booking:read_all` | — | — | — | — | — | Y | Y | Y (Audit) |
| `booking:accept` | — | — | Y (Verified) | Y (Verified) | Y (Verified) | — | — | — |
| `booking:reject` | — | — | Y | Y (Scoped) | Y (Scoped) | — | — | — |
| `booking:start` | — | — | Y (Assigned) | Y (Scoped) | Y (Scoped) | — | — | — |
| `booking:complete` | — | — | Y (Assigned) | Y (Scoped) | Y (Scoped) | Y (Escalation) | — | — |
| `booking:cancel` | Y (Own) | Y (Managed) | Y (Assigned) | Y (Scoped) | Y (Scoped) | Y | — | — |
| `booking:reschedule` | Y (Own) | Y (Managed) | Y (Proposed) | Y (Scoped) | Y (Scoped) | Y | — | — |
| `booking:dispute` | Y (Own) | Y (Managed) | Y (Assigned) | Y (Scoped) | — | Y | — | — |
| **Payments, Commissions & Payouts** | | | | | | | | |
| `payment:initiate` | Y (Own) | Y (Managed) | — | — | — | — | — | — |
| `payment:read_own` | Y | Y | Y (Earnings) | Y (Scoped) | — | — | — | — |
| `payment:read_all` | — | — | — | — | — | Y (Summary) | Y | — |
| `payment:refund` | — | — | — | — | — | Y (Recommend) | Y | — |
| `commission:configure` | — | — | — | — | — | — | Y | — |
| `payout:manage` | — | — | — | — | — | — | Y | — |
| **Reviews & Complaints** | | | | | | | | |
| `review:create` | Y (Completed) | Y (Completed) | — | — | — | — | — | — |
| `review:read` | Y | Y | Y | Y | Y | Y | Y | Y |
| `review:moderate` | — | — | — | — | — | Y | — | — |
| `complaint:create` | Y | Y | Y | Y | Y | — | — | — |
| `complaint:manage` | — | — | — | — | — | Y | — | — |
| **Notifications** | | | | | | | | |
| `notification:read_own` | Y | Y | Y | Y | Y | Y | Y | Y |
| **Logging & Auditing** | | | | | | | | |
| `logs:read` | — | — | — | — | — | Y (Filtered) | — | Y |
| `audit:read` | — | — | — | — | — | Y (Scoped) | Y (Financial) | Y |
| `audit:export` | — | — | — | — | — | — | Y (Financial) | Y |
| `platform:settings:manage` | — | — | — | — | — | Y | — | — |

---

## 3. Resource-Level Authorization Rules

1. **Patient Isolation:** A `patient` or `family_caregiver` can only access `PatientProfile` documents where `ownerUserId === req.user.id` or `caregiverUserIds.includes(req.user.id)`.
2. **Agency Tenant Isolation:** `agency_owner` and `agency_staff` queries MUST always include `agencyId === req.user.agencyId`. Cross-agency reads/writes return `403 Forbidden` (or `404` where existence disclosure is sensitive).
3. **Time-Bounded Medical Access:** A nurse or agency can access `patient.medicalInfo` and booking clinical attachments **only** while the booking is in `ACCEPTED`, `PAYMENT_PENDING`, `CONFIRMED`, `ASSIGNED`, or `IN_PROGRESS` states. Once `COMPLETED`, `CANCELLED`, or `REFUNDED`, clinical details are masked.
4. **Verification Gate:** `independent_nurse` and `agency_owner`/`agency_staff` cannot transition a booking to `ACCEPTED` or `ASSIGNED` unless the provider (and assigned nurse) has `verificationStatus === 'VERIFIED'` and all required credentials are non-expired.
