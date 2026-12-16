# Subagent Ownership Matrix & Parallel Coordination

Aligned with Part J (Sections 39–41) of `prompt.md`. No subagent may silently modify another subagent's owned module or alter shared contracts (`docs/api/openapi.yaml`, `packages/shared-types/`) without Agent 0 approval.

---

## 1. Subagent Ownership Matrix (Agents 0–10)

| Agent | Role | Scope & Owned Files / Directories | Input Documents | Expected Deliverables | Dependencies | Testing & Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Agent 0** | Principal Architect / Integrator | `docs/architecture/`, `docs/project-management/`, root configs (`package.json`, `tsconfig.base.json`), PR merges | `prompt.md`, all `docs/` | Architecture pack, ADRs, integration plan, final merge gate | None (leads Phase 0–1) | Approves contracts; verifies CI & E2E integration before merge. |
| **Agent 1** | API Contract & Documentation | `docs/api/`, `packages/shared-types/`, `scripts/validate-openapi.*` | PRD, FRS, DB schema | `openapi.yaml` (3.1), endpoint catalog, RFC 9457 error conventions, generated TS types | Agent 0, Agent 3 (schemas) | OpenAPI 3.1 lint passes; 0 contract drift vs generated TS client. |
| **Agent 2** | Authentication & Security | `backend/src/modules/auth/`, `backend/src/middleware/auth.ts`, `backend/src/middleware/rbac.ts` | `openapi.yaml`, `security-architecture.md` | Username/password, Google/Apple OIDC abstraction, sessions, refresh-token rotation, RBAC | Agent 1, Agent 3, Agent 9 (Redis) | Auth/RBAC unit & integration tests; security event emission verified. |
| **Agent 3** | Database & Data Architecture | `docs/database/`, `backend/src/models/`, `backend/src/db/migrations/`, `backend/src/db/seed/` | PRD, FRS, `prompt.md` Part D | MongoDB collection schemas, Mongoose models, indexes, seed data | Agent 0 | Schema validation tests, index creation & seed script pass. |
| **Agent 4** | Core Backend & Marketplace | `backend/src/modules/patients/`, `nurses/`, `agencies/`, `services/`, `marketplace/`, `reviews/`, `documents/` | `openapi.yaml`, Mongoose models, RustFS spec | Patient/Nurse/Agency CRUD, marketplace search, Redis write-through cache, RustFS signed URLs | Agent 1, Agent 2, Agent 3, Agent 9 | Module endpoint tests pass; cache fallback & private RustFS verified. |
| **Agent 5** | Booking & Payment Backend | `backend/src/modules/bookings/`, `payments/`, `notifications/`, `complaints/` | `openapi.yaml`, Booking State Machine, Razorpay test spec | Booking state machine, slot concurrency lock, nurse assignment, Razorpay test-mode orders/refunds | Agent 1, Agent 2, Agent 3, Agent 4 | State transition, idempotency, and concurrency tests pass. |
| **Agent 6** | Frontend Patient & Marketplace | `frontend/src/features/auth/`, `patient/`, `marketplace/`, `booking/` | `design-system.md`, `design-schema.md`, generated API client | `PAT-01`–`PAT-23` screens, React Hook Form + Zod, TanStack Query integration | Agent 1 (client), Agent 4, Agent 5 | Component & integration tests pass; responsive & WCAG 2.1 AA checks. |
| **Agent 7** | Frontend Nurse & Agency | `frontend/src/features/nurse/`, `agency/` | `design-system.md`, `design-schema.md`, generated API client | `NRS-01`–`NRS-18` & `AGN-01`–`AGN-15` screens, signed-URL doc upload, availability & assignment | Agent 1 (client), Agent 4, Agent 5 | Component & workflow tests pass; zero unverified nurse publishing. |
| **Agent 8** | Admin, Logging & Audit | `backend/src/modules/admin/`, `logs/`, `audit/`, `health/`; `frontend/src/features/admin/` | `openapi.yaml`, `logging.md`, `auditing.md`, `ADM-01`–`ADM-20` | Admin APIs, redacted structured logs, hash-chained audit logs, `ADM-01`–`ADM-20` dashboards | Agent 1, Agent 2, Agent 3 | Audit integrity & PII-redaction tests pass; admin dashboards verified. |
| **Agent 9** | Infrastructure & DevOps | `docker/`, `docker-compose.yml`, `nginx/`, `.env.example`, `docs/operations/` | `deployment-architecture.md`, `prompt.md` Part M | Dockerfiles, Compose (Frontend, Backend, Mongo, Redis, RustFS, Nginx), health checks, volumes | Agent 0 | `docker compose up` healthy; persistence across restart verified. |
| **Agent 10** | Independent QA & Test Automation | `tests/` (contract, integration, security, E2E), `docs/testing/` | `openapi.yaml`, `endpoint-test-matrix.md` | 20-case endpoint matrix execution, OpenAPI conformance, Playwright E2E, defect reports | Agents 2, 4, 5, 6, 7, 8, 9 | Independent verification of all P0 endpoints & 12-step demo flow. |

---

## 2. Branch & Merge Strategy

1. **Protected Branches:**
   - `main`: Production/demo-ready branch. Only Agent 0 merges from `develop` after Phase 6–8 gates pass.
   - `develop`: Integration branch for verified module PRs.
2. **Agent Feature Branches:**
   - Naming convention: `agent-<id>/<scope>` (e.g., `agent-2/auth-oidc`, `agent-5/booking-state-machine`, `agent-6/patient-portal`).
3. **Merge Rules:**
   - Every PR requires: (a) green CI (TypeScript typecheck, lint, OpenAPI validation, unit/endpoint tests), (b) zero edits outside the agent's owned paths, and (c) Agent 0 + Agent 10 sign-off for contract-touching modules.
   - Shared contract changes (`docs/api/openapi.yaml`) must be proposed via PR to Agent 0 & Agent 1 first, then regenerated into `packages/shared-types/` before downstream agents rebase.
4. **Environment Note:**
   - If the execution environment does not support true concurrent multi-branch workspaces, workstreams execute sequentially in isolated commits/branches under the same ownership boundaries, and parallel execution is never falsely claimed.
