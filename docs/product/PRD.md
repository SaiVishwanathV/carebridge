# CareBridge — Product Requirements Document (PRD)

**Product Name:** CareBridge  
**Version:** 1.0.0  
**Status:** Phase 0 — Approved Baseline for Architecture & Contract Design  
**API Prefix:** `/api/v1`  
**Target Investor Demo Deadline:** 18 December 2026, 5:00 PM IST  

---

## 1. Executive Summary

**CareBridge** is a commercial-grade Home Healthcare Nurse Marketplace designed to connect patients and their families with verified, qualified nursing professionals and licensed nursing agencies for in-home healthcare services across India.

Unlike generic gig marketplaces, CareBridge is engineered around clinical safety, credential verification, least-privilege medical data protection, concurrency-safe booking workflows, auditable financial transactions, and strict operational observability. The platform operates as a **hybrid marketplace** supporting both **Independent Nurses** and **Nursing Agencies** under a unified discovery, booking, payment, and governance model.

---

## 2. Product Scope

### 2.1 In-Scope Capabilities
1. **Hybrid Marketplace Discovery:** Unified search, filtering, sorting, and comparison across verified Independent Nurses and Nursing Agencies.
2. **Multi-Stakeholder Portals:** Role-specific experiences for Patients/Caregivers, Independent Nurses, Nursing Agency Owners & Staff, Platform Administrators, Finance & Operations Administrators, and Security & Audit Administrators.
3. **Credential & Business Verification:** Mandatory document upload (stored in RustFS object storage), expiry tracking, and admin verification workflows before any provider can accept regulated nursing bookings.
4. **Standardized Service Catalog:** Ten core home-nursing service categories with explicit qualification requirements, eligible provider types, duration models, pricing rules, and clinical scope boundaries.
5. **Concurrency-Safe Booking Engine:** 12-state booking lifecycle (`PENDING` through `COMPLETED`/`REFUNDED`) supporting one-time visits, hourly, daily, 24-hour, and long-term care arrangements, with Redis-backed locking and MongoDB transactional guards against double booking.
6. **Payments, Commissions & Payouts:** Razorpay test-mode integration with idempotent payment processing, automated platform/agency commission calculation, refund workflows, and payout tracking.
7. **Authentication & Authorization:** Username/password (Argon2id), Google OIDC, Apple OIDC, provider-agnostic identity linking, refresh-token rotation with reuse detection, and backend-enforced RBAC + resource-level authorization.
8. **Observability & Auditability:** Structured operational logging dashboard (`/api/v1/logs`) and immutable/tamper-evident security & compliance audit dashboard (`/api/v1/audit`).

