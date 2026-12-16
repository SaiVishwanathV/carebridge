# System Architecture — Home Healthcare Nurse Marketplace

## 1. Architectural Overview

The Home Healthcare Nurse Marketplace is designed as a **Modular Monolith** backend paired with a **Single-Page Application (SPA)** frontend, containerized via Docker Compose and backed by MongoDB, Redis, RustFS, and a Grafana/Loki/Alloy observability stack.

```mermaid
flowchart LR
    Client["Web Browser (React + Vite SPA)"] -->|"HTTPS / WSS"| Nginx["Nginx Reverse Proxy"]
    Nginx -->|"Static Assets"| Frontend["Frontend Container"]
    Nginx -->|"/api/v1/* & /socket.io"| Backend["Backend Modular Monolith (Node.js + Express + TS)"]

    Backend -->|"System of Record"| MongoDB[("MongoDB")]
    Backend -->|"Write-Through Cache / Rate Limit / State"| Redis[("Redis")]
    Backend -->|"S3-Compatible Object Storage"| RustFS[("RustFS")]

    Backend -->|"OIDC"| GoogleOIDC["Google OIDC"]
    Backend -->|"OIDC"| AppleOIDC["Apple Sign In OIDC"]
    Backend -->|"Payments (Test Mode)"| Razorpay["Razorpay API"]
    Backend -->|"Geolocation / Distance"| GoogleMaps["Google Maps API"]
    Backend -->|"Transactional Alerts"| EmailSMS["Email / SMS Providers"]

    Backend -->|"Structured JSON Logs / OTel"| Alloy["Grafana Alloy"]
    Alloy --> Loki[("Loki")]
    Loki --> Grafana["Grafana Dashboards"]
```

### Why a Modular Monolith?

1. **Domain Cohesion**: Patient bookings, nurse availability, agency staffing, payments, and audit trails share transactional and referential boundaries. A modular monolith avoids distributed transaction complexity and network serialization overhead.
2. **Contract-First Parallelism**: Clean internal module boundaries allow parallel development across teams/subagents while keeping a single deployable backend unit.
3. **Operational Simplicity**: One backend container, one OpenAPI 3.1 contract, and deterministic local Docker Compose startup.
4. **Evolution Path**: Each domain module owns its service layer, repository/model access, and validation schemas, enabling future extraction only if scaling bottlenecks justify it.

---

## 2. Frontend / Backend Separation

### 2.1 Frontend Architecture
- **Stack**: React, TypeScript (strict mode), Vite, Tailwind CSS, React Router, TanStack Query (server state), Zustand (lightweight client/UI/auth-session state), Axios / OpenAPI-generated client, React Hook Form, Zod, Lucide React.
- **Boundaries**:
  - Feature-based modular directory (`src/features/*`, `src/components/*`, `src/lib/*`).
  - Zero direct database, Redis, or RustFS credential access.
  - All server communication flows through a centralized API client configured against `/api/v1` and generated/validated against `docs/api/openapi.yaml`.
  - Authentication-aware routing and permission-aware UI navigation (strictly UX convenience; backend enforces all authorization).

### 2.2 Backend Architecture
- **Stack**: Node.js LTS, TypeScript (strict mode), Express.js, Mongoose, Redis (`ioredis`), AWS SDK v3 S3 client (targeting RustFS), Pino, OpenTelemetry, Zod, OpenAPI 3.1.
- **Layered Request Pipeline**:
  1. **Ingress & Security Middleware**: Request ID / Trace ID assignment, Helmet headers, CORS, JSON body limits, rate limiting.
  2. **Authentication & Session Middleware**: JWT access token verification, actor context hydration.
  3. **Validation Middleware**: Request params/query/body validation against OpenAPI/Zod schemas.
  4. **Authorization Middleware / Service Guards**: RBAC permission checks, resource ownership, and agency organization boundary enforcement.
  5. **Domain Module Services**: Business logic, MongoDB persistence, Redis write-through updates, audit event emission.
  6. **Centralized Error Handler**: Maps domain/validation errors to the standard API error contract without leaking stack traces or PII/PHI.

---

## 3. Backend Module Inventory

| Module | Responsibility | Primary Data / Integrations |
| :--- | :--- | :--- |
| `auth` | Registration, login, OIDC (Google/Apple/extensible), PKCE, token rotation, sessions, account linking | `User`, `ExternalIdentity`, `Session`, Redis challenges |
| `patients` | Patient profiles, family members/caregivers, permitted medical notes/attachments | `PatientProfile`, `CareRecipient`, RustFS |
| `nurses` | Independent nurse onboarding, credentials, licenses, verification status, availability | `NurseProfile`, `VerificationDocument`, RustFS |
| `agencies` | Agency onboarding, staff/nurses management, org boundaries | `Agency`, `AgencyMember`, `VerificationDocument` |
| `catalog` | Home healthcare service categories, base pricing rules, clinical skill tags | `ServiceCategory`, `ServiceItem`, Redis write-through |
| `marketplace` | Nurse/agency discovery, filtering, geo-radius search, provider comparison | `NurseProfile`, `Agency`, Redis search/summary cache |
| `bookings` | Booking lifecycle state machine, nurse assignment, scheduling, cancellations | `Booking`, `BookingEvent`, Audit |
| `payments` | Razorpay test-mode orders, payment verification, webhooks, refunds, payouts | `Payment`, `Refund`, `Payout`, Razorpay |
| `reviews` | Post-completion ratings and moderated reviews | `Review`, `NurseProfile` aggregates |
| `notifications` | In-app, email, SMS, and optional Socket.IO real-time notifications | `Notification`, Email/SMS providers, Socket.IO |
| `admin` | Verification approvals, user suspension, platform config, operational oversight | `AuditEvent`, `PlatformConfig`, all admin views |
| `storage` | `ObjectStorageService` abstraction over RustFS, presigned URLs, file metadata | `FileObject`, RustFS |
| `cache` | `CacheService` abstraction over Redis, write-through projections, outbox retry | Redis, `CacheSyncOutbox` |
| `audit` | Append-only business audit trail, hash-chaining, integrity checkpoints | `AuditEvent`, `AuditCheckpoint` |

