# CareBridge — Non-Functional Requirements (NFRs)

**Product Name:** CareBridge  
**API Prefix:** `/api/v1`  

---

## 1. Performance

| ID | Requirement | Target |
|---|---|---|
| `NFR-PERF-001` | Cached marketplace search and provider profile reads (`/api/v1/marketplace/*`) via Redis write-through cache. | P95 < 150 ms |
| `NFR-PERF-002` | Standard authenticated API reads & writes (bookings, profiles, dashboards). | P95 < 300 ms |
| `NFR-PERF-003` | Booking creation and state-transition mutations (including Redis lock + MongoDB transaction). | P95 < 500 ms |
| `NFR-PERF-004` | Frontend initial bundle load (Vite code-split React + TypeScript) on broadband. | LCP < 2.5 s |
| `NFR-PERF-005` | Cursor-based or bounded pagination on all list endpoints (`/api/v1/bookings`, `/api/v1/logs`, `/api/v1/audit`) with max page size capped at 100. | No unbounded queries |

---

## 2. Availability & Reliability

| ID | Requirement | Target |
|---|---|---|
| `NFR-REL-001` | Target service availability for core API and frontend in production deployment. | 99.9% monthly uptime |
| `NFR-REL-002` | Health (`/api/v1/health`) and Readiness (`/api/v1/ready`) probes verifying MongoDB, Redis, and RustFS connectivity. | < 100 ms probe response |
| `NFR-REL-003` | Graceful shutdown handling `SIGTERM`/`SIGINT`: drain in-flight HTTP requests, close MongoDB/Redis pools cleanly. | Zero dropped in-flight requests |
| `NFR-REL-004` | External service failure isolation: if OAuth, Maps, Email/SMS, or Razorpay is unreachable, return RFC 9457 Problem Details (`502`/`503`) without crashing the server or silently swallowing errors. | 100% explicit failure handling |
| `NFR-REL-005` | Redis fallback behavior: if Redis cache read fails, fall back gracefully to MongoDB for reads; for distributed booking locks, fail safe (`503`) rather than allowing double-booking. | Zero double-bookings |
| `NFR-REL-006` | Idempotency keys (`Idempotency-Key` header) required on payment initiation, refund execution, and payout mutations. | Zero duplicate charges/refunds |

---

## 3. Security

| ID | Requirement | Target / Standard |
|---|---|---|
| `NFR-SEC-001` | Password hashing using **Argon2id** (memory-hard configuration, documented parameters); plaintext passwords never stored or logged. | OWASP Password Storage |
| `NFR-SEC-002` | Short-lived JWT access tokens (e.g., 15 min) + HTTP-only, `Secure`, `SameSite=Lax/Strict` refresh tokens with rotation and reuse detection. | OAuth 2.0 / OIDC BCP |
| `NFR-SEC-003` | OIDC validation for Google/Apple: verify `iss`, `aud`, signature (JWKS), `exp`, `state`, `nonce`, and strict redirect URI allowlist. | OIDC Core 1.0 |
| `NFR-SEC-004` | Backend-enforced RBAC + resource-level ownership checks on 100% of protected `/api/v1` endpoints. | OWASP API1 & API5 |
| `NFR-SEC-005` | Strict input validation (Zod/OpenAPI-aligned schemas) and output sanitization; reject unknown fields where appropriate. | OWASP API3 & Injection |
| `NFR-SEC-006` | Security headers (`Helmet`: CSP, HSTS, X-Content-Type-Options, X-Frame-Options), strict CORS origin allowlist, and CSRF protection for cookie-authenticated endpoints. | OWASP ASVS |
| `NFR-SEC-007` | Rate limiting on auth endpoints (`/api/v1/auth/login`, `/register`, `/password-reset`) and general API abuse protection via Redis-backed rate limiter. | 429 Too Many Requests |
| `NFR-SEC-008` | File upload validation for RustFS: strict MIME type + magic-byte verification, max file size limits, randomized object keys, and pre-signed/authorized download URLs (no public bucket listing). | Zero unauthenticated PHI/document access |
| `NFR-SEC-009` | Standardized error responses using **RFC 9457 Problem Details** (`application/problem+json`); never expose stack traces, DB queries, or internal hostnames to clients. | Zero internal leakage |

---

## 4. Privacy & Data Protection

| ID | Requirement | Target |
|---|---|---|
| `NFR-PRIV-001` | Patient medical history, allergies, and prescriptions classified as Sensitive Personal Data; access strictly scoped to authorized parties and time-bounded for active bookings. | DPDPA 2023 / IT Rules 2011 aligned |
| `NFR-PRIV-002` | Automatic redaction of passwords, tokens, API keys, Aadhaar/ID numbers, and medical notes from all operational logs (`/api/v1/logs`). | 100% PII/PHI redaction in logs |
| `NFR-PRIV-003` | Explicit consent capture and timestamped consent records for patient profiles and caregiver relationships. | Auditable consent trail |
| `NFR-PRIV-004` | Never store raw payment card numbers, CVV, or UPI PINs; delegate payment capture to Razorpay. | PCI-DSS SAQ-A posture |

---

## 5. Observability & Auditability

| ID | Requirement | Target |
|---|---|---|
| `NFR-OBS-001` | Structured JSON logging across all backend modules with `correlationId` / `X-Request-Id`, `timestamp`, `level`, `service`, `userId` (if auth), `method`, `path`, `statusCode`, `durationMs`. | 100% request traceability |
| `NFR-OBS-002` | Immutable, append-only audit log collection (`audit_logs`) recording actor, role, action, target entity, before/after state summary, IP/user-agent, and correlation ID. | Tamper-evident auditability |
| `NFR-OBS-003` | Dedicated Logging Dashboard and Auditing Dashboard accessible to authorized admin roles (`platform_admin`, `security_audit_admin`). | Real-time operational visibility |

---

## 6. Scalability & Maintainability

| ID | Requirement | Target |
|---|---|---|
| `NFR-SCAL-001` | Modular monolith backend in TypeScript with clean module boundaries (`auth`, `patients`, `nurses`, `agencies`, `marketplace`, `services`, `bookings`, `payments`, `reviews`, `notifications`, `admin`, `logs`, `audit`). | Stateless horizontal scaling |
| `NFR-SCAL-002` | Stateless API instances backed by MongoDB, Redis, and RustFS, orchestrated via Docker Compose with persistent volumes. | Reproducible container deployment |
| `NFR-SCAL-003` | OpenAPI 3.1 contract as single source of truth; CI/build-time contract drift detection between OpenAPI, backend validators, and frontend client. | Zero contract drift |

---

## 7. Accessibility & UX

| ID | Requirement | Target |
|---|---|---|
| `NFR-A11Y-001` | Responsive web UI supporting desktop (1280px+), tablet (768px+), and mobile (375px+) viewports using Tailwind CSS. | Mobile-first responsive |
| `NFR-A11Y-002` | WCAG 2.1 Level AA baseline: semantic HTML, keyboard navigation, visible focus rings, ARIA labels on interactive controls, and >= 4.5:1 text contrast. | WCAG 2.1 AA |
| `NFR-A11Y-003` | Consistent loading skeletons, empty states, and user-friendly error banners mapped from RFC 9457 responses. | Zero silent UI failures |
