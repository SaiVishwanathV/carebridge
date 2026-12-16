# Implementation Roadmap (Phases 0–8)

Aligned with Part P & Part R of `prompt.md`.
**Target Milestone:** Investor Demonstration on **18 December 2026, 5:00 PM**.

> **Schedule Reality Note:** Today is 16 December 2026. To hit the 18 December 2026 5:00 PM investor demo with a real, working, Dockerized end-to-end product (no faked functionality), execution strictly prioritizes **P0 features** across Phases 0–8, deferring P1/P2 items until post-demo unless time permits.

---

## 1. Execution Phases & Approval Gates

| Phase | Name | Key Deliverables | Owner(s) | Gate / Exit Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Discovery | PRD, FRS, NFR, Role-Permission Matrix, User Journeys, Business Rules, Assumptions | Agent 0 | Approved scope & P0/P1/P2 classification. |
| **Phase 1** | Architecture | System/Security/Auth/Cache/RustFS/Logging/Audit/Docker Architecture, MongoDB Schemas, ADRs | Agent 0, Agent 3, Agent 9 | Approved architecture pack & ADRs; no microservices. |
| **Phase 2** | Contract First | OpenAPI 3.1 (`openapi.yaml`), Endpoint Catalog, RFC 9457 errors, generated TS types/client | Agent 1, Agent 0 | **Hard Gate:** Frontend & backend coding blocked until OpenAPI 3.1 is approved. |
| **Phase 3** | Design System | `design-tokens.json`, `design-system.md`, `component-inventory.md`, `screen-inventory.md`, `design-schema.md`, Stitch Project `5090749474454084287` | UI/UX Lead / Agent 0 | Approved UI design package & Stitch screens across all 4 roles. |
| **Phase 4** | Parallel Development | Backend modules (Auth, Marketplace, Booking, Admin/Logs/Audit), Frontend portals (Patient, Nurse, Agency, Admin), Docker Compose | Agents 2, 4, 5, 6, 7, 8, 9 | All P0 endpoints & P0 screens implemented against `openapi.yaml`. |
| **Phase 5** | Parallel Testing | 20-case endpoint test matrix execution, OpenAPI conformance, RBAC & concurrency tests | Agent 10 + Backend/Frontend Agents | Every P0 endpoint has automated test evidence & QA sign-off. |
| **Phase 6** | Integration | Merge approved branches into `develop`, resolve contract mismatches, E2E Playwright tests | Agent 0, Agent 10 | 12-step Investor Demo Workflow passes end-to-end. |
| **Phase 7** | Docker & Deployment | Build containers, start Compose stack (Mongo, Redis, RustFS, API, Web, Nginx), verify persistence & health | Agent 9, Agent 10 | `docker compose up` healthy; logs & audit records persisted across restart. |
| **Phase 8** | Investor Readiness | Seed realistic Indian healthcare demo data, verify responsive UI, document known limitations | Agent 0, Agent 10 | **Final Gate (18 Dec 2026, 5:00 PM):** Dry-run of 12-step demo passes cleanly. |

---

## 2. Investor Demonstration Workflow (12-Step P0 Verification)

The following end-to-end scenario (Part P, Section 58) must work live against the Dockerized stack with real MongoDB, Redis, RustFS, logging, and audit records:

1. **Patient registers** (`PAT-02` -> `POST /api/v1/auth/register`).
2. **Nurse registers** (`NRS-01` -> `POST /api/v1/auth/register`) and uploads credentials (`NRS-04` -> RustFS signed URL).
3. **Admin verifies nurse** (`ADM-04` -> `POST /api/v1/admin/verifications/nurses/:nurseId/decision`).
4. **Patient searches for a service** (`PAT-07` / `PAT-08` -> `GET /api/v1/marketplace/providers`).
5. **Patient opens a nurse profile** (`PAT-10` -> `GET /api/v1/marketplace/nurses/:nurseId`).
6. **Patient submits a booking** (`PAT-13` / `PAT-14` -> `POST /api/v1/bookings`).
7. **Nurse receives request** (`NRS-11` -> `GET /api/v1/bookings?role=nurse&status=REQUESTED`).
8. **Nurse accepts booking** (`NRS-11` -> `POST /api/v1/bookings/:id/accept`).
9. **Patient sees confirmation** (`PAT-16` -> `GET /api/v1/bookings/:bookingId`).
10. **Admin monitors the booking** (`ADM-08` -> `GET /api/v1/admin/bookings`).
11. **Audit dashboard records important actions** (`ADM-17` / `ADM-18` -> `GET /api/v1/admin/audit`).
12. **Logging dashboard displays operational activity** (`ADM-16` -> `GET /api/v1/admin/logs`).
*(Plus Agency roster & nurse assignment flow `AGN-06` -> `AGN-12` where feasible.)*
