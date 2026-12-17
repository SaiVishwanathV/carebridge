# CareBridge

CareBridge is a home healthcare nurse marketplace that connects patients and families with verified independent nurses and nursing agencies. It supports provider onboarding and credential review, service discovery, booking and nurse assignment, visit tracking, and test-mode payments.

> **Project status:** MVP / demonstration platform. This software is not an emergency service and does not provide medical diagnosis or prescriptions. See [Known limitations](#known-limitations).

## Features and user workflows

- **Patients and families:** Create an account and patient profile, browse verified providers and services, request a visit, pay in test mode, and follow booking progress.
- **Independent nurses:** Register, submit credentials for review, configure services and availability, accept booking requests, and record visit start/completion.
- **Nursing agencies:** Create an agency profile, submit business documents, manage eligible nurses, accept bookings, and assign a verified nurse to a visit.
- **Platform administration:** Review nurse and agency credentials, manage accounts and services, and monitor bookings and operational activity.
- **Security and operations:** Role-based access controls, protected document storage, rate limiting, structured audit events, and health/readiness endpoints.

Typical booking flow:

```text
Patient requests care
  -> Provider accepts
  -> Agency assigns a nurse (agency bookings only)
  -> Patient completes test-mode payment
  -> Nurse starts the visit
  -> Nurse completes the visit
```

Independent nurses can start an accepted booking without a separate assignment step. Eligible bookings may be cancelled before the visit starts.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand |
| Backend | Node.js 22, TypeScript, Express, Mongoose, Zod |
| Data and infrastructure | MongoDB, Redis, RustFS (S3-compatible storage), Apache Kafka |
| Edge and deployment | Nginx, Docker, Docker Compose |
| Integrations | Google/Apple OIDC (credentials required), Razorpay test-mode workflow, SMTP |
| Tests | Vitest; backend API contract tests use Supertest |

The backend is organized as a modular monolith; the frontend is a separate single-page application. Shared TypeScript types live in `packages/shared-types`.

## System architecture

```mermaid
flowchart LR
    Browser[Browser] --> Nginx[Nginx reverse proxy]
    Nginx -->|SPA assets| Frontend[React + Vite frontend]
    Nginx -->|/api/v1| API[Express TypeScript API]
    API --> Mongo[(MongoDB)]
    API --> Redis[(Redis)]
    API --> Storage[(RustFS object storage)]
    API --> Kafka[(Kafka)]
    Kafka --> Worker[Notification worker]
    Worker --> Mongo
    Worker --> SMTP[SMTP server]
    API -. optional OIDC .-> Identity[Google / Apple]
    API -. test mode .-> Payments[Razorpay]
```

In the Compose stack, Nginx serves the frontend and proxies API requests. MongoDB, Redis, RustFS, Kafka, the API, frontend, and notification worker are separate services; database and cache services are on an internal network.

## Prerequisites

- Node.js 22 and npm for local development.
- Docker with the Compose plugin for the containerized stack.
- Git to clone the repository.

## Setup and environment

1. Copy the environment template:

   ```sh
   cp .env.example .env
   ```

   On PowerShell, use `Copy-Item .env.example .env`.

2. Review `.env`. For local development, set `MONGODB_URI` and `REDIS_URL` to the addresses reachable from your host (the template defaults use Compose service names). Set strong, unique `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values. Leave payment credentials as test placeholders unless using a configured test integration.
3. OAuth sign-in requires valid provider credentials and matching callback/redirect URIs. Email verification and notifications need a reachable SMTP server; the Compose defaults target a local mail catcher on the host at port 1025.
4. Do not commit `.env` or use development/test secrets in production. `.env.example` contains placeholders, not production credentials.

`RUSTFS_PUBLIC_ENDPOINT` is the storage URL used by the browser for presigned uploads/downloads; it may differ from the backend's `RUSTFS_ENDPOINT`. In Compose these are configured separately.

## Run with Docker Compose

From the repository root:

```sh
docker compose up -d --build
```

This builds the frontend and backend images and starts the services defined in `compose.yaml`, including MongoDB, Redis, RustFS, Kafka, the API, notification worker, frontend, and Nginx. The app is served at [http://localhost](http://localhost); the API is routed under `/api/v1`. RustFS ports are exposed at `localhost:9000` and `localhost:9001`; Kafka's host listener is bound to `127.0.0.1:9092`.

Useful Compose commands:

```sh
docker compose ps
docker compose logs -f backend
docker compose down
```

Named volumes retain database, storage, and Kafka data when containers stop. `docker compose down -v` removes those volumes and their data; use with care.

## Run locally

Start the infrastructure dependencies first. The root Compose file includes app services as well as data services; to start the full stack use the Compose instructions above. For running Node services directly on your host, make sure MongoDB, Redis, RustFS, Kafka, and an SMTP catcher are running and configure `.env` with host-accessible URLs.

Install workspace dependencies and build shared types:

```sh
npm install
npm --workspace=packages/shared-types run build
```

In separate terminals, start the API and frontend:

```sh
npm run dev:backend
npm run dev:frontend
```

The frontend runs on `http://localhost:5173` and the API on `http://localhost:4000`. For host-based local development, set `VITE_API_BASE_URL` to `http://localhost:4000/api/v1` before starting Vite (for example, in PowerShell: `$env:VITE_API_BASE_URL = "http://localhost:4000/api/v1"`; in bash: `export VITE_API_BASE_URL=http://localhost:4000/api/v1`). Ensure `FRONTEND_URL=http://localhost:5173` in `.env` so the API allows the local frontend origin. The API health endpoint is `http://localhost:4000/api/v1/health`.

To run the booking notification worker in another terminal:

```sh
npm --workspace=backend run dev:worker
```

Common workspace commands:

```sh
npm run build
npm run typecheck
npm run test:backend
npm run test:frontend
npm run seed
```

## Known limitations

- This is an MVP/demo platform, not a medical provider, emergency response service, or substitute for local emergency services.
- Payments use a test-mode workflow; do not treat it as a production payment integration.
- Provider credential review is a manual administrative workflow. Automated verification against nursing or business registries is not provided.
- OAuth, SMTP/email delivery, and optional external services require valid configuration and may not work with placeholders.
- Real-world clinical, regulatory, tax, payment, privacy, and security readiness requires appropriate professional review before production use.
- Capabilities described in product or architecture planning documents may be planned rather than implemented; rely on the current code and API behavior.

## Screenshots

| Screen | Screenshot |
|---|---|
| Patient marketplace | ![Patient Marketplace](docs/screenshots/marketplace.png) |
| Booking workflow | ![Booking Workflow](docs/screenshots/booking-workflow.png) |
| Nurse / agency dashboard | ![Nurse Dashboard](docs/screenshots/nurse-dashboard.png) |
| Admin verification queue | ![Admin Verification Queue](docs/screenshots/admin-verification.png) |

## AI development experience (Code0)

We used the **Code0 (`frigga.code0`)** VS Code extension throughout development for architecture tracing, automated contract testing, security auditing, frontend component refactoring, and documentation.

### Specific Code0 development tasks

1. **Booking Concurrency & State Machine Analysis (`nurseLock.ts`, `bookings.routes.ts`):**
   - **How Code0 helped:** Traced `assertNurseIsFree()` overlap intervals, `withNurseLock()` MongoDB distributed mutex (`NurseLockModel` with 30s stale lock recovery), and the full booking state machine (`REQUESTED → ACCEPTED → ASSIGNED → IN_PROGRESS → COMPLETED / CANCELLED / REJECTED`), surfacing edge cases such as non-atomic `save()` transitions and lock-owner tokens.
   - **Independent verification:** Reviewed `backend/src/modules/bookings/bookings.routes.ts` and `nurseLock.ts` line-by-line to confirm interval math and lock release logic.
   - **Outcome:** Documented concurrency guarantees and future hardening targets.

2. **API Contract Test Expansion (`backend/tests/api.contract.test.ts`):**
   - **How Code0 helped:** Added 3 new Vitest + Supertest contract tests covering invalid email on `POST /api/v1/auth/forgot-password` (`400 VALIDATION_ERROR`), missing `code`/`token` on `POST /api/v1/auth/reset-password` (`400`), and `GET /api/v1/auth/oauth/google/authorize` returning `200` with `codeChallengeMethod: 'S256'`.
   - **Independent verification:** Ran `npm --workspace=backend run test` and verified all **13/13 tests** passed.
   - **Outcome:** Increased automated regression coverage for password reset and Google OAuth PKCE endpoints.

3. **IDOR & PII Security Audit (`documents.routes.ts`, `admin.routes.ts`):**
   - **How Code0 helped:** Audited document upload/download ownership checks and admin RBAC/log redaction, identifying role-separation improvements (`PLATFORM_ADMIN` vs. `AUDIT_ADMIN` vs. `SECURITY_ADMIN`) and `entityId` ownership verification on upload confirmation.
   - **Independent verification:** Cross-checked `documents.routes.ts` and `admin.routes.ts` route middleware and redaction helpers.
   - **Outcome:** Produced a scoped security remediation plan for least-privilege admin routing and object-key redaction.

4. **Auth UI Accessibility & Error Banner Refactor (`ForgotResetPasswordPage.tsx`, `VerifyEmailPage.tsx`):**
   - **How Code0 helped:** Replaced duplicated inline error markup on both auth pages with the shared `ErrorBanner` component from `frontend/src/components/ui/StateViews.tsx` while preserving accessible `Input` labels and focus rings.
   - **Independent verification:** Ran `npm --workspace=frontend run typecheck` (passed with exit code `0`) and verified both pages render cleanly.
   - **Outcome:** Unified RFC 9457 error presentation across authentication screens.

5. **Repository Documentation (`README.md`):**
   - **How Code0 helped:** Drafted the structured root `README.md` from actual `compose.yaml`, `.env.example`, and `package.json` scripts, including the Mermaid architecture diagram and known limitations.
   - **Independent verification:** Verified all Docker Compose commands, ports, env vars, and workspace scripts against the codebase.
   - **Outcome:** Complete onboarding and submission documentation.