---

## 4. External Integrations

All external integrations are wrapped behind **provider-agnostic interfaces** so credentials, timeouts, retries, and test-mode stubs are isolated from domain logic.

1. **Google OAuth / OpenID Connect**:
   - Authorization Code Flow + PKCE (`S256`), `state`, and `nonce`.
   - Validates `iss`, `aud`, signature via Google JWKS, `exp`, and `nonce`.
2. **Apple Sign In / OpenID Connect**:
   - Authorization Code Flow + PKCE, `state`, `nonce`, and `form_post` callback handling.
   - Supports Apple private relay emails (`@privaterelay.appleid.com`) and first-authorization-only user name capture.
3. **Extensible OIDC Providers**:
   - Generic `OIDCProvider` adapter implementing `IdentityProvider` for future enterprise/health-system IdPs.
4. **Razorpay (Test Mode)**:
   - Server-side order creation (`idempotencyKey` enforced), checkout signature verification (`HMAC-SHA256`), and webhook signature verification.
   - Never trusts client-submitted payment amounts or statuses without server-to-server/signature verification.
5. **Google Maps**:
   - Geocoding patient service addresses and calculating nurse-to-patient travel distance/availability radius.
   - API keys restricted by server IP / API scope and never exposed with unrestricted privileges.
6. **Email & SMS Providers**:
   - Abstracted `NotificationTransport` (`EmailProvider`, `SmsProvider`) for verification codes, booking confirmations, and password resets; uses sandbox/log-sink transports in local dev when credentials are absent.
7. **Socket.IO (Optional Real-Time Notifications)**:
   - Authenticated via short-lived JWT during handshake; scoped to user/agency rooms (`user:<id>`, `agency:<id>`).
   - Uses Redis Pub/Sub adapter when horizontally scaled; falls back gracefully to REST polling if disabled.

---

## 5. Repository Structure

```text
/
├── docs/
│   ├── product/                # PRD, FRs, NFRs, RBAC matrix, user journeys
│   ├── architecture/           # System, Auth, Security, Cache, Storage, Observability, Deployment + ADRs
│   ├── database/               # Collection catalog, schemas, ERDs, indexes, migrations
│   ├── api/                    # openapi.yaml (source of truth), schemas, conventions
│   ├── design/                 # Google Stitch design system, tokens, screens
│   ├── testing/                # Test strategy, matrices, reports
│   ├── operations/             # Docker setup, env vars, backup/restore, runbooks
│   └── project-management/     # Ownership, roadmap, tracker
├── frontend/
│   ├── src/
│   │   ├── app/                # Router, providers, layouts
│   │   ├── features/           # Domain-aligned UI modules
│   │   ├── components/         # Shared UI primitives
│   │   ├── api/                # Centralized Axios/OpenAPI client & TanStack Query hooks
│   │   └── stores/             # Zustand client state
│   ├── Dockerfile
│   └── .dockerignore
├── backend/
│   ├── src/
│   │   ├── config/             # Env validation (Zod), DB/Redis/RustFS clients
│   │   ├── common/             # Middleware, errors, logger, telemetry, RBAC
│   │   ├── modules/            # auth, patients, nurses, agencies, bookings, payments, etc.
│   │   └── server.ts           # Express app & graceful shutdown
│   ├── tests/                  # Unit, integration, contract, security tests
│   ├── Dockerfile
│   └── .dockerignore
├── infra/
│   ├── nginx/                  # Reverse proxy config
│   ├── grafana/                # Provisioned datasources & dashboards
│   ├── loki/                   # Loki config
│   └── alloy/                  # Grafana Alloy log/metric collector config
├── compose.yaml                # Base Docker Compose stack
├── compose.dev.yaml            # Development overrides (hot reload, dev ports)
├── compose.prod.yaml           # Production-like overrides (hardened, internal networks)
└── .env.example                # Documented environment template (no real secrets)
```

---

## 6. Reliability & Failure Boundaries

- **MongoDB**: Authoritative system of record; connection pooling with timeouts; readiness probe fails if MongoDB is unreachable.
- **Redis**: Write-through cache and ephemeral state; if Redis degrades, read paths fall back to MongoDB with bounded concurrency, and failed cache syncs are recorded in `CacheSyncOutbox` for retry.
- **RustFS**: Private object storage; upload/download failures return explicit `503 Service Unavailable` / `502 Bad Gateway` errors without corrupting MongoDB metadata (`PENDING` vs `ACTIVE` states).
- **Idempotency**: All payment, booking creation, and webhook endpoints enforce idempotency keys; non-idempotent external calls are never blindly retried.
