# CareBridge — MVP Prioritization & Investor Demonstration Plan

**Product Name:** CareBridge  
**Target Investor Demonstration Deadline:** 18 December 2026, 5:00 PM IST  
**Guiding Principle:** Prioritize a rock-solid, end-to-end working product with real backend persistence, security, and observability over an incomplete collection of advanced features. Never fake functionality; clearly label test-mode external integrations.

---

## 1. Feature Prioritization Matrix

### 1.1 P0 — Mandatory for Investor Demonstration (18 Dec 2026, 5:00 PM)
| Area | P0 Capabilities |
|---|---|
| **Authentication & Security** | Username/password registration & login (Argon2id), JWT access + rotating HTTP-only refresh tokens with reuse detection, password reset, session logout/revoke, RBAC + resource-level ownership enforcement, Google OIDC (live if credentials configured, otherwise clearly labeled integration-ready OAuth flow). |
| **Stakeholder Portals** | Patient/Caregiver registration & profiles (medical info, allergies, addresses), Independent Nurse registration & credential upload (RustFS), Agency registration & license upload (RustFS), Basic Agency nurse onboarding & assignment. |
| **Admin & Verification** | Platform Admin dashboard, nurse & agency verification workflow (`VERIFIED` / `REJECTED`), basic service catalog management, booking monitor, account suspension. |
| **Marketplace & Booking** | Marketplace browsing & search by location/service (Redis write-through cached), verified nurse/agency profile viewing, booking creation, nurse/agency acceptance/rejection, agency nurse assignment, booking status tracking (`PENDING` -> `ACCEPTED` -> `CONFIRMED` -> `ASSIGNED` -> `IN_PROGRESS` -> `COMPLETED` / `CANCELLED`), double-booking prevention. |
| **Contracts & Docs** | Complete Phase 0–3 documentation, OpenAPI 3.1 specification (`/api/v1`), generated TypeScript client, RFC 9457 error handling. |
| **Infrastructure & Observability** | Full Docker Compose stack (Frontend, Backend, MongoDB, Redis, RustFS), structured JSON operational logging + Logging Dashboard (`/api/v1/logs`), immutable audit trail + Auditing Dashboard (`/api/v1/audit`). |
| **UI/UX** | Professional, responsive, accessible React + TypeScript + Tailwind UI with Emergency Service Disclaimer. |

### 1.2 P1 — Important Post-Demo / Production Hardening
- Apple Sign-In OIDC & extensible multi-provider OIDC account linking.
- Email & SMS OTP verification and live Email/SMS notification delivery.
- Advanced marketplace filtering (qualifications, experience, price range, multi-provider comparison).
- Full Razorpay sandbox checkout, webhooks, automated invoices, refunds, and nurse/agency payout settlement reports.
- Verified-booking ratings & written reviews + review moderation.
- In-app real-time notifications (Socket.IO) & interactive nurse availability calendar.
- Automated credential expiry enforcement & alerts.
- Advanced logging filters, audit log export (CSV/JSON), and financial/operational analytics dashboards.

### 1.3 P2 — Future Enhancements
- Live GPS nurse arrival tracking.
- Telehealth / video consultations.
- AI-powered nurse-patient matching recommendations.
- Automated recurring shift scheduling.
- Care subscription plans & corporate/insurance tie-ups.
- Native iOS and Android mobile applications.
- Multi-city automated expansion & advanced ML fraud detection.

---

## 2. Investor Demonstration Checklist (Pre-Demo Verification)

All items below must be verified **before 18 December 2026, 5:00 PM**:

- [ ] **Docker Stack Up:** `docker compose up --build` starts Frontend, Backend, MongoDB, Redis, and RustFS with all health checks passing.
- [ ] **Seeded Reference Data:** 10 standardized service categories seeded; sample admin/audit accounts ready.
- [ ] **Step 1–3 (Onboarding & Verification):** Patient registers; Nurse registers & uploads credential to RustFS; Admin verifies Nurse (`VERIFIED`).
- [ ] **Step 4–5 (Discovery):** Patient searches marketplace (Redis cached) and opens verified Nurse profile.
- [ ] **Step 6–9 (Booking Lifecycle):** Patient submits booking -> Nurse receives & accepts -> Patient sees confirmation (with clearly labeled test-mode payment step if enabled).
- [ ] **Agency Bonus Flow:** Agency accepts a booking and assigns a verified agency nurse (`ASSIGNED`).
- [ ] **Step 10 (Admin Monitor):** Admin views live booking in Admin Booking Monitor.
- [ ] **Step 11–12 (Audit & Logs):** Auditing Dashboard displays `NURSE_VERIFIED`, `BOOKING_CREATED`, `BOOKING_ACCEPTED`; Logging Dashboard displays correlated JSON logs with PII redacted.
- [ ] **Security Proof:** Unverified nurse attempt to accept booking returns `403`; patient attempt to access admin/audit endpoint returns `403`; overlapping booking returns `409 Conflict`.
- [ ] **Honest Labeling:** Any test-mode Razorpay or unconfigured OAuth integration is visibly badged as "Test Mode / Integration Ready".