### 2.2 Out-of-Scope (Explicitly Deferred or Excluded)
- **Emergency Medical Response:** CareBridge is **not** an ambulance, emergency trauma, or 108/112 replacement service.
- **Clinical Diagnosis & Prescribing:** Nurses operate strictly within their registered nursing scope of practice; the platform does not provide physician tele-diagnosis or e-prescriptions in MVP.
- **P2 Future Enhancements (Post-Demo):** Live GPS tracking, video consultations, AI-driven nurse matching, automated shift scheduling, subscription plans, native iOS/Android apps, and multi-city automated expansion (see [mvp-prioritization.md](file:///d:/New%20folder/docs/product/mvp-prioritization.md)).

---

## 3. Stakeholders

CareBridge defines eight distinct stakeholder roles (detailed in [user-roles.md](file:///d:/New%20folder/docs/product/user-roles.md)):

| # | Role Identifier | Stakeholder | Primary Purpose |
|---|---|---|---|
| 1 | `patient` | Patient / Customer | Register, manage medical profile & addresses, search providers, book care, pay, review. |
| 2 | `family_caregiver` | Family Member / Caregiver | Manage dependent patient profiles, book and monitor care on behalf of a patient with explicit consent. |
| 3 | `independent_nurse` | Independent Nurse | Register individually, submit credentials for verification, publish services/pricing/availability, accept & deliver bookings. |
| 4 | `agency_owner` | Nursing Agency Owner | Register organization, submit business licenses, manage agency staff & nurses, configure services/pricing, oversee financials. |
| 5 | `agency_staff` | Agency Administrator / Staff | Handle day-to-day agency operations: nurse onboarding, booking acceptance, nurse assignment, and shift monitoring. |
| 6 | `platform_admin` | Platform Administrator | Verify nurses and agencies, manage service catalog, monitor bookings, moderate reviews, handle complaints, suspend accounts. |
| 7 | `finance_ops_admin` | Finance & Operations Admin | Configure platform commissions, oversee Razorpay transactions, process refunds, manage nurse/agency payouts, generate financial reports. |
| 8 | `security_audit_admin` | Security & Audit Admin | Inspect immutable audit trails, review operational logs, investigate suspicious auth/access events, export compliance reports. |

---

## 4. Hybrid Marketplace Model

### 4.1 Independent Nurses
- Register as individual practitioners.
- Submit personal identity, nursing council registration number, educational certificates, and experience history.
- Must achieve `VERIFIED` status from a `platform_admin` before appearing in public marketplace search or accepting bookings.
- Set their own service offerings (within their verified qualification scope), rates, service areas, and availability slots.
- Receive booking requests directly, accept or reject them, and receive payouts net of platform commission.

### 4.2 Nursing Agencies
- Register as a legal business entity with business registration, clinical establishment/agency licenses, and authorized signatory details.
- Must achieve `VERIFIED` status from a `platform_admin` before publishing services or receiving bookings.
- Onboard and manage a roster of agency-affiliated nurses; each assigned nurse must also hold valid, non-expired verified credentials.
- Receive booking requests at the agency level, accept the booking (`ACCEPTED`), confirm payment (`CONFIRMED`), and assign a specific eligible nurse (`ASSIGNED`) from their roster.
- Agency Owner/Staff monitor shift execution, replacement requests, and agency-level revenue/commission splits.

### 4.3 Patients & Family Caregivers
- A single user account can maintain multiple patient profiles (e.g., self, elderly parent, post-op spouse) with explicit caregiver relationship and consent records.
- Browse and compare both Independent Nurses and Nursing Agencies side-by-side with clear verification badges, pricing transparency, and verified-booking ratings.

---

## 5. Service Catalog Overview

CareBridge standardizes 10 home-nursing service categories under `/api/v1/services`:

1. **General Nursing** (`general_nursing`) — Vitals monitoring, basic bedside care, hygiene assistance.
2. **Elderly Care** (`elderly_care`) — Geriatric assistance, mobility support, chronic condition monitoring.
3. **Post-operative Care** (`post_op_care`) — Surgical recovery monitoring, drain/catheter care, recovery assistance.
4. **Wound Dressing** (`wound_dressing`) — Sterile dressing changes, diabetic/pressure ulcer care.
5. **Injection and Medication Assistance** (`injection_medication`) — IM/IV/SC injections (with valid prescription), medication administration.
6. **Mother and Baby Care** (`mother_baby_care`) — Postnatal maternal care, newborn care, lactation support.
7. **Palliative Care** (`palliative_care`) — Comfort care, pain management support, end-of-life nursing assistance.
8. **Rehabilitation Assistance** (`rehab_assistance`) — Post-stroke/orthopedic recovery support alongside care plans.
9. **Long-term Patient Care** (`long_term_care`) — Extended multi-week/month home nursing arrangements.
10. **Critical Patient Care** (`critical_care`) — High-dependency/ICU-stepdown home nursing (strictly requires advanced ICU/critical-care verified credentials).

---

## 6. Healthcare Safeguards & Regulatory Considerations (India)

CareBridge operates in the Indian home-healthcare domain. The table below explicitly distinguishes **legal/regulatory requirements requiring formal legal verification** from **recommended platform safeguards** engineered into CareBridge.

### 6.1 Legal & Regulatory Requirements (Require Legal/Compliance Verification)
| Area | Indian Regulatory / Legal Context | CareBridge Implementation & Verification Note |
|---|---|---|
| **Personal & Health Data Privacy** | **Digital Personal Data Protection Act, 2023 (DPDPA 2023)** & **IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011** (medical records/history qualify as Sensitive Personal Data). | Explicit consent capture at profile creation & booking; purpose-limited access; data minimization; right to correction/erasure workflows (subject to statutory retention); encrypted storage. *Legal counsel must validate exact Consent Manager & Data Fiduciary obligations prior to commercial launch.* |
| **Nursing Professional Registration** | **Indian Nursing Council (INC) Act, 1947** / **National Nursing and Midwifery Commission (NNMC) Act, 2023** & **State Nursing Council** registrations (GNM, B.Sc Nursing, M.Sc Nursing, ANM). | Mandatory capture of State/National Nursing Registration Number, issuing council, and expiry/renewal dates. *Automated API verification against state council registries is subject to registry availability; manual admin verification + document audit is enforced in MVP.* |
| **Clinical Establishment & Agency Licensing** | **Clinical Establishments (Registration and Regulation) Act, 2010** (where applicable by state) and state-level Shops & Establishments / home-care agency registrations. | Agencies must upload business registration and applicable health/trade licenses before verification. *Legal team must confirm state-by-state applicability.* |
| **Prescription & Controlled Procedures** | **Drugs and Cosmetics Act, 1940** & **Medical Termination / Narcotic rules**; nurses cannot independently prescribe Schedule H/H1/X drugs. | Injection/IV/medication services require the patient to attach a valid registered medical practitioner's prescription before service delivery. |
| **Financial & Tax Compliance** | **RBI Payment Aggregator guidelines** (via Razorpay), **GST** on platform/agency commissions, **TDS** obligations on provider payouts. | Razorpay test mode in MVP; no raw card storage (PCI-DSS scope minimized); structured invoice & commission ledger. *CA/tax counsel must verify GST/TDS rates per service category.* |

### 6.2 Recommended Platform Safeguards (Engineering & Clinical Governance)
1. **Strict Verification Gate:** Unverified nurses and agencies cannot appear in marketplace search or accept any booking (`403 Forbidden` enforced at backend).
2. **Scope-of-Practice Matching:** Nurses can only offer and be assigned to services matching their verified qualification tier (e.g., `critical_care` requires ICU/critical-care certification).
3. **Credential Expiry Enforcement:** Automated tracking of license/certificate expiry dates; expired credentials automatically suspend service eligibility and block new bookings/assignments.
4. **Least-Privilege Medical Data Access:** Patient medical history, allergies, and prescriptions are visible **only** to the patient/authorized caregiver, the assigned/accepted nurse (for the active booking window), and authorized admins during active dispute/audit investigation.
5. **Verified-Booking-Only Reviews:** Ratings and written reviews can only be submitted for bookings in `COMPLETED` state, preventing fake or astroturfed reviews.
6. **Immutable Financial & Clinical Audit Trail:** Every verification decision, booking state transition, nurse assignment, payment, refund, and medical-record view generates an append-only audit event.

---

## 7. Mandatory Emergency Service Disclaimer

> **CRITICAL DISCLAIMER:** CareBridge is a scheduled home-nursing marketplace and is **NOT** an emergency medical service. In the event of a life-threatening emergency, severe chest pain, breathing difficulty, major trauma, or acute medical crisis, users must immediately contact local emergency services (**112** or **108** in India) or visit the nearest hospital emergency department.

This disclaimer must be prominently displayed:
- During patient registration and onboarding.
- On the Marketplace Search and Service Catalog pages.
- On the Booking Creation & Confirmation screens.
- In the persistent application footer.

---

## 8. Success Criteria for Investor Demo (18 Dec 2026, 5:00 PM)

1. End-to-end working flow across Patient, Independent Nurse, Agency, and Admin portals via `/api/v1` backed by MongoDB, Redis, and RustFS in Docker Compose.
2. Zero mocked production API responses in the core demo path (external payment/OAuth test modes clearly labeled).
3. Live demonstration of backend-enforced RBAC, booking double-booking prevention, verification gating, audit event capture, and operational logging dashboard.
